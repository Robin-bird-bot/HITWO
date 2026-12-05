/**
 * Gone Fishin’ (docs/design/48-hikers-games-and-gallery.md, section 6.12):
 * the hook slides and drops, the first thing it touches is hooked (a
 * floating resource or a chest's item), the tension bar waits 1 s, and the
 * line snaps or slips as before.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { goneFishinBot } from './bot';
import {
  aimAt,
  HOOK_X,
  newGoneFishin,
  press,
  reelWaiting,
  release,
  result,
  steer,
  tick,
  type GoneFishinState,
} from './logic';

const GF = BALANCE.minigames.goneFishin;
const PZ = BALANCE.minigames.prizes;
const POOL = ['wood', 'stone'];
const DT = 1 / 120;

const run = (s: GoneFishinState, sec: number) => {
  for (let k = 0; k < Math.round(sec / DT) && !s.over; k++) s = tick(s, DT);
  return s;
};
/** A river with nothing floating in it (and nothing coming). */
const empty = (s: GoneFishinState): GoneFishinState => ({
  ...s,
  floaters: [],
  spawnAt: s.spawnAt.map(() => 1e9),
});
/** Ticks until the reel is over (snapped, slipped or caught). */
const reelOut = (s: GoneFishinState) => {
  for (let k = 0; k < 120 * 30 && s.stage === 'reel'; k++) s = tick(s, DT);
  return s;
};
/** Sinks the hook until it hooks something or comes up empty. */
const sink = (s: GoneFishinState) => {
  s = release(press(s));
  for (let k = 0; k < 2000 && s.stage === 'drop'; k++) s = tick(s, DT);
  return s;
};

describe('Gone Fishin’', () => {
  it('the hook slides with the arrows and toward the pointer, and stays on the rail', () => {
    let s = newGoneFishin({ tier: 1, pool: POOL }, ['a'], 1);
    const x0 = s.hookX;
    s = run(steer(s, 1), 0.5);
    expect(s.hookX).toBeCloseTo(x0 + GF.hookSpeed * 0.5, 0);
    s = run(steer(s, 1), 5);
    expect(s.hookX).toBe(HOOK_X.max);
    s = run(aimAt(steer(s, 0), 100), 5);
    expect(s.hookX).toBeCloseTo(100, 5);
  });

  it('a hook that touches nothing comes back up empty, and the cast is used', () => {
    let s = empty(newGoneFishin({ tier: 1, pool: POOL }, ['a'], 2));
    s = { ...s, chests: s.chests.map((c) => ({ ...c, taken: true })) };
    s = sink(s);
    expect(s.stage).toBe('after');
    expect(s.ending).toBe('empty');
    expect(s.castsLeft).toBe(s.casts - 1);
  });

  it('the first floater it touches is hooked: the tier’s small number of that resource', () => {
    let s = empty(newGoneFishin({ tier: 3, pool: POOL }, ['a'], 3));
    // One floater in the middle lane, right under the hook, and one below it.
    s = {
      ...s,
      floaters: [
        { id: 90, res: 'stone', lane: 1, x: s.hookX, speed: 0 },
        { id: 91, res: 'wood', lane: 2, x: s.hookX, speed: 0 },
      ],
    };
    s = sink(s);
    expect(s.stage).toBe('reel');
    expect(s.hooked).toEqual({ kind: 'resource', res: 'stone', n: PZ.resources.small[3] });
    expect(s.floaters.map((f) => f.id)).toEqual([91]);
  });

  it('a chest on the bottom holds an item', () => {
    let s = empty(newGoneFishin({ tier: 1, pool: POOL }, ['a'], 4));
    s = { ...s, hookX: s.chests[0]!.x };
    s = sink(s);
    expect(s.hooked).toEqual({ kind: 'chest' });
    expect(s.chests[0]!.taken).toBe(true);
    // Reel it in: keep the marker in the green.
    for (let k = 0; k < 120 * 20 && s.stage === 'reel'; k++) {
      s = s.marker < s.zone ? press(s) : release(s);
      s = tick(s, DT);
    }
    expect(s.ending).toBe('caught');
    expect(s.wins.a?.items).toEqual(['any']);
  });

  it('the tension bar waits 1 s before it moves, then snaps if held too high', () => {
    let s = empty(newGoneFishin({ tier: 1, pool: POOL }, ['a'], 5));
    s = sink({ ...s, hookX: s.chests[0]!.x });
    expect(reelWaiting(s)).toBe(true);
    const still = { marker: s.marker, zone: s.zone, fill: s.fill };
    s = run(press(s), GF.reelWaitSec - 0.05);
    expect({ marker: s.marker, zone: s.zone, fill: s.fill }).toEqual(still);
    expect(reelWaiting(s)).toBe(true);
    s = reelOut(s);
    expect(s.ending).toBe('snapped');
    expect(s.wins.a).toBeUndefined();
  });

  it('lets go too long and it slips off', () => {
    let s = empty(newGoneFishin({ tier: 1, pool: POOL }, ['a'], 6));
    s = sink({ ...s, hookX: s.chests[0]!.x });
    s = reelOut(release(s));
    expect(s.ending).toBe('slipped');
  });

  it('floaters drift left to right, and new ones keep coming', () => {
    let s = newGoneFishin({ tier: 2, pool: POOL }, ['a'], 7);
    expect(s.floaters.length).toBeGreaterThan(0);
    const first = s.floaters[0]!;
    const later = run(s, 1);
    const same = later.floaters.find((f) => f.id === first.id);
    if (same) expect(same.x).toBeGreaterThan(first.x);
    s = run(s, 20);
    expect(s.nextId).toBeGreaterThan(later.nextId);
    expect(s.floaters.every((f) => POOL.includes(f.res))).toBe(true);
  });

  it('each hiker gets the tier’s casts; everyone keeps what they caught; the bot plays it through', () => {
    let s = newGoneFishin({ tier: 1, pool: POOL }, ['a', 'b'], 8);
    const mem = {};
    const rng = seedRng(3);
    let t = 0;
    for (let k = 0; k < 120 * 120 && !s.over; k++) {
      t += DT;
      const a = goneFishinBot(s, mem, rng, t);
      if (a === 'press') s = press(s);
      else if (a === 'release') s = release(s);
      else if (a) s = aimAt(s, a.aim);
      s = tick(s, DT);
    }
    expect(s.over).toBe(true);
    const r = result(s);
    expect(r.safe).toEqual(['a', 'b']);
    const got = Object.values(r.wins ?? {}).reduce(
      (n, w) => n + (w.resources?.length ?? 0) + (w.items?.length ?? 0),
      0,
    );
    expect(got).toBeGreaterThan(0);
  });
});
