import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { samples } from '../../../test/slow';
import type { Tier } from '../../types';
import { playOut } from '../playOut.testing';
import type { Spot, Way } from '../walk';
import { mapBot } from './bot';
import type { Forest } from './forest';
import {
  deerAt,
  halfOf,
  MAP_RULES,
  mapSec,
  newMap,
  passed,
  walkerAt,
  type MapState,
} from './logic';

const MC = BALANCE.coopGames.mapCompass;
const { act, step, sec: DT } = MAP_RULES;
/** One trail, right and then down, past two landmarks. */
const WOOD: Forest = {
  w: 22,
  h: 14,
  trails: [
    [
      { x: 2.5, y: 3.5 },
      { x: 12.5, y: 3.5 },
      { x: 12.5, y: 9.5 },
    ],
  ],
  marks: [
    { kind: 'owl', x: 7.5, y: 1.5 },
    { kind: 'pond', x: 17.5, y: 11.5 },
    { kind: 'pond', x: 3.5, y: 11.5 },
  ],
  trees: [],
};
function wood(at?: Spot, trees: Forest['trees'] = []): MapState {
  const s = newMap(1, 2, 5);
  const p = at ?? WOOD.trails[0]![0]!;
  return {
    ...s,
    forest: { ...WOOD, trees },
    walkers: [{ ...s.walkers[0]!, ...p, steps: [[p.x, p.y]] }],
  };
}
const run = (s: MapState, sec: number): MapState => {
  for (let t = 0; t < sec - 1e-9; t += DT) s = step(s, DT);
  return s;
};
const hold = (s: MapState, place: number, ...ways: Way[]) => act(s, { k: 'hold', ways }, place);

describe('Map & Compass’s rules (89-co-op-games.md, section 8)', () => {
  it('has the 1st and 3rd walk, and the others read; two readers have half each', () => {
    expect([0, 1, 2, 3].map(walkerAt)).toEqual([0, null, 1, null]);
    expect([1, 3].map((p) => halfOf(4, p))).toEqual([0, 1]);
    expect(halfOf(2, 1)).toBeNull();
    expect(halfOf(3, 1)).toBeNull();
    expect([2, 3, 4].map((n) => newMap(2, n, 3).walkers.length)).toEqual([1, 2, 2]);
  });

  it('walks while a way is held, as fast on a slant', () => {
    const straight = run(hold(wood(), 0, 1), 1).walkers[0]!;
    expect(straight.x - 2.5).toBeCloseTo(MC.speed, 1);
    const slant = run(hold(wood(), 0, 1, 2), 0.5).walkers[0]!;
    expect(Math.hypot(slant.x - 2.5, slant.y - 3.5)).toBeCloseTo(MC.speed / 2, 1);
    // Both ways at once: the newer one.
    expect(run(hold(wood({ x: 5, y: 3.5 }), 0, 3, 1), 0.5).walkers[0]!.x).toBeLessThan(5);
  });

  it('gives a reader nothing to do but hand over a map', () => {
    const s = wood();
    expect(hold(s, 1, 1)).toBe(s);
    expect(act(s, { k: 'hand' }, 0).handed).toBe(false);
    expect(act(s, { k: 'hand' }, 1).handed).toBe(true);
  });

  it('goes round a tree in the way', () => {
    const s = run(hold(wood(undefined, [{ x: 4.5, y: 3.52, r: 1 }]), 0, 1), 3);
    expect(s.walkers[0]!.x).toBeGreaterThan(5.5);
    expect(s.walkers[0]!.lostAt).toBeNull();
  });

  it('takes a lost walker back to the last landmark they passed', () => {
    let s = run(hold(wood(), 0, 1), 6.2 / MC.speed);
    expect(s.walkers[0]!.safe).toBeCloseTo(5);
    // A tile off the trail's edge is still fine.
    s = run(hold(s, 0, 2), (MC.offTiles + 0.4) / MC.speed);
    expect(s.walkers[0]!.lostAt).toBeNull();
    s = run(s, 0.3);
    const w = s.walkers[0]!;
    expect(w.lostAt).not.toBeNull();
    expect([w.x, w.y]).toEqual([7.5, 3.5]);
    // They stand still a moment, then the way held counts again.
    s = run(s, MC.lostSec - 0.35);
    expect(s.walkers[0]!.y).toBe(3.5);
    expect(run(s, 0.6).walkers[0]!.y).toBeGreaterThan(3.6);
  });

  it('is lost back to the start before any landmark', () => {
    const s = run(hold(wood(), 0, 0), 2);
    expect(s.walkers[0]!.steps.at(-1)).toEqual([2.5, 3.5]);
  });

  it('wins when every walker’s at their flag', () => {
    let s = run(hold(wood({ x: 12.5, y: 8 }), 0, 2), 1.5);
    expect(s.end?.won).toBe(true);
    expect(passed(s)).toBe(true);
    s = run(s, MC.doneSec + 0.1);
    expect(s.over).toBe(true);

    const two = newMap(1, 4, 7);
    const flag = two.forest.trails[0]!.at(-1)!;
    const one = { ...two, walkers: two.walkers.map((w, i) => (i ? w : { ...w, ...flag })) };
    const near = run(hold(one, 0, 0), 0.1);
    expect(near.walkers[0]!.there).toBe(true);
    expect(near.end).toBeNull();
  });

  it('ends at the clock’s end, with a look at the whole map', () => {
    let s: MapState = { ...wood(), left: 0.05 };
    s = run(s, 0.1);
    expect(s.end?.won).toBe(false);
    expect(passed(s)).toBe(false);
    expect(run(s, MC.answerSec - 0.5).over).toBe(false);
    expect(run(s, MC.answerSec + 0.5).over).toBe(true);
  });

  it('has the deer wander from pond to pond', () => {
    expect(deerAt(WOOD, 0)!.x).toBe(17.5);
    expect(deerAt(WOOD, MC.deerSec + 0.1)!.x).toBe(3.5);
    expect(deerAt(WOOD, 2 * MC.deerSec + 0.1)!.x).toBe(17.5);
    expect(deerAt({ ...WOOD, marks: [] }, 3)).toBeUndefined();
  });

  it('has the spec’s times, and Food gives more', () => {
    expect(([1, 2, 3, 4, 5] as Tier[]).map((t) => mapSec(t))).toEqual([60, 70, 80, 90, 100]);
    expect(mapSec(1, { 'prep.extraSec': MC.foodSec })).toBe(60 + MC.foodSec);
  });
});

describe('the bots', () => {
  const games = ([1, 2, 3, 4, 5] as Tier[]).flatMap((tier) =>
    [2, 3, 4].flatMap((n) => Array.from({ length: 10 }, (_, i) => [tier, n, i * 131 + 7] as const)),
  );
  it('always get there, with time to spare', () => {
    for (const [tier, n, seed] of samples(games, 16)) {
      const s = playOut(newMap(tier, n, seed), MAP_RULES, Array(n).fill(mapBot), { seed });
      expect(s.end?.won, `Tier ${tier}, ${n} players, seed ${seed}`).toBe(true);
      expect(s.left / s.total).toBeGreaterThan(0.4);
    }
  }, 60_000);

  it('hand a walker the map when they have it', () => {
    let handed = 0;
    playOut(newMap(2, 2, 9), MAP_RULES, [mapBot, mapBot], {
      seed: 9,
      each: (s) => {
        if (s.handed && !handed) handed = s.time;
        return s;
      },
    });
    expect(handed).toBeGreaterThan(0);
    expect(handed).toBeLessThan(2);
  });
});
