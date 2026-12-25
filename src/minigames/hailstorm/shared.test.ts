/** Hailstorm together (docs/design/96-online-movement-games.md, section 2): one clearing, a hiker from each player. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { hailstormSeatBot } from './bot';
import {
  HAILSTORM_RULES as RULES,
  hailWord,
  HERO,
  newHailstorm,
  result,
  spotsFor,
  stonesFor,
  stormSec,
  throwBall,
  throwerOf,
  type HailstormState,
  type Stone,
} from './logic';
import { packGame, unpackGame } from '../shared';
import { playing } from '../quick/turns';

const HS = BALANCE.minigames.hailstorm;
const ONLINE = BALANCE.online.minigames.hailstorm;
const ORDER = ['ana', 'bo', 'cy', 'di'];
const SEATS = { ana: 0, bo: 0, cy: 1, di: 2 };
const game = (seats: Record<string, number> = SEATS, seed = 4, tier: 1 | 2 | 3 | 5 = 2) =>
  newHailstorm({ tier, seats }, ORDER, seed);
const run = (s0: HailstormState, sec: number) => {
  let s = s0;
  for (let k = 0; k < sec / RULES.sec && !s.over; k++) s = RULES.step(s, RULES.sec);
  return s;
};
/** A stone that stays where it is. */
const stone = (x: number, y: number, more: Partial<Stone> = {}): Stone => ({
  id: 99,
  x,
  y,
  vx: 0,
  vy: 0,
  size: 'big',
  ...more,
});
/** One that hits nobody, so the hail isn't all gone. */
const FAR = stone(20, 40, { id: 98 });
const hearts = (s: HailstormState) => s.throwers.map((t) => t.hearts);

describe('Hailstorm together', () => {
  it('a round has a hiker from each player who has one left', () => {
    let s = game();
    expect(s.throwers.map((t) => t.id)).toEqual(['ana', 'cy', 'di']);
    expect(ORDER.map((id) => hailWord(s, id))).toEqual(['NOW', 'WAITING', 'NOW', 'NOW']);
    // The hail's all gone: the next round.
    s = run({ ...s, stones: [] }, 3);
    while (!playing(s.turns)) s = RULES.step(s, RULES.sec);
    expect(s.throwers.map((t) => t.id)).toEqual(['bo']);
    expect(ORDER.map((id) => hailWord(s, id))).toEqual(['DONE', 'NOW', 'DONE', 'DONE']);
    // One player left: as on one device.
    expect(s.throwers[0]).toMatchObject(HERO);
    expect(s.stones).toHaveLength(HS.tiers[2].stones);
    expect(s.clock).toBeLessThanOrEqual(HS.tiers[2].clockSec);
    // The others only watch.
    expect(RULES.act(s, { aim: 0, throw: true }, 1)).toBe(s);
    s = run({ ...s, stones: [] }, 3);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(ORDER);
  });

  it('more hikers, more hail: 2 more stones each, and 4 seconds with 3 or 4', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      const { stones, clockSec } = HS.tiers[tier];
      expect([1, 2, 3, 4].map((n) => stonesFor(tier, n))).toEqual([
        stones,
        stones + 2,
        stones + 4,
        stones + 6,
      ]);
      expect([1, 2, 3, 4].map((n) => stormSec(tier, n))).toEqual([
        clockSec,
        clockSec,
        clockSec + 4,
        clockSec + 4,
      ]);
    }
    const s = game();
    expect(s.stones).toHaveLength(stonesFor(2, 3));
    expect(s.clock).toBe(stormSec(2, 3));
  });

  it('they stand apart round the middle, and no stone starts on one', () => {
    expect(spotsFor(1)).toEqual([HERO]);
    expect(spotsFor(2)).toEqual([
      { x: HERO.x - 18, y: HERO.y },
      { x: HERO.x + 18, y: HERO.y },
    ]);
    for (const n of [2, 3, 4]) {
      const spots = spotsFor(n);
      const far = spots.flatMap((a, i) =>
        spots.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y)),
      );
      expect(Math.min(...far)).toBeCloseTo(ONLINE.apart);
      expect(spots.reduce((t, p) => t + p.x, 0) / n).toBeCloseTo(HERO.x);
      expect(spots.reduce((t, p) => t + p.y, 0) / n).toBeCloseTo(HERO.y);
    }
    const four = { ana: 0, bo: 1, cy: 2, di: 3 };
    for (let seed = 1; seed <= 30; seed++) {
      const s = game(four, seed, 5);
      for (const st of s.stones)
        for (const t of s.throwers)
          expect(Math.hypot(st.x - t.x, st.y - t.y)).toBeGreaterThan(HS.radius.big + 30);
    }
  });

  it('a stone that hits one hiker leaves the others’ hearts alone, and each has their own moment safe', () => {
    const s0 = game();
    const [ana, cy] = s0.throwers;
    let s = run({ ...s0, stones: [FAR, stone(ana!.x - 14, ana!.y + 4)] }, 0.1);
    expect(hearts(s)).toEqual([2, 3, 3]);
    // Ana's safe for now; Cy isn't.
    s = run({ ...s, stones: [...s.stones, stone(cy!.x, cy!.y - 14, { id: 97 })] }, 0.1);
    expect(hearts(s)).toEqual([2, 2, 3]);
  });

  it('one who’s out of hearts sits out the round, and the hail goes on', () => {
    const s0 = game();
    const [ana] = s0.throwers;
    const s = run({ ...s0, stones: [FAR, stone(ana!.x - 14, ana!.y + 4)] }, 3 * HS.safeSec);
    expect(hearts(s)).toEqual([0, 3, 3]);
    expect(s.done).toBe(false);
    expect(ORDER.map((id) => hailWord(s, id))).toEqual(['DONE', 'WAITING', 'NOW', 'NOW']);
    // They can't throw; the others can.
    expect(throwBall(s, 0)).toBe(s);
    expect(throwBall(s, 1).balls).toHaveLength(1);
    // The storm passes: the ones still up have made it.
    const end = run({ ...s, stones: [FAR], clock: 0.05 }, 0.2);
    expect(end.done).toBe(true);
    expect(end.passed).toEqual({ ana: false, cy: true, di: true });
  });

  it('everyone out of hearts ends the round', () => {
    const s0 = game({ ana: 0, bo: 0, cy: 1, di: 1 }, 4, 5);
    const s = run(
      { ...s0, stones: s0.throwers.map((t, k) => stone(t.x, t.y, { id: 90 + k })) },
      0.1,
    );
    expect(s.done).toBe(true);
    expect(s.passed).toEqual({ ana: false, cy: false });
  });

  it('anyone’s snowball breaks any stone: Ana saves Di', () => {
    const s0 = game();
    const di = throwerOf(s0, 2)!;
    const ana = throwerOf(s0, 0)!;
    // Coming straight at Di from the right.
    const coming = stone(di.x + 70, di.y, { vx: -40, size: 'small' });
    const alone = run({ ...s0, stones: [FAR, coming] }, 2);
    expect(hearts(alone)).toEqual([3, 3, 2]);
    const aim = (Math.atan2(coming.y - ana.y, coming.x - 24 - ana.x) * 180) / Math.PI;
    const saved = run(RULES.act({ ...s0, stones: [FAR, coming] }, { aim, throw: true }, 0), 2);
    expect(hearts(saved)).toEqual([3, 3, 3]);
    expect(saved.stones.map((x) => x.id)).toEqual([FAR.id]);
  });

  it('each has their own aim and their own wait', () => {
    let s = RULES.act(run(game(), 0.1), { aim: 0, throw: true }, 0);
    expect(s.throwers.map((t) => t.aim)).toEqual([0, -90, -90]);
    expect(RULES.act(s, { aim: 0, throw: true }, 0).balls).toHaveLength(1);
    s = RULES.act(s, { aim: 45, throw: true }, 1);
    expect(s.balls).toHaveLength(2);
    expect(RULES.act(s, { aim: NaN }, 1)).toBe(s);
  });

  it('a throw comes from where and when its player threw it, however late the word comes', () => {
    const t = sharedTable({ ...game(), stones: [FAR] }, RULES, [0, 12, 20]);
    t.run(30);
    t.act(2, { aim: 90, throw: true });
    t.run(34);
    const at = t.sims[2]!.now().balls;
    expect(at).toHaveLength(1);
    for (const s of t.sims) expect(s.now().balls).toEqual(at);
  });

  it('plays to the end the same on every device', () => {
    for (const seed of [9, 10]) {
      const ends = playShared(game(SEATS, seed), RULES, hailstormSeatBot, { sec: 90 });
      expect(ends[0]!.over).toBe(true);
      for (const e of ends) expect(packGame(e)).toBe(packGame(ends[0]));
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
      const r = result(ends[0]!);
      expect([...r.safe, ...r.hit.map((h) => h.hikerId)].sort()).toEqual(ORDER);
    }
  });
});
