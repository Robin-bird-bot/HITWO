/**
 * Citro Tub (docs/design/77-new-hikers-citro-tub-and-sounds.md, section 6;
 * the game keeps Gone Fishin's id): the hook slides and drops, the first
 * thing it touches is hooked (a bottle or a chest's item), each depth has its
 * own reel and prize, and the reel waits 1 s. The reel is Stardew Valley's (82,
 * section 2): the catch moves by itself, in the green fills the catch bar, and
 * out of it too long in a row snaps the line.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import type { Prize } from '../prizes/prizes';
import type { Tier } from '../types';
import { deepestDrop, goneFishinBot } from './bot';
import { BAR_H } from '../quick/zoneBar';
import {
  aimAt,
  caughtLine,
  hookDrawY,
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
  type Depth,
  type GoneFishinState,
  type Holds,
} from './logic';

const GF = BALANCE.minigames.goneFishin;
const PZ = BALANCE.minigames.prizes;
const SB = BALANCE.minigames.sketchyBridge;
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
/** Ticks until the reel is over (snapped or caught). */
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
/** The green zone right around the catch, or as far from it as the bar allows. */
const zoneOn = (s: GoneFishinState): GoneFishinState => ({
  ...s,
  zoneY: s.iconY - s.zoneH / 2,
  zoneV: 0,
});
const zoneOff = (s: GoneFishinState): GoneFishinState => ({
  ...s,
  zoneY: s.iconY > BAR_H / 2 ? 0 : BAR_H - s.zoneH,
  zoneV: 0,
});
/** Reels for `sec`, with the zone kept on (or off) the catch. */
const reelFor = (s: GoneFishinState, sec: number, zone = zoneOn) => {
  for (let k = 0; k < Math.round(sec / DT) && s.stage === 'reel'; k++) s = tick(zone(s), DT);
  return s;
};
/** Reels in, keeping the catch in the green. */
const reelIn = (s: GoneFishinState) => reelFor(s, 30);
/** A reel at a depth, past the wait. */
const reeling = (depth: Depth, tier: Tier = 3, seed = 5) => {
  let s = empty(newGoneFishin({ tier, pool: POOL }, ['a'], seed));
  const lane = LANE_DEPTHS.indexOf(depth);
  s = sink(
    lane < 0
      ? { ...s, hookX: s.chests[0]!.x }
      : { ...s, bottles: [bottle(90, lane, s.hookX, WOOD(3))] },
  );
  expect(s.stage).toBe('reel');
  return reelFor(s, GF.reelWaitSec);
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

  it('each depth has its own reel: deeper is slower, with a smaller zone and a faster catch, a chest hardest', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const t = GF.tiers[tier];
      const reels = (['top', 'middle', 'deep', 'chest'] as const).map((d) => reelOf(tier, d));
      expect(reels[1]).toMatchObject({
        fillSec: t.fillSec,
        zone: t.zone,
        iconSpeed: t.iconSpeed,
        darts: false,
      });
      for (let k = 1; k < reels.length; k++) {
        expect(reels[k]!.fillSec).toBeGreaterThan(reels[k - 1]!.fillSec);
        expect(reels[k]!.zone).toBeLessThan(reels[k - 1]!.zone);
        expect(reels[k]!.iconSpeed).toBeGreaterThan(reels[k - 1]!.iconSpeed);
        expect(reels[k]!.snapSec).toBeLessThan(reels[k - 1]!.snapSec);
      }
      expect(reels.map((r) => r.darts)).toEqual([false, false, true, true]);
    }
    // What's hooked sets the reel.
    for (const depth of [...LANE_DEPTHS, 'chest'] as const) {
      const s = reeling(depth, 2);
      expect(s.reel).toEqual(reelOf(2, depth));
      expect(s.zoneH).toBeCloseTo(reelOf(2, depth).zone);
    }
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

  it('the reel waits 1 s before anything on it moves', () => {
    let s = empty(newGoneFishin({ tier: 1, pool: POOL }, ['a'], 5));
    s = sink({ ...s, hookX: s.chests[0]!.x });
    expect(reelWaiting(s)).toBe(true);
    const bar = (x: GoneFishinState) => [x.zoneY, x.zoneV, x.iconY, x.fill, x.outside];
    const still = bar(s);
    s = run(press(s), GF.reelWaitSec - 0.05);
    expect(bar(s)).toEqual(still);
    expect(reelWaiting(s)).toBe(true);
    s = run(s, 0.3);
    expect(reelWaiting(s)).toBe(false);
    expect(s.zoneY).toBeGreaterThan(still[0]!);
  });

  it('holding raises the green, and letting go drops it with a soft bounce (Sketchy Bridge’s physics)', () => {
    let s = reeling('middle');
    const y0 = s.zoneY;
    s = run(press(s), 0.3);
    expect(s.zoneY).toBeGreaterThan(y0);
    expect(s.zoneV).toBeCloseTo(SB.rise * 0.3, 0);
    s = release(s);
    let bounced = false;
    for (let k = 0; k < 240 && !bounced; k++) {
      const v = s.zoneV;
      s = tick(s, DT);
      bounced = v < 0 && s.zoneV > 0;
      if (bounced)
        expect(s.zoneV).toBeCloseTo(-Math.max(-SB.maxSpeed, v - SB.fall * DT) * SB.bounce);
    }
    expect(bounced).toBe(true);
  });

  it('in the green fills the catch bar, and out of it drains it, more slowly', () => {
    const s = reeling('middle');
    const up = reelFor(s, 1);
    expect(up.fill - s.fill).toBeCloseTo(1 / s.reel.fillSec, 2);
    expect(up.outside).toBe(0);
    // The catch comes up with the bar, and sinks back with it.
    expect(hookDrawY(up)).toBeLessThan(hookDrawY(s));
    const down = reelFor(up, 0.5, zoneOff);
    expect(up.fill - down.fill).toBeCloseTo((GF.drain * 0.5) / s.reel.fillSec, 2);
    expect(hookDrawY(down)).toBeGreaterThan(hookDrawY(up));
    expect(reelIn(down).ending).toBe('caught');
  });

  it('out of the green for its snap time in a row snaps the line; stepping back in starts the count again', () => {
    for (const depth of [...LANE_DEPTHS, 'chest'] as const) {
      const s = reeling(depth);
      const { snapSec } = s.reel;
      // Almost, back in for a moment, then almost again: still on.
      let held = reelFor(s, snapSec - 0.1, zoneOff);
      expect(held.outside).toBeCloseTo(snapSec - 0.1, 1);
      held = reelFor(held, 0.05);
      expect(held.outside).toBe(0);
      held = reelFor(held, snapSec - 0.1, zoneOff);
      // An empty catch bar alone doesn't lose it.
      expect(held.fill).toBe(0);
      expect(held.stage).toBe('reel');
      const gone = reelFor(held, 0.2, zoneOff);
      expect(gone.ending).toBe('snapped');
      expect(gone.castsLeft).toBe(s.castsLeft - 1);
      expect(gone.wins.a).toBeUndefined();
    }
  });

  it('left alone, the line snaps', () => {
    const s = reelOut(release(reeling('chest')));
    expect(s.ending).toBe('snapped');
  });

  it('the catch moves by itself: deeper goes faster and farther, and only the deep darts', () => {
    const moves = (depth: Depth) => {
      const speeds: number[] = [];
      const steps: number[] = [];
      for (let seed = 1; seed <= 12; seed++) {
        let s = { ...reeling(depth, 3, seed), fill: -50 };
        for (let k = 0; k < 120 * 8; k++) {
          const next = tick(zoneOn(s), DT);
          speeds.push(Math.abs(next.iconY - s.iconY) / DT);
          if (next.retargetAt !== s.retargetAt) steps.push(Math.abs(next.iconTo - s.iconY));
          expect(next.iconY).toBeGreaterThanOrEqual(0);
          expect(next.iconY).toBeLessThanOrEqual(BAR_H);
          s = next;
        }
      }
      const eased = speeds.filter((v) => v <= reelOf(3, depth).iconSpeed + 1e-6);
      return {
        most: Math.max(...eased),
        darted: speeds.length - eased.length,
        step: steps.reduce((a, b) => a + b, 0) / steps.length,
      };
    };
    const [top, middle, deep] = [moves('top'), moves('middle'), moves('deep')];
    expect(top.most).toBeLessThan(middle.most);
    expect(middle.most).toBeLessThan(deep.most);
    expect(top.step).toBeLessThan(middle.step);
    expect([top.darted, middle.darted]).toEqual([0, 0]);
    expect(deep.darted).toBeGreaterThan(5);
  });

  it('the demo bot catches about [70]% of what it hooks at Tier III', () => {
    let caught = 0;
    let hooked = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let s = newGoneFishin({ tier: 3, pool: POOL }, ['a'], seed);
      const mem = {};
      const rng = seedRng(seed + 9);
      for (let t = 0; t < 200 && !s.over; t += 1 / 60) {
        const a = goneFishinBot(s, mem, rng, t);
        if (a === 'press') s = press(s);
        else if (a === 'release') s = release(s);
        else if (a) s = aimAt(s, a.aim);
        const was = s.stage;
        s = tick(s, 1 / 60);
        if (was === 'reel' && s.stage === 'after') {
          hooked++;
          if (s.ending === 'caught') caught++;
        }
      }
    }
    expect(hooked).toBeGreaterThan(120);
    expect(caught / hooked).toBeGreaterThan(0.55);
    expect(caught / hooked).toBeLessThan(0.85);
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
