import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { samples } from '../../../test/slow';
import type { Tier } from '../../types';
import { playOut } from '../playOut.testing';
import { heading, type Spot, type Way } from '../walk';
import { canoeBot } from './bot';
import type { Course } from './course';
import {
  along,
  CANOE_RULES,
  canoeJobs,
  canoeSec,
  isUp,
  newCanoe,
  onLog,
  passed,
  rolling,
  steady,
  type CanoeState,
} from './logic';

const CC = BALANCE.coopGames.canoeCarry;
const { act, step, sec: DT } = CANOE_RULES;
const [UP, RIGHT, DOWN, LEFT] = [0, 1, 2, 3] as const;

/** Open ground, with only what a test puts on it. */
function field(players = 2, more: Partial<Course> = {}, tier: Tier = 3): CanoeState {
  const s = newCanoe(tier, players, 5);
  const course: Course = {
    h: 600,
    way: [
      { x: 160, y: 600 },
      { x: 160, y: 0 },
    ],
    things: [],
    gullies: [],
    logs: [],
    ...more,
  };
  const at = (y: number): Spot => ({ x: 160, y });
  return {
    ...s,
    course,
    front: at(300),
    back: at(300 + CC.long),
    middle: s.middle && at(300 + CC.long / 2),
  };
}
const run = (s: CanoeState, sec: number): CanoeState => {
  for (let t = 0; t < sec - 1e-9; t += DT) s = step(s, DT);
  return s;
};
const hold = (s: CanoeState, place: number, ...ways: Way[]) => act(s, { k: 'hold', ways }, place);
const all = (s: CanoeState, ...ways: Way[]) => s.held.reduce((o, _, i) => hold(o, i, ...ways), s);
const lift = (s: CanoeState, place: number) => act(s, { k: 'lift' }, place);
const long = (s: CanoeState) => Math.hypot(s.front.x - s.back.x, s.front.y - s.back.y);
const tree = (x: number, y: number) => ({ x, y, r: 9, kind: 'tree' as const });

describe('carrying it (89-co-op-games.md, section 10)', () => {
  it('goes the way both of them walk, at full speed, and keeps its length', () => {
    const s = run(all(field(), UP), 1);
    expect(s.front.y).toBeCloseTo(300 - CC.speed, 0);
    expect(long(s)).toBeCloseTo(CC.long, 3);
    const slant = heading([UP, RIGHT]);
    expect(Math.hypot(slant.x, slant.y)).toBeCloseTo(1);
    expect(heading([UP, DOWN])).toEqual({ x: 0, y: -1 });
  });

  it('turns between them: each end is its player’s', () => {
    const s = run(hold(field(), 0, RIGHT), 1);
    expect(s.front.x).toBeGreaterThan(185);
    expect(s.back.x).toBeLessThan(165);
    expect(long(s)).toBeCloseTo(CC.long, 3);
  });

  it('is dragged along, slower, by one who pulls away', () => {
    const s = run(hold(field(), 0, UP), 1);
    expect(300 - s.front.y).toBeCloseTo(CC.speed * CC.dragging, 0);
    expect(s.back.y).toBeCloseTo(s.front.y + CC.long, 3);
    // Two pulling against each other get nowhere.
    expect(run(hold(hold(field(), 0, UP), 1, DOWN), 1).front.y).toBeCloseTo(300, 3);
  });

  it('can’t be pushed closer', () => {
    expect(run(hold(field(), 1, UP), 1).front.y).toBeCloseTo(300, 3);
    expect(run(hold(field(), 0, DOWN), 1).back.y).toBeCloseTo(300 + CC.long, 3);
    expect(along(-1, 1)).toEqual([0, 0]);
    expect(along(0.5, 1)).toEqual([0.5, 0.5]);
    expect(along(1, 1)).toEqual([1, 1]);
  });
});

describe('scratches', () => {
  it('scratches it once a bump, and it stops there', () => {
    let s = run(all(field(2, { things: [tree(160, 240)] }), UP), 2);
    expect(s.scratches).toBe(1);
    expect(s.front.y).toBeGreaterThan(240 + 9);
    // Leaning on it is the same bump, however long.
    s = run(s, 3);
    expect(s.scratches).toBe(1);
    // Off it and into it again is another.
    s = run(all(s, DOWN), 1);
    s = run(all(s, UP), 2);
    expect(s.scratches).toBe(2);
  });

  it('cracks at the fifth, and the game is lost', () => {
    let s: CanoeState = {
      ...field(2, { things: [tree(160, 280)] }),
      scratches: CC.scratches - 1,
    };
    s = run(all(s, UP), 1);
    expect(s.end).toMatchObject({ won: false, cracked: true });
    expect(passed(s)).toBe(false);
    expect(run(s, CC.answerSec + 0.1).over).toBe(true);
  });

  it('breaks a rock that rolls into it', () => {
    const s = field(2, { gullies: [{ y: 330, way: 1, first: 0 }] });
    const hit = run(s, 4);
    expect(hit.scratches).toBe(1);
    expect(hit.broken).toEqual([0]);
    // Rocks keep coming, one at a time.
    const every = CC.rolling.everySec[2]!;
    expect(rolling(s.course.gullies[0]!, 3, 1).map((k) => k.n)).toEqual([0]);
    expect(rolling(s.course.gullies[0]!, 3, every + 1).at(0)!.n).toBe(1);
    expect(rolling({ y: 0, way: -1, first: 0 }, 3, 1)[0]!.x).toBeGreaterThan(200);
  });
});

describe('logs', () => {
  const s0 = field(2, { logs: [280] });
  it('stop it until they lift together', () => {
    let s = run(all(s0, UP), 2);
    expect(onLog(s)).toBe(280);
    expect(s.front.y).toBeCloseTo(280 - CC.logReach, 1);
    // Too far apart.
    s = run(lift(s, 0), CC.liftSec + 0.1);
    s = run(lift(s, 1), 0.1);
    expect(s.lifted).toBe(0);
    s = run(lift(s, 0), 0.05);
    expect(s.lifted).toBe(1);
    expect(isUp(s)).toBe(true);
    s = run(s, 3);
    expect(isUp(s)).toBe(false);
    expect(s.back.y).toBeLessThan(280);
    expect(s.scratches).toBe(0);
  });

  it('take no notice of a LIFT anywhere else', () => {
    const s = run(lift(lift(s0, 0), 1), 0.1);
    expect(s.lifted).toBe(0);
    expect(onLog(s)).toBeNull();
  });
});

describe('three and four players', () => {
  it('has the middle one halve a scratch while they keep up', () => {
    const s = field(3, { things: [tree(160, 280)] });
    expect(steady(s)).toBe(true);
    expect(run(all(s, UP), 1).scratches).toBe(0.5);
    const away = { ...s, middle: { x: 60, y: 330 } };
    expect(steady(away)).toBe(false);
    expect(run(all(away, UP), 1).scratches).toBe(1);
  });

  it('carries with a corner each', () => {
    const s = run(all(field(4), UP), 1);
    expect(s.front.y).toBeCloseTo(300 - CC.speed, 0);
    expect(s.tip).toBe(0);
    expect([2, 3, 4].map(canoeJobs)).toEqual([
      ['FRONT', 'BACK'],
      ['FRONT', 'BACK', 'MIDDLE'],
      ['FRONT', 'BACK', 'FRONT RIGHT', 'BACK RIGHT'],
    ]);
  });

  it('tips when its two sides are pulled apart, and is set down a moment', () => {
    let s = field(4);
    for (const [place, way] of [
      [0, LEFT],
      [1, LEFT],
      [2, RIGHT],
      [3, RIGHT],
    ] as const)
      s = hold(s, place, way);
    s = run(s, 0.3);
    expect(s.tip).toBeGreaterThan(0.2);
    expect(run(all(s, UP), CC.tip.settleSec).tip).toBe(0);
    s = run(s, 1);
    expect(s.tippedAt).not.toBeNull();
    expect(s.scratches).toBe(1);
    const at = s.front;
    s = run(all(s, UP), CC.tip.downSec - 0.7);
    expect(s.front.y).toBeCloseTo(at.y, 1);
    // Pushing its sides together does nothing.
    let t = field(4);
    t = hold(hold(hold(hold(t, 0, RIGHT), 1, RIGHT), 2, LEFT), 3, LEFT);
    expect(run(t, 2).tip).toBe(0);
  });
});

describe('the end', () => {
  it('is won in the lake', () => {
    const s = field();
    const near = { ...s, front: { x: 160, y: 10 }, back: { x: 160, y: 10 + CC.long } };
    const won = run(all(near, UP), 0.7);
    expect(passed(won)).toBe(true);
    expect(won.over).toBe(false);
    expect(run(won, CC.doneSec).over).toBe(true);
  });
  it('is lost when the time is up', () => {
    const s = run({ ...field(), left: 0.05 }, 0.1);
    expect(s.end).toMatchObject({ won: false, cracked: false });
  });
  it('has the spec’s times', () => {
    expect(([1, 2, 3, 4, 5] as Tier[]).map((t) => canoeSec(t))).toEqual([50, 55, 60, 65, 70]);
    expect(canoeSec(2, { 'prep.extraSec': CC.foodSec })).toBe(55 + CC.foodSec);
  });
});

describe('the bots', () => {
  const games = ([1, 2, 3, 4, 5] as Tier[]).flatMap((tier) =>
    [2, 3, 4].flatMap((n) => Array.from({ length: 10 }, (_, i) => [tier, n, i * 131 + 7] as const)),
  );
  it('get it to the lake, with time to spare', () => {
    let lost = 0;
    const some = samples(games, 15);
    for (const [tier, n, seed] of some) {
      const s = playOut(newCanoe(tier, n, seed), CANOE_RULES, Array(n).fill(canoeBot), { seed });
      if (!s.end!.won) lost++;
      else expect(s.left / s.total).toBeGreaterThan(0.35);
    }
    expect(lost).toBeLessThanOrEqual(some.length / 20);
  }, 60_000);

  it('can’t do it alone at Tier V: it takes both ends', () => {
    let won = 0;
    for (const seed of [3, 5, 7])
      if (passed(playOut(newCanoe(5, 2, seed), CANOE_RULES, [canoeBot, null], { most: 80, seed })))
        won++;
    expect(won).toBe(0);
  }, 30_000);
});
