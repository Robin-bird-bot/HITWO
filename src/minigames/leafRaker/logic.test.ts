import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { current, playing } from '../quick/turns';
import { TIERS, type Tier } from '../types';
import { applyMove, eightWay, leafRakerBot, playFor } from './bot';
import {
  aimAt,
  CONTACT,
  edgeFor,
  gustEveryFor,
  headOf,
  leavesFor,
  newLeafRaker,
  onTarp,
  onTarpCount,
  result,
  tarpDepth,
  TARP_MIDDLE,
  tick,
  walk,
  type Leaf,
  type LeafRakerState,
} from './logic';

const LR = BALANCE.minigames.leafRaker;
const THREE = ['finn', 'mom', 'ellie'];
const DT = 1 / 60;

/** Ticks until `done`, the game's over, or a limit. */
function until(s0: LeafRakerState, done: (s: LeafRakerState) => boolean, sec = 60) {
  let s = s0;
  for (let k = 0; k < sec / DT && !done(s) && !s.over; k++) s = tick(s, DT);
  return s;
}

/** Ticks for `sec` seconds. */
function run(s0: LeafRakerState, sec: number) {
  let s = s0;
  for (let k = 0; k < Math.round(sec / DT); k++) s = tick(s, DT);
  return s;
}

const leaf = (id: number, x: number, y: number): Leaf => ({
  id,
  x,
  y,
  vx: 0,
  vy: 0,
  kind: 'maple',
  shade: 7,
  flip: false,
});

/** A lawn with only these leaves, the hiker at (x, y) and the rake pointing `angle`. */
function lawnWith(
  leaves: Leaf[],
  at: { x: number; y: number; angle: number },
  tier: Tier = 1,
  more: Partial<LeafRakerState> = {},
): LeafRakerState {
  const s = newLeafRaker({ tier }, THREE, 1);
  return {
    ...s,
    leaves,
    x: at.x,
    y: at.y,
    angle: at.angle,
    // Far off, so walking a little doesn't turn the rake.
    pointer: {
      x: at.x + Math.cos(at.angle) * 5000,
      y: at.y + Math.sin(at.angle) * 5000,
    },
    ...more,
  };
}

function play(s0: LeafRakerState, seed: number): LeafRakerState {
  let s = s0;
  const mem: Record<string, unknown> = {};
  const rng = seedRng(seed);
  for (let k = 0; k < 400 / DT && !s.over; k++) {
    s = tick(s, DT);
    const m = leafRakerBot(s, mem, rng);
    if (m) s = applyMove(s, m);
  }
  return s;
}

describe('Leaf Raker (52, section 4.2)', () => {
  it('the tier table: leaves to get, the clock, gusts from III and the tarp’s edge from IV', () => {
    expect(TIERS.map((t) => LR.tiers[t].goal)).toEqual([20, 22, 25, 30, 35]);
    expect(TIERS.map((t) => LR.tiers[t].sec)).toEqual([45, 45, 45, 45, 40]);
    expect(TIERS.map((t) => LR.tiers[t].gustEvery)).toEqual([0, 0, 6, 5, 4]);
    expect(TIERS.map((t) => LR.tiers[t].edge)).toEqual([false, false, false, true, true]);
    expect(LR.reach).toBe(26);
    expect(LR.walk).toBe(70);
    for (const tier of TIERS) {
      const T = LR.tiers[tier];
      const s = newLeafRaker({ tier }, THREE, 5);
      expect(s.goal).toBe(T.goal);
      expect(s.sec).toBe(T.sec);
      expect(s.timeLeft).toBe(T.sec);
      expect(s.edge).toBe(T.edge);
      // More leaves than the goal, none on the tarp to start with.
      expect(s.leaves).toHaveLength(leavesFor(T.goal));
      expect(s.leaves.length).toBeGreaterThan(T.goal);
      expect(onTarpCount(s)).toBe(0);
      // Gusts every so many seconds through the clock, from Tier III.
      expect(s.lawn.gusts.map((g) => g.at)).toEqual(
        T.gustEvery
          ? Array.from(
              { length: Math.ceil(T.sec / T.gustEvery) - 1 },
              (_, k) => (k + 1) * T.gustEvery,
            )
          : [],
      );
    }
  });

  it('is seeded: the same seed, the same lawn', () => {
    expect(newLeafRaker({ tier: 3 }, THREE, 7).lawn).toEqual(
      newLeafRaker({ tier: 3 }, THREE, 7).lawn,
    );
    expect(newLeafRaker({ tier: 3 }, THREE, 7).lawn).not.toEqual(
      newLeafRaker({ tier: 3 }, THREE, 8).lawn,
    );
  });

  it('walks at 70 units a second (no faster on a diagonal), inside the lawn', () => {
    let s = lawnWith([], { x: 100, y: 100, angle: 0 });
    s = run(walk(s, 1, 0), 1);
    expect(s.x).toBeCloseTo(170, 0);
    expect(s.y).toBe(100);
    s = run(walk({ ...s, x: 100, y: 100 }, 1, 1), 0.5);
    expect(Math.hypot(s.x - 100, s.y - 100)).toBeCloseTo(35, 0);
    s = run(walk(s, -1, -1), 5);
    expect(s.x).toBe(LR.hikerBox.left);
    expect(s.y).toBe(LR.hikerBox.top);
    // Let go of the keys: they stop.
    s = walk(s, 0, 0);
    expect(run(s, 0.5).x).toBe(s.x);
  });

  it('the rake reaches a fixed 26 toward the pointer, turning quickly but not at once', () => {
    let s = lawnWith([], { x: 100, y: 100, angle: 0 });
    s = aimAt(s, 100, 200);
    s = tick(s, DT);
    // Partway round after one frame...
    expect(s.angle).toBeGreaterThan(0);
    expect(s.angle).toBeLessThan(Math.PI / 2 - 0.01);
    s = run(s, 0.5);
    // ...then straight at it, 26 away.
    const h = headOf(s);
    expect(h.cx).toBeCloseTo(100, 5);
    expect(h.cy).toBeCloseTo(126, 5);
    // The pointer stays put as the hiker walks: the rake keeps pointing at it.
    s = run(walk(s, 1, 0), 0.5);
    expect(s.angle).toBeCloseTo(Math.atan2(200 - s.y, 100 - s.x), 1);
    // Right on the hiker, the rake stays where it is.
    const still = run(aimAt(walk(s, 0, 0), s.x + 1, s.y), 0.3);
    expect(still.angle).toBeCloseTo(s.angle, 5);
  });

  it('leaves the head touches move with it: pushed as the hiker walks', () => {
    // The rake pointing right, a leaf just in front of its head.
    let s = lawnWith([leaf(0, 100 + LR.reach + CONTACT + 1, 100)], { x: 100, y: 100, angle: 0 });
    s = run(walk(s, 1, 0), 0.5);
    const l = s.leaves[0]!;
    // Pushed along in front of the head.
    expect(l.x).toBeCloseTo(headOf(s).cx + CONTACT, 0);
    expect(l.y).toBeCloseTo(100, 0);
    expect(s.touching).toBe(1);
    // Walking sideways, it's carried along the head too.
    s = run(walk(s, 0, 1), 0.3);
    expect(s.leaves[0]!.y).toBeGreaterThan(115);
    expect(Math.abs(s.leaves[0]!.y - headOf(s).cy)).toBeLessThan(LR.head.half);
    // Walking away, it stays where it is.
    const left = s.leaves[0]!;
    s = run(walk(s, -1, 0), 0.5);
    expect(s.leaves[0]!.x).toBeCloseTo(left.x, 5);
    expect(s.leaves[0]!.y).toBeCloseTo(left.y, 5);
    expect(s.touching).toBe(0);
  });

  it('…and as the rake turns', () => {
    // A leaf just below the head; the rake turns down through it.
    const h = headOf({ x: 100, y: 100, angle: 0 });
    let s = lawnWith([leaf(0, h.cx, h.cy + CONTACT + 1)], { x: 100, y: 100, angle: 0 });
    s = aimAt(s, 100, 200);
    s = run(s, 0.1);
    const l = s.leaves[0]!;
    expect(l.y).toBeGreaterThan(h.cy + CONTACT + 2);
    // It went round with the head (toward the hiker's side), not through it.
    expect(l.x).toBeLessThan(h.cx);
  });

  it('a leaf off the end of the head slides off', () => {
    // A leaf past the head's end, the hiker walking toward it: the end pushes it aside.
    const h = headOf({ x: 100, y: 100, angle: 0 });
    let s = lawnWith([leaf(0, h.cx + CONTACT + 1, h.cy + LR.head.half + 3)], {
      x: 100,
      y: 100,
      angle: 0,
    });
    s = run(walk(s, 1, 0), 0.6);
    expect(s.leaves[0]!.x).toBeLessThan(headOf(s).cx);
  });

  it('a leaf counts while its middle is on the tarp; enough on it passes the turn', () => {
    const T = LR.tarp;
    expect(onTarp(T.x, T.y)).toBe(true);
    expect(onTarp(T.x - 0.1, T.y)).toBe(false);
    expect(tarpDepth(TARP_MIDDLE.x, TARP_MIDDLE.y)).toBe(T.h / 2);
    const s = newLeafRaker({ tier: 1, goal: 3 }, THREE, 2);
    const onIt = s.leaves.map((l, k) =>
      k < 2 ? { ...l, x: TARP_MIDDLE.x + k, y: TARP_MIDDLE.y } : l,
    );
    // Two on it: not yet.
    let next = tick({ ...s, leaves: onIt }, DT);
    expect(onTarpCount(next)).toBe(2);
    expect(next.stage).toBe('play');
    // A third: passed at once.
    next = tick(
      {
        ...next,
        leaves: next.leaves.map((l, k) => (k === 2 ? { ...l, x: T.x + 5, y: T.y + 5 } : l)),
      },
      DT,
    );
    expect(next.stage).toBe('done');
    expect(next.outcome).toBe('made');
    expect(next.outcomes.finn).toBe('made');
  });

  it('one hiker at a time, each on the same fresh lawn; time running out fails', () => {
    let s = newLeafRaker({ tier: 1, sec: 2 }, THREE, 3);
    expect(current(s.turns)).toBe('finn');
    const lawn = s.leaves;
    s = run(walk(s, 1, 1), 1);
    expect(s.leaves).not.toEqual(lawn);
    s = until(s, (x) => x.stage === 'done');
    expect(s.outcome).toBe('short');
    expect(s.timeLeft).toBe(0);
    // Mom's turn: the lawn as it was, the hiker back at the start.
    s = until(s, (x) => current(x.turns) === 'mom' && playing(x.turns));
    expect(s.leaves).toEqual(lawn);
    expect([s.x, s.y]).toEqual([LR.start.x, LR.start.y]);
    expect(s.timeLeft).toBeGreaterThan(1.95);
    expect(s.walkX).toBe(0);
  });

  it('pass and fail per hiker', () => {
    let s = newLeafRaker({ tier: 1, goal: 1, sec: 1 }, THREE, 4);
    const onTarpNow = (x: LeafRakerState): LeafRakerState => ({
      ...x,
      leaves: x.leaves.map((l, k) => (k === 0 ? { ...l, x: TARP_MIDDLE.x, y: TARP_MIDDLE.y } : l)),
    });
    // Finn: one on the tarp. Mom: none. Ellie: one.
    s = until(tick(onTarpNow(s), DT), (x) => current(x.turns) === 'mom' && playing(x.turns));
    s = until(s, (x) => current(x.turns) === 'ellie' && playing(x.turns));
    s = until(tick(onTarpNow(s), DT), (x) => x.over);
    expect(s.over).toBe(true);
    const r = result(s);
    expect(r.safe).toEqual(['finn', 'ellie']);
    expect(r.hit.map((h) => h.hikerId)).toEqual(['mom']);
    expect(r.wording).toBe('passed-failed');
  });

  it('gusts from Tier III blow loose leaves a short way; not those on the tarp, nor on the rake', () => {
    expect(gustEveryFor(1)).toBe(0);
    expect(gustEveryFor(3)).toBe(6);
    expect(gustEveryFor(1, 'on')).toBe(LR.tiers[3].gustEvery);
    expect(gustEveryFor(5, 'off')).toBe(0);
    const h = headOf({ x: 100, y: 140, angle: 0 });
    const lawn = [
      leaf(0, 60, 80),
      leaf(1, TARP_MIDDLE.x, TARP_MIDDLE.y),
      leaf(2, LR.tarp.x + 3, TARP_MIDDLE.y),
      leaf(3, h.cx + CONTACT, h.cy),
    ];
    let s = lawnWith(lawn, { x: 100, y: 140, angle: 0 }, 3);
    const g = s.lawn.gusts[0]!;
    s = run({ ...s, stageTime: g.at - 0.05 }, 0.1);
    expect(s.lastGust).toEqual(g);
    s = run(s, 1.5);
    const moved = (k: number) =>
      Math.hypot(s.leaves[k]!.x - lawn[k]!.x, s.leaves[k]!.y - lawn[k]!.y);
    expect(moved(0)).toBeGreaterThan(LR.gust.dist[0] - 2);
    expect(moved(0)).toBeLessThan(LR.gust.dist[1] + 1);
    // On the tarp (even at its edge, below Tier IV), and against the rake: not moved.
    expect(moved(1)).toBe(0);
    expect(moved(2)).toBe(0);
    expect(moved(3)).toBe(0);
  });

  it('from Tier IV, leaves near the tarp’s edge can blow off; deeper ones stay', () => {
    expect(edgeFor(3)).toBe(false);
    expect(edgeFor(4)).toBe(true);
    expect(edgeFor(1, 'on')).toBe(true);
    expect(edgeFor(5, 'off')).toBe(false);
    const lawn = [leaf(0, TARP_MIDDLE.x, TARP_MIDDLE.y), leaf(1, LR.tarp.x + 3, TARP_MIDDLE.y)];
    let s = lawnWith(lawn, { x: 100, y: 140, angle: Math.PI }, 4);
    // A gust the way that blows the edge leaf off.
    s = { ...s, lawn: { ...s.lawn, gusts: [{ at: 0.1, angle: Math.PI }] } };
    s = run(s, 1.5);
    expect(s.leaves[0]).toEqual(lawn[0]);
    expect(onTarp(s.leaves[1]!.x, s.leaves[1]!.y)).toBe(false);
  });

  it('the testing tab: leaves to get, time, gusts and the tarp’s edge by hand', () => {
    const s = newLeafRaker({ tier: 1, goal: 8, sec: 30, gusts: 'on', edge: 'on' }, THREE, 1);
    expect(s.goal).toBe(8);
    expect(s.leaves).toHaveLength(leavesFor(8));
    expect(s.sec).toBe(30);
    expect(s.lawn.gusts.length).toBeGreaterThan(0);
    expect(s.edge).toBe(true);
    expect(newLeafRaker({ tier: 5, gusts: 'off' }, THREE, 1).lawn.gusts).toEqual([]);
  });

  it('the bot walks the eight ways WASD gives', () => {
    expect(eightWay(1, 0)).toEqual([1, 0]);
    expect(eightWay(1, 0.9)).toEqual([1, 1]);
    expect(eightWay(-0.1, -1)).toEqual([0, -1]);
    expect(eightWay(0, 0)).toEqual([0, 0]);
  });

  it('a bot can pass Tier I, and plays every tier', () => {
    let passed = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const s = play(newLeafRaker({ tier: 1 }, THREE, seed), seed);
      expect(s.over).toBe(true);
      passed += result(s).safe.length;
    }
    // Nearly every turn makes it (a person falls short now and then too).
    expect(passed).toBeGreaterThanOrEqual(22);
    for (const tier of [3, 5] as const) {
      const s = play(newLeafRaker({ tier }, THREE, 2), 2);
      expect(s.over, `Tier ${tier}`).toBe(true);
      expect(Object.keys(s.outcomes)).toEqual(THREE);
    }
  });

  it('the still: the bot a few seconds in, raking', () => {
    const s = playFor(newLeafRaker({ tier: 1 }, THREE, 1), LR.stillSec, 1);
    expect(s.time).toBeGreaterThanOrEqual(LR.stillSec);
    expect(s.pointer).not.toBeNull();
    expect([s.x, s.y]).not.toEqual([LR.start.x, LR.start.y]);
  });
});

describe('Leaf Raker, after review', () => {
  it('turning the rake back to the lawn leaves a raked leaf on the tarp', () => {
    // The leaf against the rake's head, in the middle of the tarp; then the pointer goes back.
    const x = TARP_MIDDLE.x - LR.reach - CONTACT;
    for (const to of [
      { x: 100, y: 150 },
      { x: 60, y: 60 },
      { x: 250, y: 180 },
    ]) {
      const s0 = lawnWith([leaf(0, TARP_MIDDLE.x, TARP_MIDDLE.y)], {
        x,
        y: TARP_MIDDLE.y,
        angle: 0,
      });
      expect(onTarp(s0.leaves[0]!.x, s0.leaves[0]!.y)).toBe(true);
      const s = run(aimAt(s0, to.x, to.y), 0.6);
      const l = s.leaves[0]!;
      expect(onTarp(l.x, l.y), `${to.x},${to.y}`).toBe(true);
    }
    // Off the tarp, a leaf against the head still moves with it as the rake turns.
    const off = lawnWith([leaf(0, 150 + LR.reach + CONTACT, 130)], { x: 150, y: 130, angle: 0 });
    const turned = run(aimAt(off, 150, 300), 0.6).leaves[0]!;
    expect(Math.hypot(turned.x - off.leaves[0]!.x, turned.y - off.leaves[0]!.y)).toBeGreaterThan(5);
  });

  it('the tarp reaches past the lawn’s top and right edges: its corner has no strip off it', () => {
    expect(LR.tarp.x + LR.tarp.w).toBeGreaterThanOrEqual(LR.lawn.right);
    expect(LR.tarp.y).toBeLessThanOrEqual(LR.lawn.top);
    // Every spot a leaf can reach in the corner counts.
    for (let x = LR.lawn.right - 20; x <= LR.lawn.right; x++)
      for (let y = LR.lawn.top; y <= LR.lawn.top + 20; y++) expect(onTarp(x, y)).toBe(true);
  });
});
