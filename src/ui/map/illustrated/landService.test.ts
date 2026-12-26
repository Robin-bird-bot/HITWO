/**
 * Getting the land onto the screen (Phase 10.5, section 12): a failure falls
 * back to the classic map, and the time it took is logged.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAP_STYLE } from '../../../config/mapStyle';
import { shownMapStyle } from '../mapStyleSetting';
import type { LandInput } from './land/model';

const timings = { land: 800, features: 100, paint: 40 };
vi.mock('./generate', () => ({
  generate: vi.fn(async (key: string) => ({
    result: { key, x0: 0, y0: 0, width: 10, height: 10, scale: 1, timings },
    painted: {},
    sketch: {},
  })),
}));

// Node has no Worker (so the land is made "on the main thread") and no frames.
vi.stubGlobal('requestAnimationFrame', (f: () => void) => setTimeout(f, 0));

const {
  failNextLand,
  forgetLand,
  giveUpSecondsFor,
  landPhase,
  landStatus,
  lastLandTimings,
  requestLand,
  showLand,
} = await import('./landService');
const generate = vi.mocked((await import('./generate')).generate);

const req = (key: string) => ({ key, input: {} as LandInput, scale: 1 });
const settle = async (key: string) => {
  for (let i = 0; i < 50 && landStatus(key).status === 'drawing'; i++) {
    await new Promise((r) => setTimeout(r, 5));
  }
  return landStatus(key);
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the land service', () => {
  it('makes the land and logs how long it took', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    requestLand(req('ok'));
    expect(landStatus('ok').status).toBe('drawing');
    expect((await settle('ok')).status).toBe('ready');
    // The parts, the whole wait, and the give-up time (56, section 11.5).
    expect(lastLandTimings()).toEqual({
      ...timings,
      wall: expect.any(Number),
      rows: 0,
      giveUp: MAP_STYLE.budget.giveUpSeconds,
    });
    expect(info).toHaveBeenCalledWith(expect.stringMatching(/^Illustrated map: \d+ ms \(land 800/));
  });

  it('a failure falls back to the classic map for that section, with a warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    failNextLand();
    requestLand(req('broken'));
    const status = await settle('broken');
    expect(status.status).toBe('failed');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('using the classic map'));
    expect(shownMapStyle('illustrated', status)).toBe('classic');
  });
});

describe('the map style shown', () => {
  it('is the one picked while the land is drawing or ready', () => {
    expect(shownMapStyle('illustrated', { status: 'drawing' })).toBe('illustrated');
    expect(shownMapStyle('illustrated', { status: 'ready' })).toBe('illustrated');
    expect(shownMapStyle('classic', { status: 'ready' })).toBe('classic');
  });

  it('waits longer for a longer trail (56, section 11.5)', () => {
    const rows = (n: number) =>
      ({ tiles: Array.from({ length: n + 2 }, (_, row) => ({ row })) }) as unknown as LandInput;
    expect(giveUpSecondsFor(rows(7))).toBe(15);
    expect(giveUpSecondsFor(rows(5))).toBe(15);
    expect(giveUpSecondsFor(rows(21))).toBe(45);
  });
});

describe('97 §1: a late land', () => {
  const drawn = (key: string) => ({
    result: { key, x0: 0, y0: 0, width: 10, height: 10, scale: 1, timings },
    painted: {},
    sketch: {},
  });
  /** A land that takes until `done`, past its time if the test waits that long. */
  const slow = async (key: string) => {
    let done = () => undefined as void;
    generate.mockImplementationOnce(
      () => new Promise((r) => (done = () => r(drawn(key) as never))) as never,
    );
    requestLand(req(key));
    await vi.advanceTimersByTimeAsync(50);
    return {
      finish: async () => {
        done();
        await vi.advanceTimersByTimeAsync(10);
      },
    };
  };
  const past = MAP_STYLE.budget.giveUpSeconds * 1000 + 500;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'info').mockImplementation(() => {});
  });
  afterEach(() => void vi.useRealTimers());

  it('past its time it keeps drawing, on Classic, and ends ready, never failed', async () => {
    const land = await slow('slow');
    expect(shownMapStyle('illustrated', landStatus('slow'))).toBe('illustrated');
    await vi.advanceTimersByTimeAsync(past);
    expect(landStatus('slow')).toEqual({ status: 'late' });
    expect(shownMapStyle('illustrated', landStatus('slow'))).toBe('classic');
    await vi.advanceTimersByTimeAsync(past * 4);
    expect(landStatus('slow').status).toBe('late');
    await land.finish();
    expect(landStatus('slow')).toMatchObject({ status: 'ready', waiting: true });
    // It's ready, but nothing on the map has changed under anyone.
    expect(shownMapStyle('illustrated', landStatus('slow'))).toBe('classic');
  });

  it('SHOW IT puts it on the map', async () => {
    const land = await slow('pressed');
    await vi.advanceTimersByTimeAsync(past);
    showLand('pressed'); // Not ready: nothing to show.
    expect(landStatus('pressed').status).toBe('late');
    await land.finish();
    showLand('pressed');
    expect(shownMapStyle('illustrated', landStatus('pressed'))).toBe('illustrated');
  });

  it('the next phase puts it on by itself', async () => {
    landPhase('1-morning');
    const land = await slow('waits');
    await vi.advanceTimersByTimeAsync(past);
    landPhase('1-afternoon'); // Still drawing: this one goes by.
    await land.finish();
    landPhase('1-afternoon');
    expect(landStatus('waits')).toMatchObject({ waiting: true });
    landPhase('1-night');
    expect(shownMapStyle('illustrated', landStatus('waits'))).toBe('illustrated');
  });

  it('an error is tried once more, and only then is it Classic', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const before = generate.mock.calls.length;
    generate.mockRejectedValueOnce(new Error('once'));
    requestLand(req('again'));
    await vi.advanceTimersByTimeAsync(50);
    expect(landStatus('again').status).toBe('ready');
    expect(generate.mock.calls.length).toBe(before + 2);
    generate.mockRejectedValueOnce(new Error('once')).mockRejectedValueOnce(new Error('twice'));
    requestLand(req('broken twice'));
    await vi.advanceTimersByTimeAsync(50);
    expect(landStatus('broken twice')).toEqual({ status: 'failed', error: 'twice' });
    expect(generate.mock.calls.length).toBe(before + 4);
    // It isn't asked for again.
    requestLand(req('broken twice'));
    expect(generate.mock.calls.length).toBe(before + 4);
    expect(warn).toHaveBeenCalled();
  });

  it('a new section starts fresh, and the late one it replaced says nothing', async () => {
    const land = await slow('old section');
    await vi.advanceTimersByTimeAsync(past);
    requestLand(req('new section'));
    expect(landStatus('new section').status).toBe('drawing');
    expect(landStatus('old section').status).toBe('idle');
    await vi.advanceTimersByTimeAsync(50);
    await land.finish();
    expect(landStatus('new section')).toMatchObject({ status: 'ready' });
    expect(landStatus('new section')).not.toHaveProperty('waiting');
    expect(landStatus('old section').status).toBe('idle');
  });

  it('drawn again while it’s still drawing (debug), only the second one counts', async () => {
    const land = await slow('redo');
    forgetLand('redo');
    const second = await slow('redo');
    await land.finish();
    expect(landStatus('redo').status).toBe('drawing');
    await second.finish();
    expect(landStatus('redo').status).toBe('ready');
  });
});
