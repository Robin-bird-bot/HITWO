/**
 * The music player (32-audio-system.md, section 5): plays what `music.ts`
 * chooses on the music bus. A piece's versions all start together and loop
 * on the piece's length, each through its own gain; changes only move
 * those gains, and a new piece starts on the current one's next bar line.
 *
 * On the way to the bus: a low-pass filter that sweeps in wind, and a slow
 * pitch wobble in a heatwave (Claude's ideas). A minigame's last seconds
 * raise the playback rate. With no songs in the manifest yet, it plays
 * nothing.
 *
 * Only what plays stays decoded (75-phone-memory-for-real.md, section 1): a
 * decoded song is about 25 times its file, and a phone runs out. Kept are the
 * playing piece's versions, the piece fading out until its fade has ended
 * (+[1] s), and at most one preloaded piece for [30] s. Going back to a piece
 * decodes it again. After a sudden ending the music can be held (section 6).
 */
import { BALANCE } from '../config/balance';
import { audio, mbText } from './engine';
import { pickFormat } from './manifest';
import {
  chooseMusic,
  loopRange,
  parseMusicManifest,
  planMusic,
  positionOf,
  weatherEffects,
  type MusicManifest,
  type MusicScene,
  type NowPlaying,
} from './music';

const M = BALANCE.audio.music;
const OPEN_HZ = 20000;
/** A moment's notice for anything scheduled "now", so every version starts together. */
const LEAD = 0.08;

interface Playing extends NowPlaying {
  out: GainNode;
  versions: Map<string, { gain: GainNode; source: AudioBufferSourceNode }>;
}

export class MusicPlayer {
  private manifest: MusicManifest = { pieces: {} };
  private siteBase = '/';
  private format: 'ogg' | 'mp3' = 'ogg';
  private scene: MusicScene = { place: 'none' };
  private playing: Playing | null = null;
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  /** The decoded files among `buffers`, for the Sound tab's `kept` line. */
  private decoded = new Map<string, AudioBuffer>();
  /** The piece a start is loading now: kept while it loads. */
  private starting: string | null = null;
  /** The one preloaded piece, until it starts or its wait runs out. */
  private preloaded: { piece: string; timer: ReturnType<typeof setTimeout> } | null = null;
  /** Lets go of what's no longer playing once a fade has ended. */
  private releaseTimer: ReturnType<typeof setTimeout> | null = null;
  /** No music at all while held (after a sudden ending, section 6). */
  private held = false;
  private chain: {
    filter: BiquadFilterNode;
    sweep: GainNode;
    wobble: GainNode;
  } | null = null;
  private rate = 1;
  /** Bumps with every change, so a slow load can't start a piece that's no longer wanted. */
  private turn = 0;
  private hadContext = false;

  /** Is this piece in the manifest (loaded)? */
  has(piece: string): boolean {
    return piece in this.manifest.pieces;
  }

  /** Whether each checked piece's file is there to play (44-phase-12g.md, section 12). */
  private present = new Map<string, boolean>();
  private listeners = new Set<() => void>();

  /**
   * Can this piece play: in the manifest, with its file on the site? Undefined
   * until it's been checked (`check`). The station's record player says NO
   * RECORD when it can't.
   */
  canPlay(piece: string): boolean | undefined {
    if (!this.has(piece)) return this.manifestLoaded ? false : undefined;
    return this.present.get(piece);
  }

  /** Checks once that a piece's main file is on the site (a HEAD request; no audio needed). */
  check(piece: string): void {
    const versions = this.manifest.pieces[piece]?.versions;
    const file = versions ? Object.values(versions)[0] : undefined;
    if (!file || this.present.has(piece)) return;
    this.present.set(piece, true);
    void fetch(this.url(file), { method: 'HEAD' })
      // A missing file is a 404, or (on the dev server) the page itself.
      .then((r) => r.ok && !(r.headers.get('content-type') ?? '').includes('text/html'))
      .catch(() => false)
      .then((ok) => {
        this.present.set(piece, ok);
        this.listeners.forEach((l) => l());
      });
  }

  /** Called when a check or the manifest comes in. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private manifestLoaded = false;

  /** Loads the music manifest, and starts once the audio does. */
  start(siteBase: string): void {
    this.siteBase = siteBase;
    try {
      this.format = pickFormat((type) => new Audio().canPlayType(type));
    } catch {
      this.format = 'mp3';
    }
    fetch(`${siteBase}assets/audio/music/manifest.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((raw: unknown) => {
        this.manifest = parseMusicManifest(raw);
        this.manifestLoaded = true;
        this.listeners.forEach((l) => l());
        this.apply();
      })
      .catch(() => undefined);
    audio.subscribe(() => {
      if (audio.context && !this.hadContext) {
        this.hadContext = true;
        this.apply();
      }
    });
    this.info();
  }

  /**
   * Seconds since the playing piece started (the menu's clock), or null with
   * nothing playing, audio off or blocked, or another piece playing.
   */
  position(piece?: string): number | null {
    const c = audio.context;
    return c ? positionOf(this.playing, c.currentTime, piece) : null;
  }

  /** A piece's beat (its tempo and where its first beat falls), once the manifest is in. */
  beat(piece: string): { bpm: number; firstBeat: number } | null {
    const p = this.manifest.pieces[piece];
    return p ? { bpm: p.bpm, firstBeat: p.firstBeat ?? 0 } : null;
  }

  /**
   * Starts fetching and decoding a piece now, so it can start on time later
   * (the menu song on the pick). One preload at a time: an earlier one goes,
   * and this one goes too if it hasn't started within [30] s.
   */
  preload(piece: string): void {
    const c = audio.context;
    const p = this.manifest.pieces[piece];
    if (!c || !p || this.held) return;
    if (this.preloaded?.piece !== piece) {
      this.dropPreload();
      const timer = setTimeout(() => {
        if (this.preloaded?.piece === piece) this.dropPreload();
      }, M.preloadDropSec * 1000);
      this.preloaded = { piece, timer };
    }
    for (const file of Object.values(p.versions)) void this.load(c, file);
  }

  /**
   * Holds the music (75, section 6): nothing plays until it's let go. A
   * reopened hike after a sudden ending starts held.
   */
  hold(on: boolean): void {
    if (this.held === on) return;
    this.held = on;
    if (on) this.dropPreload();
    this.apply();
    // Anything that was loading goes now; a piece that was playing goes after its fade.
    if (on && !this.releaseTimer) this.release();
    this.info();
  }

  get isHeld(): boolean {
    return this.held;
  }

  /** The decoded songs kept now: how many files and how many MB (length × channels × 4). */
  memory(): { n: number; mb: number } {
    let bytes = 0;
    for (const b of this.decoded.values()) bytes += b.length * b.numberOfChannels * 4;
    return { n: this.decoded.size, mb: bytes / 1e6 };
  }

  /** Where the game is: the music follows. */
  set(scene: MusicScene): void {
    this.scene = scene;
    this.apply();
  }

  /** A minigame's clock: faster in its last seconds (1 for normal). */
  hurry(rate: number): void {
    if (rate === this.rate) return;
    this.rate = rate;
    this.info();
    const c = audio.context;
    if (!c || !this.playing) return;
    for (const v of this.playing.versions.values()) {
      v.source.playbackRate.setTargetAtTime(rate, c.currentTime, 0.3);
    }
  }

  private url(file: string): string {
    return /\.\w+$/.test(file)
      ? `${this.siteBase}assets/audio/music/${file}`
      : `${this.siteBase}assets/audio/music/${file}.${this.format}`;
  }

  private load(c: AudioContext, file: string): Promise<AudioBuffer | null> {
    let p = this.buffers.get(file);
    if (!p) {
      const loading: Promise<AudioBuffer | null> = fetch(this.url(file))
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((bytes) => (bytes ? c.decodeAudioData(bytes) : null))
        .catch(() => null)
        .then((buffer) => {
          // Let go of while it loaded: it isn't kept (a start that uses it keeps it again).
          if (buffer && this.buffers.get(file) === loading) {
            this.decoded.set(file, buffer);
            this.info();
          }
          return buffer;
        });
      p = loading;
      this.buffers.set(file, p);
    }
    return p;
  }

  /** A piece's version files. */
  private filesOf(piece: string | null | undefined): string[] {
    const p = piece ? this.manifest.pieces[piece] : undefined;
    return p ? Object.values(p.versions) : [];
  }

  /** What stays decoded: the playing piece, the one loading to start, and the preload. */
  private keep(): Set<string> {
    return new Set([
      ...this.filesOf(this.playing?.piece),
      ...this.filesOf(this.starting),
      ...this.filesOf(this.preloaded?.piece),
    ]);
  }

  /** Lets go of every decoded song that isn't kept; with no reference left, the browser frees it. */
  private release(): void {
    const keep = this.keep();
    let changed = false;
    for (const file of [...this.buffers.keys()]) {
      if (keep.has(file)) continue;
      this.buffers.delete(file);
      this.decoded.delete(file);
      changed = true;
    }
    if (changed) this.info();
  }

  /** Lets go once this many seconds have passed (a fade's end and [1] s); a later call moves it. */
  private releaseIn(seconds: number): void {
    if (this.releaseTimer) clearTimeout(this.releaseTimer);
    this.releaseTimer = setTimeout(
      () => {
        this.releaseTimer = null;
        this.release();
      },
      Math.max(0, seconds) * 1000,
    );
  }

  /** The preload goes, unless it's playing or starting. */
  private dropPreload(): void {
    const p = this.preloaded;
    if (!p) return;
    clearTimeout(p.timer);
    this.preloaded = null;
    // Only its own files go now; a fading piece waits for its fade.
    const keep = this.keep();
    for (const file of this.filesOf(p.piece)) {
      if (keep.has(file)) continue;
      this.buffers.delete(file);
      this.decoded.delete(file);
    }
    this.info();
  }

  /** The decoded buffers a start uses are kept, even if they were let go while they loaded. */
  private remember(file: string, buffer: AudioBuffer): void {
    if (!this.decoded.has(file)) {
      this.decoded.set(file, buffer);
      this.buffers.set(file, Promise.resolve(buffer));
    }
  }

  /** The filter and the two slow oscillators, made once. */
  private ensureChain(c: AudioContext): NonNullable<MusicPlayer['chain']> {
    if (this.chain) return this.chain;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = OPEN_HZ;
    filter.connect(audio.busInput('music') ?? c.destination);
    // Wind: the cutoff swings between the two frequencies, out and back over twice the sweep.
    const sweepOsc = c.createOscillator();
    sweepOsc.frequency.value = 1 / (2 * M.wind.sweepSec);
    const sweep = c.createGain();
    sweep.gain.value = 0;
    sweepOsc.connect(sweep).connect(filter.frequency);
    sweepOsc.start();
    // Heat: a slow wobble of every source's pitch.
    const wobbleOsc = c.createOscillator();
    wobbleOsc.frequency.value = M.heat.hz;
    const wobble = c.createGain();
    wobble.gain.value = 0;
    wobbleOsc.connect(wobble);
    wobbleOsc.start();
    this.chain = { filter, sweep, wobble };
    return this.chain;
  }

  /** The weather's effects, off while the weather's own song is the piece. */
  private applyWeather(c: AudioContext, piece: string | undefined): void {
    const { filter, sweep, wobble } = this.ensureChain(c);
    const fx = weatherEffects(this.scene.place === 'trail' ? this.scene.weather : undefined, piece);
    const t = c.currentTime;
    const middle = (M.wind.lowHz + M.wind.highHz) / 2;
    const depth = (M.wind.highHz - M.wind.lowHz) / 2;
    filter.frequency.setTargetAtTime(fx.sweep ? middle : OPEN_HZ, t, 1);
    sweep.gain.setTargetAtTime(fx.sweep ? depth : 0, t, 1);
    wobble.gain.setTargetAtTime(fx.wobble ? M.heat.cents : 0, t, 1);
  }

  private apply(): void {
    const c = audio.context;
    if (!c) return;
    const want = this.held ? null : chooseMusic(this.scene, this.manifest);
    this.applyWeather(c, want?.piece);
    const plan = planMusic(
      this.playing,
      want,
      this.manifest,
      c.currentTime + LEAD,
      this.scene.stopSec,
      this.scene.immediate,
    );
    const turn = ++this.turn;
    if (plan.kind !== 'start') this.starting = null;
    if (plan.kind === 'keep') {
      this.info();
      return;
    }
    if (plan.kind === 'versions' && this.playing) {
      for (const [name, v] of this.playing.versions) {
        v.gain.gain.cancelScheduledValues(c.currentTime);
        v.gain.gain.setTargetAtTime(plan.volumes[name] ?? 0, c.currentTime, plan.fade / 3);
      }
      this.playing.version = want?.version ?? this.playing.version;
      this.info();
      return;
    }
    if (plan.kind === 'stop') {
      this.fadeOut(c, plan.at, plan.fade);
      this.playing = null;
      // The stopped piece goes once its fade has ended.
      this.releaseIn(Math.max(0, plan.at - c.currentTime) + plan.fade + M.fadeHoldSec);
      this.info();
      return;
    }
    if (plan.kind !== 'start') return;
    const piece = this.manifest.pieces[plan.piece];
    if (!piece) return;
    const cut = !!this.scene.cut;
    this.starting = plan.piece;
    if (this.preloaded?.piece === plan.piece) {
      clearTimeout(this.preloaded.timer);
      this.preloaded = null;
    }
    const names = Object.keys(piece.versions);
    void Promise.all(names.map((n) => this.load(c, piece.versions[n] ?? ''))).then((buffers) => {
      if (turn !== this.turn) return;
      this.starting = null;
      // A missing file (the Andante on the live site) plays nothing, quietly.
      if (!buffers.some((b) => b)) {
        this.release();
        this.info();
        return;
      }
      names.forEach((n, i) => {
        const b = buffers[i];
        if (b) this.remember(piece.versions[n] ?? '', b);
      });
      const range = loopRange(piece);
      const chain = this.ensureChain(c);
      // Loading may have taken a while: the bar line it waits for is still the plan's, or the next one.
      const at = Math.max(plan.at, c.currentTime + LEAD);
      const out = c.createGain();
      out.connect(chain.filter);
      out.gain.setValueAtTime(plan.fade ? 0 : 1, at);
      if (plan.fade) out.gain.linearRampToValueAtTime(1, at + plan.fade);
      const versions: Playing['versions'] = new Map();
      buffers.forEach((buffer, i) => {
        const name = names[i];
        if (!buffer || !name) return;
        const source = c.createBufferSource();
        source.buffer = buffer;
        // The intro plays once; then it loops between the loop points.
        source.loop = true;
        source.loopStart = Math.min(range.start, buffer.duration);
        source.loopEnd = Math.min(range.end, buffer.duration);
        source.playbackRate.value = this.rate;
        chain.wobble.connect(source.detune);
        const gain = c.createGain();
        gain.gain.value = plan.volumes[name] ?? 0;
        source.connect(gain).connect(out);
        source.start(at);
        versions.set(name, { gain, source });
      });
      const fade = plan.fade || (cut ? M.fade.cut : M.fade.piece);
      if (this.playing) this.fadeOut(c, at, fade);
      this.playing = { piece: plan.piece, version: plan.version, startedAt: at, out, versions };
      // Every other song goes once the old piece's fade has ended.
      this.releaseIn(at - c.currentTime + fade + M.fadeHoldSec);
      this.info();
    });
  }

  private fadeOut(c: AudioContext, at: number, fade: number): void {
    const old = this.playing;
    if (!old) return;
    const start = Math.max(at, c.currentTime);
    old.out.gain.cancelScheduledValues(start);
    old.out.gain.setValueAtTime(old.out.gain.value, start);
    old.out.gain.linearRampToValueAtTime(0, start + fade);
    for (const v of old.versions.values()) {
      try {
        v.source.stop(start + fade + 0.05);
      } catch {
        // Already stopped.
      }
    }
  }

  private info(): void {
    const p = this.playing;
    const pieces = Object.keys(this.manifest.pieces).length;
    const { n, mb } = this.memory();
    audio.setInfo(
      'music',
      (p
        ? `${p.piece} · ${p.version}${this.rate !== 1 ? ` · ×${this.rate}` : ''}`
        : this.held
          ? 'held (after a sudden ending)'
          : `off (${this.scene.place}${pieces ? '' : ', no songs yet'})`) +
        ` · kept ${n} file${n === 1 ? '' : 's'} · ${mbText(mb)} MB`,
    );
  }
}

/** The game's one music player. Screens tell it where the game is (`useMusic`). */
export const music = new MusicPlayer();
