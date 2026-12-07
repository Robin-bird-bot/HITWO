/**
 * One song from Hiker Select to the packing slots (53-dec-7, section 1.7):
 * a claim swapped for another never tells the player "nothing" in between.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MusicScene } from './music';
import { chooseMusic, parseMusicManifest, planMusic } from './music';
import { claimMusic, releaseMusic } from './useMusic';

const set = vi.hoisted(() => vi.fn<(scene: MusicScene) => void>());
vi.mock('./musicPlayer', () => ({ music: { set } }));

const REAL = parseMusicManifest(
  Object.values(
    import.meta.glob('../../public/assets/audio/music/manifest.json', {
      eager: true,
      import: 'default',
    }),
  )[0],
);

/** Lets the deferred settle run. */
const settled = () => new Promise<void>((done) => queueMicrotask(done));

describe('the music claims settle once a render', () => {
  beforeEach(() => set.mockClear());

  it('swapping Hiker Select’s claim for the packing slots’ never plays a stop', async () => {
    claimMusic(901, 0, { place: 'select' });
    await settled();
    expect(set.mock.calls.map(([s]) => s)).toEqual([{ place: 'select' }]);
    set.mockClear();
    // The screen's claim changes: React runs the cleanup, then the new effect.
    releaseMusic(901);
    claimMusic(901, 0, { place: 'packing', look: 'trailmate' });
    await settled();
    expect(set.mock.calls.map(([s]) => s)).toEqual([{ place: 'packing', look: 'trailmate' }]);
    releaseMusic(901);
    await settled();
  });

  it('the select and the packing slots play the same song and version, so the player keeps it', () => {
    const select = chooseMusic({ place: 'select' }, REAL);
    const cabinet = chooseMusic({ place: 'packing', look: 'cabinet' }, REAL);
    const trailmate = chooseMusic({ place: 'packing', look: 'trailmate' }, REAL);
    expect(select).toEqual({ piece: 'andante', version: 'main' });
    expect(cabinet).toEqual(select);
    expect(trailmate).toEqual(select);
    const playing = { piece: 'andante', version: 'main', startedAt: 0 };
    expect(planMusic(playing, trailmate, REAL, 10).kind).toBe('keep');
  });

  it('a claim let go with nothing after it still stops the music', async () => {
    claimMusic(902, 0, { place: 'select' });
    await settled();
    set.mockClear();
    releaseMusic(902);
    await settled();
    expect(set.mock.calls.map(([s]) => s)).toEqual([{ place: 'none' }]);
  });
});
