/**
 * Citro Tub (docs/design/77-new-hikers-citro-tub-and-sounds.md, section 6;
 * the game keeps Gone Fishin's id): the hook slides and drops, the first
 * thing it touches is hooked (a bottle or a chest's item), each depth has its
 * own reel and prize, the tension bar waits 1 s, and the line snaps or slips
 * as before.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import type { Prize } from '../prizes/prizes';
import type { Tier } from '../types';
import { deepestDrop, goneFishinBot } from './bot';
import {
  aimAt,
  caughtLine,
  HOOK_X,
  LANE_DEPTHS,
  newGoneFishin,
  press,
  prizeOf,
  reelOf,
  reelWaiting,
  release,
  result,
  rollHolds,
  steer,
  tick,
  type Bottle,
  type GoneFishinState,
  type Holds,
} from './logic';

const GF = BALANCE.minigames.goneFishin;
const PZ = BALANCE.minigames.prizes;
const POOL = ['wood', 'stone'];
const DT = 1 / 120;

const run = (s: GoneFishinState, sec: number) => {
  for (let k = 0; k < Math.round(sec / DT) && !s.over; k++) s = tick(s, DT);
  return s;
};
/** A tub with nothing drifting in it (and nothing coming). */
const empty = (s: GoneFishinState): GoneFishinState => ({
  ...s,
  bottles: [],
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
/** Reels in, keeping the marker in the green. */
const reelIn = (s: GoneFishinState) => {
  for (let k = 0; k < 120 * 30 && s.stage === 'reel'; k++) {
    s = s.marker < s.zone ? press(s) : release(s);
    s = tick(s, DT);
  }
  return s;
};
const bottle = (id: number, lane: number, x: number, holds: Holds): Bottle => ({
  id,
  lane,
  x,
  speed: 0,
  holds,
});
const WOOD = (n: number): Holds => ({ kind: 'resource', res: 'wood', n });
/** A prize's size, to compare: resources, a stat's amount, or a condition's length or stacks. */
const sizeOf = (p: Prize): number =>
  p.kind === 'resources'
    ? p.ids.length
    : p.kind === 'stat'
      ? p.n
      : p.kind === 'condition'
        ? (p.condition.stacks ?? p.condition.length)
        : 0;
/** A lane's bottles, one after another from one seed, as the game rolls them. */
function rollsOf(lane: number, tier: Tier, plush = false): Holds[] {
  const rng: RngState = seedRng(1000 + lane * 10 + tier);
  return Array.from({ length: 800 }, () => rollHolds(rng, lane, tier, POOL, plush));
}

describe('Citro Tub, the hook game in the tub', () => {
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

  it('the first bottle it touches is hooked, and reeled in for what its tag shows', () => {
    let s = empty(newGoneFishin({ tier: 3, pool: POOL }, ['a'], 3));
    // One bottle in the middle lane, right under the hook, and one below it.
    s = {
      ...s,
      bottles: [bottle(90, 1, s.hookX, WOOD(3)), bottle(91, 2, s.hookX, WOOD(5))],
    };
    s = sink(s);
    expect(s.stage).toBe('reel');
    expect(s.hooked).toEqual({ kind: 'bottle', lane: 1, holds: WOOD(3) });
    expect(s.bottles.map((b) => b.id)).toEqual([91]);
    s = reelIn(s);
    expect(s.ending).toBe('caught');
    expect(s.wins.a?.resources).toEqual(['wood', 'wood', 'wood']);
    expect(caughtLine(s.won!)).toBe('YOU GOT 3 WOOD!');
  });

  it('a chest on the bottom holds an item', () => {
    let s = empty(newGoneFishin({ tier: 1, pool: POOL }, ['a'], 4));
    s = { ...s, hookX: s.chests[0]!.x };
    s = sink(s);
    expect(s.hooked).toEqual({ kind: 'chest' });
    expect(s.chests[0]!.taken).toBe(true);
    s = reelIn(s);
    expect(s.ending).toBe('caught');
    expect(s.wins.a?.items).toEqual(['any']);
  });

  it('each depth has its own reel: deeper is slower with a smaller zone, a chest slowest of all', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const t = GF.tiers[tier];
      const [top, middle, deep, chest] = (['top', 'middle', 'deep', 'chest'] as const).map((d) =>
        reelOf(tier, d),
      );
      expect(top!.fillSec).toBeCloseTo(t.fillSec * GF.depths.top.fill);
      expect(top!.zone).toBeCloseTo(t.zone * GF.depths.top.zone);
      expect(middle).toEqual({ fillSec: t.fillSec, zone: t.zone, zoneSpeed: t.zoneSpeed });
      expect(deep!.fillSec).toBeCloseTo(t.fillSec * GF.depths.deep.fill);
      expect(chest!.zoneSpeed).toBeCloseTo(t.zoneSpeed * GF.depths.chest.zoneSpeed);
      expect(top!.fillSec).toBeLessThan(middle!.fillSec);
      expect(middle!.fillSec).toBeLessThan(deep!.fillSec);
      expect(deep!.fillSec).toBeLessThan(chest!.fillSec);
      expect(top!.zone).toBeGreaterThan(middle!.zone);
      expect(middle!.zone).toBeGreaterThan(deep!.zone);
      expect(deep!.zone).toBeGreaterThan(chest!.zone);
      expect(chest!.zoneSpeed).toBeGreaterThan(deep!.zoneSpeed);
    }
    // The hooked bottle's reel is its lane's.
    LANE_DEPTHS.forEach((depth, lane) => {
      let s = empty(newGoneFishin({ tier: 2, pool: POOL }, ['a'], 10 + lane));
      s = sink({ ...s, bottles: [bottle(1, lane, s.hookX, WOOD(1))] });
      const want = reelOf(2, depth);
      expect({ fillSec: s.fillSec, zone: s.zoneSize, zoneSpeed: s.zoneSpeed }).toEqual(want);
    });
    let s = empty(newGoneFishin({ tier: 2, pool: POOL }, ['a'], 14));
    s = sink({ ...s, hookX: s.chests[0]!.x });
    expect(s.fillSec).toBeCloseTo(reelOf(2, 'chest').fillSec);
  });

  it('a deep bottle holds more than a top one at the same tier, whatever it holds', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const [top, middle, deep] = [0, 1, 2].map((lane) => rollsOf(lane, tier));
      for (const kind of ['resource', 'stat', 'condition'] as const) {
        for (const stat of kind === 'stat' ? (['energy', 'morale', 'appetite'] as const) : [null]) {
          const one = (list: Holds[]) =>
            list.find((h) => h.kind === kind && (h.kind !== 'stat' || h.stat === stat))!;
          const [a, b, c] = [top!, middle!, deep!].map((l) =>
            sizeOf(prizeOf({ kind: 'bottle', lane: 0, holds: one(l) })),
          );
          expect(a!, `${tier} ${kind} ${stat}`).toBeLessThanOrEqual(b!);
          expect(b!, `${tier} ${kind} ${stat}`).toBeLessThanOrEqual(c!);
          expect(a!, `${tier} ${kind} ${stat}`).toBeLessThan(c!);
        }
      }
    }
  });

  it('the prize ladder sets the amounts: resources by size, Morale +1 and +2, Energy and Appetite medium, medium, big', () => {
    const tier = 3;
    const [top, middle, deep] = [0, 1, 2].map((lane) => rollsOf(lane, tier));
    const res = (l: Holds[]) => l.find((h) => h.kind === 'resource')!.n;
    expect([res(top!), res(middle!), res(deep!)]).toEqual([
      PZ.resources.small[tier],
      PZ.resources.medium[tier],
      PZ.resources.big[tier],
    ]);
    const stat = (l: Holds[], s: string) => l.find((h) => h.kind === 'stat' && h.stat === s)!.n;
    expect([stat(top!, 'morale'), stat(middle!, 'morale'), stat(deep!, 'morale')]).toEqual([
      PZ.morale[tier],
      PZ.morale[tier] + 1,
      PZ.morale[tier] + 2,
    ]);
    for (const s of ['energy', 'appetite']) {
      expect([stat(top!, s), stat(middle!, s), stat(deep!, s)]).toEqual([
        PZ.stat.medium[tier],
        PZ.stat.medium[tier],
        PZ.stat.big[tier],
      ]);
    }
  });

  it('conditions come as listed: Energized in stacks, Inspired and Happy for phases', () => {
    const at = (lane: number, id: string) =>
      rollsOf(lane, 2).find((h) => h.kind === 'condition' && h.id === id)!;
    [0, 1, 2].forEach((lane) => {
      const n = GF.conditions[lane]!;
      const energized = prizeOf({ kind: 'bottle', lane, holds: at(lane, 'energized') });
      expect(energized).toMatchObject({
        kind: 'condition',
        condition: { id: 'energized', stacks: n, length: GF.energizedDays, unit: 'days' },
      });
      expect(caughtLine(energized)).toBe(`YOU’RE ENERGIZED ×${n}!`);
      for (const id of ['inspired', 'happy']) {
        const p = prizeOf({ kind: 'bottle', lane, holds: at(lane, id) });
        expect(p).toMatchObject({
          kind: 'condition',
          condition: { id, length: n, unit: 'phases' },
        });
        expect(caughtLine(p)).toBe(
          `YOU’RE ${id.toUpperCase()} FOR ${n} PHASE${n === 1 ? '' : 'S'}!`,
        );
      }
    });
    expect(caughtLine({ kind: 'stat', stat: 'energy', n: 2 })).toBe('YOU GOT +2 ENERGY!');
  });

  it('what bottles hold leans as weighted: resources most, then stats, then conditions', () => {
    const all = [0, 1, 2].flatMap((lane) => rollsOf(lane, 2));
    const share = (k: string) => all.filter((h) => h.kind === k).length / all.length;
    const H = GF.holds;
    const total = H.resource + H.stat + H.condition;
    expect(share('resource')).toBeCloseTo(H.resource / total, 1);
    expect(share('stat')).toBeCloseTo(H.stat / total, 1);
    expect(share('condition')).toBeCloseTo(H.condition / total, 1);
  });

  it('a plush hiker’s Appetite bottles hold Morale instead, the same amount', () => {
    const plain = rollsOf(2, 3);
    const plush = rollsOf(2, 3, true);
    expect(plush.some((h) => h.kind === 'stat' && h.stat === 'appetite')).toBe(false);
    plain.forEach((h, k) => {
      if (h.kind === 'stat' && h.stat === 'appetite') {
        expect(plush[k]).toEqual({ kind: 'stat', stat: 'morale', n: h.n });
      } else expect(plush[k]).toEqual(h);
    });
    // In the game: the plush hiker's tub has no Appetite bottles.
    let s = newGoneFishin({ tier: 3, pool: POOL, plush: ['p'] }, ['p'], 21);
    s = run(s, 30);
    expect(s.bottles.some((b) => b.holds.kind === 'stat' && b.holds.stat === 'appetite')).toBe(
      false,
    );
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

  it('bottles drift left to right, and new ones keep coming', () => {
    let s = newGoneFishin({ tier: 2, pool: POOL }, ['a'], 7);
    expect(s.bottles.length).toBeGreaterThan(0);
    const first = s.bottles[0]!;
    const later = run(s, 1);
    const same = later.bottles.find((b) => b.id === first.id);
    if (same) expect(same.x).toBeGreaterThan(first.x);
    s = run(s, 20);
    expect(s.nextId).toBeGreaterThan(later.nextId);
    expect(s.bottles.every((b) => b.holds.kind !== 'resource' || POOL.includes(b.holds.res))).toBe(
      true,
    );
  });

  it('is the same game from the same seed', () => {
    const play = () => {
      let s = newGoneFishin({ tier: 4, pool: POOL }, ['a', 'b'], 77);
      const mem = {};
      const rng = seedRng(5);
      let t = 0;
      for (let k = 0; k < 120 * 60 && !s.over; k++) {
        t += DT;
        const a = goneFishinBot(s, mem, rng, t);
        if (a === 'press') s = press(s);
        else if (a === 'release') s = release(s);
        else if (a) s = aimAt(s, a.aim);
        s = tick(s, DT);
      }
      return s;
    };
    const one = play();
    const two = play();
    expect(two.bottles).toEqual(one.bottles);
    expect(two.wins).toEqual(one.wins);
  });

  it('the bot drops for the deepest bottle nothing shallower is in the way of', () => {
    let s = empty(newGoneFishin({ tier: 1, pool: POOL }, ['a'], 9));
    s = {
      ...s,
      hookX: 160,
      bottles: [bottle(1, 0, 150, WOOD(1)), bottle(2, 2, 200, WOOD(5)), bottle(3, 2, 150, WOOD(5))],
    };
    // The deep bottle at 150 has a top one over it; the one at 200 is clear.
    expect(deepestDrop(s)).toBe(200);
    s = { ...s, bottles: [bottle(1, 0, 150, WOOD(1)), bottle(3, 2, 150, WOOD(5))] };
    expect(deepestDrop(s)).toBe(150);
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
    const got = Object.values(r.wins ?? {}).filter((w) => Object.keys(w).length > 0);
    expect(got.length).toBeGreaterThan(0);
  });
});
