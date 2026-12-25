import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { samples } from '../../../test/slow';
import type { Tier } from '../../types';
import { playOut } from '../playOut.testing';
import type { Way } from '../walk';
import { supplyBot } from './bot';
import type { Course } from './course';
import {
  act,
  metersIn,
  metersOf,
  newSupply,
  passed,
  step,
  SUPPLY_RULES,
  supplyOn,
  waysFor,
  type SupplyState,
} from './logic';

// Whole games by bots take a while on GitHub's slower machine.
vi.setConfig({ testTimeout: 60_000 });

const SL = BALANCE.coopGames.supplyLine;
const DT = SUPPLY_RULES.sec;
/** A straight 100 m, walls 30 away, with a post half way. */
const STRAIGHT: Course = {
  legs: [{ x0: 0, y0: 0, x1: 400, y1: 0, r: 30, at: 0, len: 400 }],
  pockets: [],
  things: [],
  clocks: [],
  posts: [
    { x: 0, y: 0, at: 0 },
    { x: 200, y: 0, at: 200 },
  ],
  total: 400,
};
const start = (more: Partial<Course> = {}, players = 2, sec = 60) =>
  supplyOn({ ...STRAIGHT, ...more }, 3, players, sec);
const hold = (s: SupplyState, place: number, ways: readonly Way[]) =>
  act(s, { k: 'hold', ways }, place);
const run = (s: SupplyState, sec: number) => {
  for (let t = 0; t < sec - 1e-9; t += DT) s = step(s, DT);
  return s;
};

describe('Supply Line’s rules (89-co-op-games.md, section 6)', () => {
  it('shares the directions out by place in line', () => {
    expect([0, 1].map((p) => waysFor(2, p))).toEqual([
      [0, 2],
      [3, 1],
    ]);
    expect([0, 1, 2].map((p) => waysFor(3, p))).toEqual([[0], [2], [3, 1]]);
    expect([0, 1, 2, 3].map((p) => waysFor(4, p))).toEqual([[0], [2], [3], [1]]);
  });

  it('a player’s other directions do nothing', () => {
    const s = hold(start(), 0, [1, 0]);
    expect(s.held).toEqual([[0], []]);
    expect(hold(s, 0, [0, 3])).toBe(s);
    expect(hold(s, 5, [1])).toBe(s);
  });

  it('holding speeds it up to 60 a second, and letting go slows it', () => {
    let s = run(hold(start(), 1, [1]), 1.5);
    expect(s.vx).toBe(SL.speed);
    expect(s.at).toBeGreaterThan(50);
    s = run(hold(s, 1, []), 0.3);
    expect(s.vx).toBeLessThan(SL.speed);
    expect(s.vx).toBeGreaterThan(0);
    expect(run(s, 1).vx).toBe(0);
  });

  it('opposite ways held together cancel out', () => {
    const s = run(hold(hold(start({}, 4), 2, [3]), 3, [1]), 1);
    expect(s.x).toBe(0);
  });

  it('a wall is a bump, and leaning on it is the same one', () => {
    const s = run(hold(start(), 0, [0]), 3);
    expect(s.hits).toBe(1);
    expect(s.y).toBeGreaterThan(-30);
  });

  it('three bumps send it back to the last post, and a post clears the count', () => {
    let s = start();
    const bump = () => {
      s = run(hold(s, 0, [0]), 1.2);
      s = run(hold(s, 0, []), 0.8);
    };
    bump();
    bump();
    expect([s.bumps, s.backs]).toEqual([2, 0]);
    s = { ...s, x: 195, at: 195, y: 0, vx: 40, vy: 0 };
    s = run(s, 0.4);
    expect([s.post, s.bumps]).toEqual([1, 0]);
    s = run({ ...s, x: 260, at: 260 }, 0.1);
    bump();
    bump();
    s = hold(s, 0, [0]);
    while (!s.back) s = step(s, DT);
    expect(s.backs).toBe(1);
    s = hold(s, 0, []);
    while (s.back) s = step(s, DT);
    expect([s.x, s.y, s.bumps, s.back]).toEqual([200, 0, 0, null]);
  });

  it('a clock adds five seconds, once', () => {
    let s = start({ clocks: [{ x: 30, y: 0 }] });
    s = run(hold(s, 1, [1]), 1);
    expect(s.taken).toEqual([true]);
    expect(s.left).toBeCloseTo(60 - s.time + SL.clockSec, 5);
  });

  it('a bird in the way is a bump, and it’s knocked back', () => {
    const at = { x: 40, y: 0 };
    let s = start({ things: [{ k: 'bird', a: at, b: at, off: 0 }] });
    s = run(hold(s, 1, [1]), 0.95);
    expect(s.hits).toBe(1);
    expect(s.x).toBeLessThan(40);
  });

  it('water is a bump only while it pours', () => {
    const fall = { k: 'waterfall', x: 35, y: -34, w: 10, h: 68, off: 0 } as const;
    const dry = SL.waterfall.pouring;
    expect(run(hold(start({ things: [fall] }), 1, [1]), 1.4).hits).toBe(1);
    expect(run(hold(start({ things: [{ ...fall, off: dry }] }), 1, [1]), 1.4).hits).toBe(0);
  });

  it('a gust pushes it, and holding the other way holds it', () => {
    const gust = { k: 'gust', x: -50, y: -40, w: 200, h: 80, way: 0, off: 0 } as const;
    expect(start({ things: [gust] }).vy).toBe(0);
    expect(run(start({ things: [gust] }), 0.8).y).toBeLessThan(-8);
    expect(Math.abs(run(hold(start({ things: [gust] }), 0, [2]), 0.4).y)).toBeLessThan(6);
  });

  it('it’s in at camp, and out when time’s up', () => {
    let s = run(hold(start(), 1, [1]), 9);
    expect(passed(s)).toBe(true);
    expect(metersIn(s)).toBe(metersOf(s));
    expect(s.over).toBe(true);
    s = run(start({}, 2, 2), 2.1);
    expect([s.end, s.over, passed(s)]).toEqual(['time', false, false]);
    expect(run(s, SL.answerSec).over).toBe(true);
  });

  for (const tier of [1, 2, 3, 4, 5] as Tier[])
    for (const players of [2, 3, 4])
      it(`Tier ${tier}, ${players} players: the bots fly it in with time to spare`, () => {
        for (const seed of samples([11, 23, 37, 58, 71, 94], 1)) {
          const s = playOut(
            newSupply(tier, players, seed * 31 + players),
            SUPPLY_RULES,
            Array.from({ length: players }, () => supplyBot),
            { seed },
          );
          expect(passed(s)).toBe(true);
          expect(s.time / SL.tiers[tier].sec).toBeLessThan(0.8);
        }
      }, 60_000);
});
