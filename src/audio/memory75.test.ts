/**
 * Sound that fits a phone (75-phone-memory-for-real.md, sections 1–3 and 9):
 * the music keeps only what's playing, a phone's context runs at half the
 * rate, and decoded sounds stay within a budget, least recently played first.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../config/balance';
import { installFakeAudio, settle, type FakeAudio } from '../test/fakeAudio';

const device = vi.hoisted(() => ({ phone: true }));
vi.mock('../ui/app/device', () => ({ isPhone: () => device.phone }));

const A = BALANCE.audio;

/** A sound entry in the manifest. */
const sound = (files: string[], loop = false) => ({
  files,
  bus: 'sfx',
  status: 'made',
  ...(loop ? { loop: true } : {}),
});

const MANIFEST = {
  version: 1,
  base: 'assets/audio/',
  sounds: {
    'amb.a': sound(['a']),
    'amb.b': sound(['b']),
    'amb.c': sound(['c']),
    'amb.d': sound(['d']),
    'amb.e': sound(['e']),
    'amb.loop': sound(['loop'], true),
    'ui.click': sound(['click']),
    'ui.long': sound(['long']),
  },
};

const MUSIC = {
  pieces: {
    station: { bpm: 120, beatsPerBar: 4, bars: 8, versions: { main: 'station' } },
    packing: {
      bpm: 120,
      beatsPerBar: 4,
      bars: 8,
      versions: { trailmate: 'rag-trailmate', cabinet: 'rag-cabinet' },
    },
  },
};

const SECONDS: Record<string, number> = { click: 0.2, long: 3, loop: 60 };
const seconds = (file: string) => SECONDS[file] ?? 30;

let fake: FakeAudio;

async function fresh(opts: { phone?: boolean; refuseRate?: boolean } = {}) {
  device.phone = opts.phone ?? true;
  vi.resetModules();
  fake = installFakeAudio({
    manifest: MANIFEST,
    musicManifest: MUSIC,
    seconds,
    ...(opts.refuseRate ? { refuseRate: true } : {}),
  });
  const { audio } = await import('./engine');
  const { music } = await import('./musicPlayer');
  await audio.start('/');
  audio.unlock();
  music.start('/');
  await settle();
  return { audio, music };
}

/** Ends every source made so far, and moves the clock on (a sound can't start twice within [30 ms]). */
const endAll = () => {
  for (const s of fake.sources) s.end();
  vi.advanceTimersByTime(100);
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('75 §2: half the sample rate on a phone', () => {
  it('Phone mode asks for [24 kHz]', async () => {
    await fresh({ phone: true });
    expect(fake.made).toEqual([{ sampleRate: A.phoneSampleRate }]);
    expect(fake.context().sampleRate).toBe(24000);
  });

  it('falls back to the usual rate when the browser refuses the option', async () => {
    await fresh({ phone: true, refuseRate: true });
    expect(fake.made).toEqual([{ sampleRate: 24000 }, undefined]);
    expect(fake.context().sampleRate).toBe(48000);
  });

  it('the computer keeps the usual rate', async () => {
    await fresh({ phone: false });
    expect(fake.made).toEqual([undefined]);
  });
});

describe('75 §3: decoded sounds within a budget', () => {
  it('over the budget, the least recently played goes first, and comes back by decoding again', async () => {
    const { audio } = await fresh();
    // 30 s at 24 kHz in stereo: 5.76 MB each; four fit in [24] MB.
    for (const id of ['amb.a', 'amb.b', 'amb.c', 'amb.d']) {
      audio.sfx(id);
      await settle();
      endAll();
    }
    expect(audio.memory()).toMatchObject({ n: 4, budgetMb: 24 });
    // Played again: a is now more recent than b.
    audio.sfx('amb.a');
    await settle();
    endAll();
    expect(fake.decodes.filter((f) => f === 'a')).toHaveLength(1);
    audio.sfx('amb.e');
    await settle();
    endAll();
    expect(audio.memory().n).toBe(4);
    expect(audio.memory().mb).toBeLessThanOrEqual(24);
    // b went: playing it decodes it again.
    audio.sfx('amb.b');
    await settle();
    expect(fake.decodes.filter((f) => f === 'b')).toHaveLength(2);
  });

  it('a pinned sound and a sound playing now stay; the rest go as they end when lean', async () => {
    const { audio } = await fresh();
    for (const id of ['ui.click', 'ui.long', 'amb.a']) {
      audio.sfx(id);
      await settle();
    }
    // ui.click and ui.long end; amb.a is still playing.
    for (const s of fake.sources.slice(0, 2)) s.end();
    expect(audio.memory().n).toBe(3);
    audio.setLean(true);
    expect(audio.memory().budgetMb).toBe(0);
    // ui.long is common but not short: it goes. ui.click is pinned; amb.a is playing.
    expect(audio.memory().n).toBe(2);
    fake.sources[2]!.end();
    expect(audio.memory().n).toBe(1);
    audio.setLean(false);
    expect(audio.memory().budgetMb).toBe(A.soundBudgetMb.phone);
  });

  it('the computer’s budget is [96] MB', async () => {
    const { audio } = await fresh({ phone: false });
    expect(audio.memory().budgetMb).toBe(A.soundBudgetMb.computer);
  });

  it('a loop that stops is let go when its fade ends', async () => {
    const { audio } = await fresh();
    const loop = audio.loop('amb.loop', { fadeIn: 1 });
    await settle();
    expect(audio.memory().n).toBe(1);
    loop.fadeOut(1);
    // Still decoded while it fades.
    expect(audio.memory().n).toBe(1);
    fake.sources[0]!.end();
    expect(audio.memory().n).toBe(0);
  });

  it('the Sound tab’s line reads the kept sounds against the budget', async () => {
    const { audio, mbText } = { ...(await fresh()), mbText: (await import('./engine')).mbText };
    audio.sfx('amb.a');
    await settle();
    expect(mbText(audio.memory().mb)).toBe('5.8');
    expect(mbText(123.4)).toBe('123');
  });
});

describe('75 §1: the music keeps only what’s playing', () => {
  it('after a piece change and its fade, only the new piece is kept', async () => {
    const { audio, music } = await fresh();
    await settle();
    music.set({ place: 'station' });
    await settle();
    expect(music.memory().n).toBe(1);
    music.set({ place: 'packing', look: 'trailmate' });
    await settle();
    // During the fade the old piece is still there.
    expect(music.memory().n).toBe(3);
    vi.advanceTimersByTime((2 + A.music.fade.piece + A.music.fadeHoldSec) * 1000 + 100);
    expect(music.memory().n).toBe(2);
    expect(audio.getInfo('music')).toMatch(/^packing · trailmate · kept 2 files · 12 MB$/);
    // Going back decodes it again.
    music.set({ place: 'station' });
    await settle();
    expect(fake.decodes.filter((f) => f === 'station')).toHaveLength(2);
  });

  it('a stop lets go after its fade', async () => {
    const { music } = await fresh();
    await settle();
    music.set({ place: 'station' });
    await settle();
    music.set({ place: 'none' });
    expect(music.memory().n).toBe(1);
    vi.advanceTimersByTime(10_000);
    expect(music.memory().n).toBe(0);
  });

  it('a preload goes after [30] s unplayed, and one preload at a time', async () => {
    const { music } = await fresh();
    await settle();
    music.preload('station');
    await settle();
    expect(music.memory().n).toBe(1);
    music.preload('packing');
    await settle();
    expect(music.memory().n).toBe(2);
    vi.advanceTimersByTime(A.music.preloadDropSec * 1000 + 10);
    expect(music.memory().n).toBe(0);
  });

  it('a preloaded piece that starts is kept', async () => {
    const { music } = await fresh();
    await settle();
    music.preload('station');
    await settle();
    music.set({ place: 'station' });
    await settle();
    vi.advanceTimersByTime(A.music.preloadDropSec * 1000 + 10);
    expect(music.memory().n).toBe(1);
    expect(fake.decodes.filter((f) => f === 'station')).toHaveLength(1);
  });

  it('held, nothing plays until it’s let go', async () => {
    const { audio, music } = await fresh();
    await settle();
    music.hold(true);
    music.set({ place: 'station' });
    await settle();
    expect(fake.sources).toHaveLength(0);
    expect(audio.getInfo('music')).toMatch(/^held/);
    music.hold(false);
    await settle();
    expect(fake.sources).toHaveLength(1);
    expect(music.memory().n).toBe(1);
  });
});
