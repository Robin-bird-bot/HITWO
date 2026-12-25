/**
 * The Woods Monster's entrance (84-woods-monster-entrance-gift-and-song.md,
 * section 2; mock-up docs/mockups/dec22c/entrance.html), for both versions:
 * the card he's about to take deals and flips as every card does, the screen
 * turns to VHS, his arm drags the card off (or his hands tear it in two), he
 * stands up from the bottom of the screen, and his words slam in.
 *
 * - **The challenge** waits for a press (PRESS ANY BUTTON), glitches out, and
 *   his Dodge opens under the static with no pop-up.
 * - **The gift** (section 4.1) brings three tomes: the picked one opens, the
 *   party gets it, and he sinks back down.
 *
 * Its timing, skips and press are `monsterTimeline.ts`. One loop reads it and
 * moves things by style and canvas, without re-rendering; React only knows
 * the tomes. It covers the whole window (a wide phone's too), so his arms
 * reach in from the real edge.
 *
 * - **Lighter effects:** no blur, still grain, no rolling band, and the VHS
 *   screen draws less often.
 * - **Reopened** (68-hike-lag-and-crashes.md, section 5): it starts at the
 *   wait (or the tomes), and after a crash in its lightest form with the
 *   "picked up here" line.
 * - **The map** under the full VHS screen is hidden and its loops stop
 *   (`onCovers`; 75-phone-memory-for-real.md, section 5).
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { sfx } from '../../audio/engine';
import type { MusicScene } from '../../audio/music';
import { music as musicPlayer } from '../../audio/musicPlayer';
import { MUSIC_LAYER, useMusic } from '../../audio/useMusic';
import { asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import type { BiomeId } from '../../engine/types';
import type { MonsterVersion } from '../../engine/challenges/woodsMonster';
import type { MonsterGift } from '../../engine/types';
import { decodeFirst } from '../app/decodeFirst';
import { useLighter } from '../app/device';
import { boxOf, fromScreenBox } from '../app/fromScreen';
import { PickedUpNote } from '../app/PickedUpNote';
import { useBusy } from '../app/busyMarker';
import { useReducedMotion } from '../app/useReducedMotion';
import { copyLand } from '../map/illustrated/landSnapshot';
import { FADE_IN, fadeStyle } from '../loading/fade';
import { useStage, useWindowBox } from '../stage/StageContext';
import { Bang, CARD_H, CARD_W, CardFace, type RevealCard } from './CardReveal';
import { GiftTomes, type PickStage } from './GiftTomes';
import { backFile, stingFor } from './revealTimeline';
import {
  ART,
  HEAD_Y,
  MONSTER_WORDS,
  monsterCues,
  monsterCuesOnSkip,
  monsterFrame,
  monsterPress,
  PRESS_WORDS,
  resumeAt,
  skipTo,
  tomesAt,
  type MonsterCue,
  type MonsterFrame,
  type MonsterMarks,
  type MonsterOptions,
} from './monsterTimeline';
import { HIS_GIFT_SONG, HIS_SONG } from './monsterSong';
import { createVhs, drawStatic, vhsCopy, type Vhs } from './vhs';
import styles from './WoodsMonsterEntrance.module.css';

const R = BALANCE.ui.cardReveal;
const M = R.monster;

/** Where the card settles, as `CardReveal`'s (stage px). */
const CENTER = { x: 800, y: 460 };
/** Room round the VHS screen for the shake (stage px). */
const PAD = 12;

const SPRITES = [
  'head',
  'head-blink',
  'body',
  'arm',
  'hand-open',
  'hand-grab',
  'arm-l',
  'hand-open-l',
  'hand-grab-l',
] as const;
type Sprite = (typeof SPRITES)[number];
const spriteFile = (name: Sprite) => asset(`woods-monster/${name}.png`);

/** The tear's jagged line down the card: x at every 28 px. */
const TEAR = [140, 148, 134, 150, 136, 147, 131, 145, 137, 148, 134, 144, 138, 146, 140];
const tearLine = TEAR.map((x, k) => `${x}px ${Math.min(CARD_H, k * 28)}px`).join(', ');
const LEFT_HALF = `polygon(0 0, ${tearLine}, 0 ${CARD_H}px)`;
const RIGHT_HALF = `polygon(${tearLine}, ${CARD_W}px ${CARD_H}px, ${CARD_W}px 0)`;

/** The tear's paper scraps: where each starts, how it flies, spins and its size. */
const SCRAPS = Array.from({ length: 10 }, (_, k) => {
  const r = (n: number) => {
    const v = Math.sin(k * 127.1 + n * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  return {
    size: 6 + r(1) * 9,
    tall: 0.6 + r(2) * 0.6,
    y: 320 + r(3) * 360,
    vx: (r(4) - 0.5) * 520,
    vy: -160 - r(5) * 260,
    spin: (r(6) - 0.5) * 900,
  };
});

/** What the entrance needs to know, kept by the game screen until he has left. */
export interface MonsterEntrance {
  /** The opening it's for. */
  key: string;
  card: RevealCard;
  version: MonsterVersion;
  gifts?: readonly MonsterGift[];
  hikerId?: string;
}

type Part =
  | 'stage'
  | 'shake'
  | 'vhs'
  | 'lines'
  | 'dim'
  | 'bang'
  | 'card'
  | 'flipper'
  | 'back'
  | 'face'
  | 'halfL'
  | 'halfR'
  | 'scraps'
  | 'him'
  | 'eyeL'
  | 'eyeR'
  | 'arms'
  | 'line0'
  | 'line1'
  | 'press'
  | 'static';

/** An online hike's gift: who tapped which tome, and the one taken once everyone has. */
export interface GiftVotes {
  /** The colors of the players who tapped each tome. */
  taps: readonly (readonly string[])[];
  taken: number | null;
  onTap(pick: number): void;
}

export function WoodsMonsterEntrance({
  card: given,
  version: asked,
  gifts: held,
  biome,
  hikerId,
  landDelaySec,
  resumed = false,
  pickedUp = false,
  onCovers,
  onOpen,
  onPick,
  onDone,
  votes,
}: {
  /** The card he takes, as it would have been dealt. */
  card: RevealCard;
  version: MonsterVersion;
  /** The gift: what his three tomes hold. */
  gifts?: readonly MonsterGift[];
  /** The biome's still stands in for the map where the land can't be copied. */
  biome: BiomeId;
  /** The landing hiker: the "!" pops over their token. */
  hikerId?: string;
  landDelaySec: number;
  /** A reopened hike: straight to the wait, or the tomes. */
  resumed?: boolean;
  /** After a crash: the lightest form, and the "picked up here" line. */
  pickedUp?: boolean;
  /** The map can't be seen (true), or can again (false). */
  onCovers?(covers: boolean): void;
  /** The press: his Dodge comes up under the static. */
  onOpen(): void;
  /** The gift: the picked tome is open, and the party gets it. */
  onPick(pick: number): void;
  onDone(): void;
  /** An online hike's gift: every player taps one, and the most taps wins (87, section 4.7). */
  votes?: GiftVotes;
}) {
  // Fixed at mount: the gift's pick closes the open card under it.
  const [{ card, version, gifts }] = useState(() => ({ card: given, version: asked, gifts: held }));
  const reduced = useReducedMotion();
  const lighter = useLighter();
  const lite = lighter || pickedUp;
  const fit = useStage();
  const win = useWindowBox();
  const o: MonsterOptions = { version, reduced };
  const rootRef = useRef<HTMLDivElement>(null);
  /** The pieces the loop moves, by their `data-part`: they're all there from the first render. */
  const parts = useRef<Partial<Record<Part, HTMLElement>>>({});
  useLayoutEffect(() => {
    for (const el of rootRef.current?.querySelectorAll<HTMLElement>('[data-part]') ?? [])
      parts.current[el.dataset.part as Part] = el;
  }, []);
  const [music, setMusic] = useState<MusicScene | null>(null);
  const [tomesUp, setTomesUp] = useState(false);
  const [picked, setPicked] = useState<{ index: number; stage: PickStage } | null>(null);
  const [pressed, setPressed] = useState(false);
  useMusic(music, MUSIC_LAYER.window);
  // The crash guard (68, section 5): a resumed one is light until its press.
  useBusy('reveal', !resumed || pressed || !!picked);

  // Its art, loaded ahead: the card's poster first (at most [150] ms), then his.
  const sprites = useRef(new Map<Sprite, HTMLImageElement>());
  const ready = useRef(false);
  useEffect(() => {
    for (const name of SPRITES) {
      const img = new Image();
      img.src = spriteFile(name);
      sprites.current.set(name, img);
    }
    // His song is long: decoding starts now, for the moment he comes (75, section 1).
    musicPlayer.preload(version === 'gift' ? 'woodsWelcome' : 'woodsAwait');
    const go = () => {
      ready.current = true;
    };
    if (card.poster) void decodeFirst(card.poster).then(go);
    else go();
  }, [card, version]);

  // The clock, the cues and the marks live in refs, run by requestAnimationFrame.
  const start = useRef<number | null>(null);
  const skipBy = useRef(resumed ? resumeAt(o) : 0);
  const fired = useRef(new Set<MonsterCue>());
  const marks = useRef<MonsterMarks>({});
  const pickIndex = useRef(-1);
  const seen = useRef({ covers: false, opened: false, given: false, tomes: false, done: false });
  const latest = useRef({ onCovers, onOpen, onPick, onDone, hikerId, fit, win });
  useLayoutEffect(() => {
    latest.current = { onCovers, onOpen, onPick, onDone, hikerId, fit, win };
  });

  const now = () => {
    const at = performance.now();
    start.current ??= at + (resumed ? 0 : landDelaySec * 1000);
    return (at - start.current) / 1000 + skipBy.current;
  };

  const fire = (cue: MonsterCue) => {
    fired.current.add(cue);
    if (cue === 'sting') sfx(stingFor(card.kind, card.tier));
    else if (cue === 'deal') sfx('card.deal');
    else if (cue === 'flip') sfx('card.flip');
    else if (cue === 'reach') sfx('dodge.whoosh');
    else if (cue === 'pull') sfx(version === 'gift' ? 'card.discard' : 'dodge.throw');
    else if (cue === 'slam') sfx('dodge.boom');
    else if (cue === 'musicStop') setMusic({ place: 'none', stopSec: R.musicStopSec });
    else if (cue === 'cardMusic' && card.music) setMusic({ ...card.music, immediate: true });
    else if (cue === 'song') setMusic(version === 'gift' ? HIS_GIFT_SONG : HIS_SONG);
  };

  useEffect(() => {
    const cues = monsterCues(o);
    // Reopened: nothing it would have played plays now but his song.
    if (resumed) for (const c of cues) if (c.cue !== 'song') fired.current.add(c.cue);
    let vhs: Vhs | null = null;
    let vhsAt = -1;
    let himWas = '';
    let armsWere = '';
    const paint = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
      ctx.fillStyle = '#1D2220';
      ctx.fillRect(0, 0, w, h);
      const over = parts.current.vhs;
      if (over && copyLand(ctx, over, w, h)) return;
      const still = stillImg;
      if (!still.complete || !still.naturalWidth) return;
      const s = Math.max(w / still.naturalWidth, h / still.naturalHeight);
      const sw = still.naturalWidth * s;
      const sh = still.naturalHeight * s;
      ctx.drawImage(still, (w - sw) / 2, (h - sh) * 0.38, sw, sh);
    };
    const stillImg = new Image();
    stillImg.src = asset(`menu/maps/${biome}.webp`);

    /** Everything's place and look, from this frame. */
    const apply = (f: MonsterFrame, t: number) => {
      const p = parts.current;
      const { win: box } = latest.current;
      const show = (el: HTMLElement | undefined, opacity: number, transform?: string) => {
        if (!el) return;
        el.style.opacity = String(opacity);
        if (transform !== undefined) el.style.transform = transform;
      };
      if (p.shake) p.shake.style.transform = `translate(${f.shake.x}px, ${f.shake.y}px)`;

      // The VHS screen: the copy is made as the card settles, a moment before it's needed.
      const screen = p.vhs as HTMLCanvasElement | undefined;
      if (screen && !vhs && (f.reveal.settled || f.vhs > 0)) {
        const copy = vhsCopy(screen.width, screen.height, paint, lite);
        vhs = createVhs(screen, copy, M.vhsLook.tint[version], {
          band: !lite && !reduced,
          moving: !lite && !reduced,
        });
      }
      const every = 1 / (lite ? M.vhsLook.lighterFps : M.vhsLook.fps);
      if (vhs && f.vhs > 0 && (t - vhsAt >= every || vhsAt < 0)) {
        vhsAt = t;
        vhs.draw(t, f.burst);
      }
      show(screen, f.vhs);
      show(p.lines, f.vhs);
      show(p.dim, f.dim);

      // The "!" over the landing hiker, as `CardReveal`'s.
      const bang = f.reveal.bang;
      if (p.bang) {
        const id = latest.current.hikerId;
        const token = id ? document.querySelector(`[data-token="${CSS.escape(id)}"]`) : null;
        const stage = boxOf(p.stage ?? null);
        if (bang && token && stage) {
          const at = fromScreenBox(token.getBoundingClientRect());
          const s = latest.current.fit.scale || 1;
          const x = (at.left + at.width / 2 - stage.left) / s;
          const y = (at.top - stage.top) / s;
          show(
            p.bang,
            bang.opacity,
            `translate(${x + bang.shakeX}px, ${y - 6}px) translate(-50%, -100%) scale(${bang.scale})`,
          );
        } else p.bang.style.opacity = '0';
      }

      // The card, whole; then its halves.
      const c = f.reveal.card;
      const y = CENTER.y + c.from * (-CARD_H / 2 - 40 - CENTER.y) + f.card.y;
      if (p.card) {
        p.card.style.display = f.card.whole ? 'block' : 'none';
        show(
          p.card,
          c.opacity * f.card.opacity,
          `translate(${CENTER.x - CARD_W / 2 + f.card.x}px, ${y - CARD_H / 2}px) rotate(${c.rotate + f.card.rotate}deg)`,
        );
      }
      if (p.flipper) p.flipper.style.transform = `scaleX(${c.scaleX})`;
      if (p.back) p.back.style.display = c.front ? 'none' : 'block';
      if (p.face) p.face.style.display = c.front ? 'block' : 'none';
      for (const [name, side] of [
        ['halfL', -1],
        ['halfR', 1],
      ] as const) {
        const el = p[name];
        if (!el) continue;
        const h = f.halves;
        el.style.display = h ? 'block' : 'none';
        if (h)
          show(
            el,
            h.opacity,
            `translate(${CENTER.x - CARD_W / 2 + side * h.out}px, ${CENTER.y - CARD_H / 2 + h.down}px) rotate(${side * h.rotate}deg)`,
          );
      }
      if (p.scraps) {
        const u = f.scraps;
        p.scraps.style.display = u === null ? 'none' : 'block';
        if (u !== null)
          SCRAPS.forEach((s, i) => {
            const el = p.scraps?.children[i] as HTMLElement | undefined;
            if (el)
              el.style.transform = `translate(${CENTER.x + s.vx * u}px, ${s.y + s.vy * u + 700 * u * u}px) rotate(${s.spin * u}deg)`;
          });
      }

      // Him, standing up from the bottom of the screen; the glitch throws him and the words sideways.
      const jump = f.glitch > 0 ? Math.round((Math.random() - 0.5) * 120 * f.glitch) : 0;
      const him = p.him as HTMLCanvasElement | undefined;
      if (him) {
        const rows = him.height;
        const h = f.him;
        const headY = h ? Math.round(rows + 1 - (rows + 1 - HEAD_Y.up) * h.up - h.lift) : rows + 1;
        const sway = h ? Math.round(h.sway) : 0;
        const key = h ? `${headY}/${sway}/${h.blink}` : '';
        if (key !== himWas) {
          const ctx = him.getContext('2d');
          const body = sprites.current.get('body');
          const head = sprites.current.get(h?.blink ? 'head-blink' : 'head');
          if (ctx) {
            ctx.clearRect(0, 0, him.width, rows);
            if (h && headY < rows && body?.naturalWidth && head?.naturalWidth) {
              ctx.drawImage(body, 80 - 67 + sway, headY + 36);
              ctx.drawImage(head, 80 - 33 + sway, headY);
              himWas = key;
            }
          }
        }
        show(him, h?.opacity ?? 0, `translateX(${jump}px)`);
        const eyes = h && headY + 29 < rows ? h : null;
        for (const [name, x] of [
          ['eyeL', 27],
          ['eyeR', 40],
        ] as const) {
          const ex = (80 - 33 + sway + x) * ART.him + jump;
          const ey = (headY + 29) * ART.him;
          show(
            p[name],
            eyes ? Math.min(1, eyes.glow) * eyes.opacity : 0,
            `translate(${ex}px, ${ey}px) translate(-50%, -50%) scale(${1 + 0.8 * (eyes?.flare ?? 0)})`,
          );
        }
      }

      // His arms, from the real edge of the screen.
      const arms = p.arms as HTMLCanvasElement | undefined;
      if (arms) {
        const a = f.arms;
        const x0 = Math.floor(box.left / ART.arm);
        const wider = Math.max(0, box.right - 1600, -box.left) / ART.arm;
        const out = a ? a.back * (110 + wider) + a.out : 0;
        const key = a ? `${Math.round(out)}/${a.grip}` : '';
        if (key !== armsWere) {
          armsWere = key;
          const ctx = arms.getContext('2d');
          ctx?.clearRect(0, 0, arms.width, arms.height);
          if (ctx && a) {
            const draw = (name: Sprite, x: number, y: number) => {
              const img = sprites.current.get(name);
              if (img?.naturalWidth) ctx.drawImage(img, x - x0, y);
            };
            const hx = Math.round(106 + out);
            draw('arm', hx + 24, 49);
            draw(a.grip ? 'hand-grab' : 'hand-open', hx, 50);
            if (version === 'gift') {
              const lx = Math.round(65 - out);
              draw('arm-l', lx + 29 - 24 - 126, 49);
              draw(a.grip ? 'hand-grab-l' : 'hand-open-l', lx, 48);
            }
          }
        }
      }

      // The words, the prompt and the static.
      f.words.forEach((w, i) => {
        const el = p[i === 0 ? 'line0' : 'line1'];
        if (!el) return;
        show(el, w.opacity, `translateX(${i ? -jump : jump}px) scale(${w.scale})`);
        if (el.style.color !== f.wordColor) el.style.color = f.wordColor;
        el.style.setProperty('--glow', f.wordColor);
      });
      if (p.press) {
        p.press.style.opacity = String(f.prompt.opacity);
        p.press.toggleAttribute('data-pressed', f.prompt.pressed);
      }
      const st = p.static as HTMLCanvasElement | undefined;
      if (st) {
        if (f.static > 0 && (!reduced || st.style.opacity === '0')) drawStatic(st);
        st.style.opacity = String(f.static);
      }
    };

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (start.current === null && !ready.current && !resumed) return;
      const t = now();
      for (const c of cues) if (t >= c.at && !fired.current.has(c.cue)) fire(c.cue);
      const f = monsterFrame(t, o, marks.current);
      apply(f, t);
      const s = seen.current;
      if (f.covers !== s.covers) {
        s.covers = f.covers;
        latest.current.onCovers?.(f.covers);
      }
      if (f.tomes && !s.tomes) {
        s.tomes = true;
        setTomesUp(true);
      }
      if (f.open && !s.opened) {
        s.opened = true;
        latest.current.onOpen();
      }
      const { pickedAt } = marks.current;
      if (pickedAt !== undefined) {
        const since = t - pickedAt;
        const stage: PickStage =
          since >= M.gifts.sink[0]
            ? 'gone'
            : since >= M.gifts.resultSec
              ? 'result'
              : since >= M.gifts.glideSec
                ? 'open'
                : 'glide';
        setPicked((was) => (was && was.stage !== stage ? { ...was, stage } : was));
        if (since >= M.gifts.resultSec && !s.given) {
          s.given = true;
          latest.current.onPick(pickIndex.current);
        }
      }
      if (f.done && !s.done) {
        s.done = true;
        cancelAnimationFrame(raf);
        latest.current.onDone();
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // It runs from mount to the end; what can change is read through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // Taken away early (the hike closed): the map is there again.
  useEffect(() => () => latest.current.onCovers?.(false), []);

  /** Any click, tap or key: jump to his words, or on into his Dodge once he waits. */
  const press = () => {
    const t = now();
    const what = monsterPress(t, o, marks.current);
    if (what === 'skip') {
      skipBy.current += skipTo(t, o) - t;
      for (const cue of monsterCuesOnSkip(fired.current)) fire(cue);
      for (const c of monsterCues(o)) if (c.at <= skipTo(t, o)) fired.current.add(c.cue);
    } else if (what === 'go') {
      marks.current = { pressedAt: t };
      setPressed(true);
      sfx('mg.hit');
    }
  };
  const pick = (index: number) => {
    const t = now();
    if (marks.current.pickedAt !== undefined || (!resumed && t < tomesAt())) return;
    marks.current = { pickedAt: t };
    pickIndex.current = index;
    setPicked({ index, stage: 'glide' });
    sfx('card.take');
  };

  // Online: everyone has tapped, so the winning tome opens on every screen.
  const taken = votes?.taken ?? null;
  useEffect(() => {
    if (taken === null) return;
    // The party has it already.
    seen.current.given = true;
    if (seen.current.tomes) pick(taken);
    else latest.current.onDone();
    // Once, as it's taken.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taken]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '`' || e.metaKey || e.ctrlKey || e.altKey) return;
      // His tomes read their own keys.
      if (seen.current.tomes) return;
      e.preventDefault();
      e.stopPropagation();
      // A key held down is one press: it can't skip him and then go past him.
      if (!e.repeat) press();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  });

  const back = asset(backFile(card.kind, card.tier));
  const width = win.right - win.left;
  const height = win.bottom - win.top;
  const cols = Math.ceil(width / ART.arm) + 1;
  // Scan lines at least a pixel and a half thick on this screen.
  const line = Math.max(2, 1.5 / (fit.scale || 1));
  const words = MONSTER_WORDS[version];
  const first = monsterFrame(resumed ? resumeAt(o) : -1, o);
  return (
    <div
      ref={rootRef}
      className={`${styles.root} ${FADE_IN}`}
      data-full-window=""
      data-version={version}
      data-wide-dim=""
      style={{ ...fadeStyle(), left: win.left, top: win.top, width, height }}
      role="dialog"
      aria-modal="true"
      aria-label={`The Woods Monster. ${words.join(' ')}`}
      onPointerDown={(e) => {
        e.stopPropagation();
        press();
      }}
      onClick={(e) => e.stopPropagation()}
    >
      <div data-part="shake" className={styles.shake}>
        <canvas
          data-part="vhs"
          className={styles.vhs}
          width={Math.round((width + PAD * 2) * M.vhsLook.scale)}
          height={Math.round((height + PAD * 2) * M.vhsLook.scale)}
          style={{
            inset: -PAD,
            width: width + PAD * 2,
            height: height + PAD * 2,
            opacity: first.vhs,
          }}
          aria-hidden="true"
        />
        <div
          data-part="lines"
          className={styles.lines}
          style={
            {
              opacity: first.vhs,
              '--line': `${line}px`,
              '--dark': M.vhsLook.scanLines,
            } as CSSProperties
          }
        />
        <div data-part="dim" className={styles.dim} style={{ opacity: first.dim }} />
        {/* The 1600 × 1000 stage inside the whole window. */}
        <div data-part="stage" className={styles.stage} style={{ left: -win.left, top: -win.top }}>
          <div data-part="bang" className={styles.bang} style={{ opacity: 0 }}>
            <Bang kind={card.kind} tier={card.tier} />
          </div>
          <div
            data-part="card"
            className={styles.card}
            data-monster-card=""
            style={{ opacity: resumed ? 0 : first.reveal.card.opacity }}
          >
            <div data-part="flipper" className={styles.flipper}>
              <img data-part="back" className={styles.back} src={back} alt="" draggable={false} />
              <div data-part="face" className={styles.face} style={{ display: 'none' }}>
                <CardFace card={card} />
              </div>
              {card.tag && <span className={styles.tag}>{card.tag}</span>}
            </div>
          </div>
          {version === 'gift' && (
            <>
              {(
                [
                  ['halfL', LEFT_HALF],
                  ['halfR', RIGHT_HALF],
                ] as const
              ).map(([name, clipPath]) => (
                <div
                  key={name}
                  data-part={name}
                  className={styles.card}
                  style={{ display: 'none' }}
                  aria-hidden="true"
                >
                  <div className={styles.half} style={{ clipPath }}>
                    <CardFace card={card} />
                  </div>
                </div>
              ))}
              <div data-part="scraps" style={{ display: 'none' }} aria-hidden="true">
                {SCRAPS.map((s, i) => (
                  <span
                    key={i}
                    className={styles.scrap}
                    style={{ width: s.size, height: s.size * s.tall }}
                  />
                ))}
              </div>
            </>
          )}
          <canvas
            data-part="him"
            className={styles.pixels}
            width={160}
            height={Math.max(100, Math.ceil(win.bottom / ART.him))}
            style={{
              width: 160 * ART.him,
              height: Math.max(100, Math.ceil(win.bottom / ART.him)) * ART.him,
              opacity: 0,
            }}
            aria-hidden="true"
          />
          <span data-part="eyeL" className={styles.eye} style={{ opacity: 0 }} />
          <span data-part="eyeR" className={styles.eye} style={{ opacity: 0 }} />
          <canvas
            data-part="arms"
            className={styles.pixels}
            width={cols}
            height={125}
            style={{
              left: Math.floor(win.left / ART.arm) * ART.arm,
              width: cols * ART.arm,
              height: 125 * ART.arm,
            }}
            aria-hidden="true"
          />
          {tomesUp && gifts && (
            <GiftTomes
              gifts={gifts}
              reduced={reduced}
              picked={picked}
              onPick={votes ? votes.onTap : pick}
              {...(votes ? { taps: votes.taps } : {})}
            />
          )}
          {words.map((text, i) => (
            <p
              key={text}
              data-part={i === 0 ? 'line0' : 'line1'}
              className={styles.words}
              style={{ top: i === 0 ? 44 : 140, opacity: first.words[i]?.opacity ?? 0 }}
            >
              {text}
            </p>
          ))}
          {version === 'dodge' && (
            <p data-part="press" className={styles.press} style={{ opacity: first.prompt.opacity }}>
              {PRESS_WORDS}
            </p>
          )}
          {pickedUp && !pressed && !picked && (
            <div className={styles.note} data-version={version}>
              <PickedUpNote />
            </div>
          )}
        </div>
      </div>
      <canvas
        data-part="static"
        className={styles.static}
        width={400}
        height={250}
        style={{ opacity: 0 }}
        aria-hidden="true"
      />
    </div>
  );
}
