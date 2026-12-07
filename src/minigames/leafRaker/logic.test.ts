import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { TIERS, type Tier } from '../types';
import { applyMove, eightWay, leafRakerBot, playFor } from './bot';
import {
  aimAngle,
  aimAt,
  CONTACT,
  counts,
  edgeFor,
  gustEveryFor,
  headOf,
  leavesEach,
  made,
  needs,
  newLeafRaker,
  onTarp,
  onTarpCount,
  partyCount,
  pointerFor,
  raker,
  result,
  secFor,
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

const leaf = (id: number, x: number, y: number, owner: string | null = null): Leaf => ({
  id,
  x,
  y,
  vx: 0,
  vy: 0,
  kind: 'maple',
  shade: 7,
  flip: false,
  owner,
});

/** Points the rake toward a spot on the lawn: the pointer that way from the screen's middle. */
const aimToward = (s: LeafRakerState, x: number, y: number) =>
  aimAt(s, LR.middle.x + x - s.x, LR.middle.y + y - s.y);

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
    pointer: pointerFor(at.angle, 60),
    ...more,
  };
}

/** Puts the first `n` of a hiker's leaves in the tarp's middle. */
function onTarpNow(s: LeafRakerState, owner: string | null, n: number): LeafRakerState {
  let left = n;
  return {
    ...s,
    leaves: s.leaves.map((l, k) =>
      l.owner === owner && left-- > 0 ? { ...l, x: TARP_MIDDLE.x + (k % 5), y: TARP_MIDDLE.y } : l,
    ),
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

describe('Leaf Raker (52, section 4.2; 53, section 15)', () => {
  it('the tier table: each hiker’s leaves, gusts from III and the tarp’s edge from IV', () => {
    expect(TIERS.map((t) => LR.tiers[t].goal)).toEqual([6, 7, 8, 9, 10]);
    expect(TIERS.map((t) => LR.tiers[t].gustEvery)).toEqual([0, 0, 6, 5, 4]);
    expect(TIERS.map((t) => LR.tiers[t].edge)).toEqual([false, false, false, true, true]);
    expect(LR.reach).toBe(26);
    expect(LR.walk).toBe(70);
    for (const tier of TIERS) {
      const T = LR.tiers[tier];
      const s = newLeafRaker({ tier }, THREE, 5);
      expect(s.goal).toBe(T.goal);
      expect(s.sec).toBe(secFor(3));
      expect(s.timeLeft).toBe(secFor(3));
      expect(s.edge).toBe(T.edge);
      // None on the tarp to start with.
      expect(s.leaves.every((l) => !onTarp(l.x, l.y))).toBe(true);
      // Gusts every so many seconds through the clock, from Tier III.
      expect(s.lawn.gusts.map((g) => g.at)).toEqual(
        T.gustEvery
          ? Array.from(
              { length: Math.ceil(s.sec / T.gustEvery) - 1 },
              (_, k) => (k + 1) * T.gustEvery,
            )
          : [],
      );
    }
  });

  it('the time: 30 seconds, plus 10 a hiker', () => {
    expect(LR.time).toEqual({ base: 30, perHiker: 10 });
    expect([1, 2, 3, 4].map(secFor)).toEqual([40, 50, 60, 70]);
    for (const order of [['finn'], ['finn', 'mom'], THREE, [...THREE, 'gdog']]) {
      const s = newLeafRaker({ tier: 2 }, order, 3);
      expect(s.sec).toBe(30 + 10 * order.length);
      expect(s.timeLeft).toBe(s.sec);
    }
  });

  it('leaves colored by hiker: each hiker’s goal and a few extra, plus the tier’s plain ones', () => {
    for (const tier of TIERS) {
      const T = LR.tiers[tier];
      const s = newLeafRaker({ tier }, THREE, 6);
      for (const id of THREE)
        expect(
          s.leaves.filter((l) => l.owner === id),
          `${id}, Tier ${tier}`,
        ).toHaveLength(leavesEach(T.goal));
      expect(s.leaves.filter((l) => l.owner === null)).toHaveLength(T.plain);
      expect(leavesEach(T.goal)).toBeGreaterThan(T.goal);
      expect(s.leaves).toHaveLength(3 * leavesEach(T.goal) + T.plain);
      // Only the party's colors.
      expect(s.leaves.every((l) => l.owner === null || THREE.includes(l.owner))).toBe(true);
      // Mixed: the colors aren't in runs.
      expect(s.leaves.slice(0, leavesEach(T.goal)).every((l) => l.owner === 'finn')).toBe(false);
      expect(counts(s)).toEqual({ finn: 0, mom: 0, ellie: 0 });
    }
  });

  it('one rake for the party: the raker is the first in line', () => {
    expect(raker(newLeafRaker({ tier: 1 }, THREE, 1))).toBe('finn');
    expect(raker(newLeafRaker({ tier: 1 }, ['ellie', 'finn'], 1))).toBe('ellie');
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

  it('the rake points the way the pointer is from the screen’s middle, turning quickly but not at once', () => {
    let s = lawnWith([], { x: 100, y: 100, angle: 0 });
    // The pointer below the middle: the rake turns down.
    s = aimAt(s, LR.middle.x, LR.middle.y + 80);
    s = tick(s, DT);
    // Partway round after one frame...
    expect(s.angle).toBeGreaterThan(0);
    expect(s.angle).toBeLessThan(Math.PI / 2 - 0.01);
    s = run(s, 0.5);
    // ...then straight down, 26 from the hiker.
    const h = headOf(s);
    expect(h.cx).toBeCloseTo(100, 5);
    expect(h.cy).toBeCloseTo(126, 5);
    // Walking with the mouse still keeps the angle.
    s = run(walk(s, 1, 0), 0.5);
    expect(s.x).toBeGreaterThan(130);
    expect(s.angle).toBeCloseTo(Math.PI / 2, 5);
    s = run(walk(s, -1, -1), 0.5);
    expect(s.angle).toBeCloseTo(Math.PI / 2, 5);
    // Right by the middle, the rake stays where it is.
    const still = run(aimAt(walk(s, 0, 0), LR.middle.x + 1, LR.middle.y), 0.3);
    expect(still.angle).toBeCloseTo(s.angle, 5);
  });

  it('the angle comes from the middle, not the hiker: the same pointer, the same way anywhere', () => {
    expect(aimAngle({ x: LR.middle.x + 30, y: LR.middle.y })).toBe(0);
    expect(aimAngle({ x: LR.middle.x, y: LR.middle.y - 30 })).toBeCloseTo(-Math.PI / 2, 9);
    expect(aimAngle(pointerFor(2, 50))).toBeCloseTo(2, 9);
    expect(aimAngle({ x: LR.middle.x + 2, y: LR.middle.y - 2 })).toBeNull();
    const p = pointerFor(2.5, 70);
    for (const at of [
      { x: 40, y: 60 },
      { x: 280, y: 170 },
      { x: LR.middle.x, y: LR.middle.y },
      { x: p.x, y: p.y },
    ]) {
      const s = run(aimAt(lawnWith([], { ...at, angle: 0 }), p.x, p.y), 0.6);
      expect(s.angle, `${at.x},${at.y}`).toBeCloseTo(2.5, 5);
    }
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
    s = aimToward(s, 100, 200);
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

  it('a leaf counts for its hiker while its middle is on the tarp; plain ones count for no one', () => {
    const T = LR.tarp;
    expect(onTarp(T.x, T.y)).toBe(true);
    expect(onTarp(T.x - 0.1, T.y)).toBe(false);
    expect(tarpDepth(TARP_MIDDLE.x, TARP_MIDDLE.y)).toBe(T.h / 2);
    let s = newLeafRaker({ tier: 1, goal: 2 }, THREE, 2);
    s = onTarpNow(onTarpNow(s, 'finn', 2), null, 3);
    expect(counts(s)).toEqual({ finn: 2, mom: 0, ellie: 0 });
    expect(onTarpCount(s, null)).toBe(3);
    expect(needs(s, 'finn')).toBe(false);
    expect(needs(s, 'mom')).toBe(true);
    expect(partyCount(s)).toBe(2);
    // More than the goal still counts for the hiker, but not past their goal for the party.
    expect(partyCount(onTarpNow(s, 'finn', 4))).toBe(2);
    s = tick(s, DT);
    expect(s.stage).toBe('play');
  });

  it('the game ends once everyone has enough on the tarp', () => {
    let s = newLeafRaker({ tier: 1, goal: 3 }, THREE, 2);
    s = tick(onTarpNow(onTarpNow(s, 'finn', 3), 'mom', 3), DT);
    expect(s.stage).toBe('play');
    s = tick(onTarpNow(s, 'ellie', 2), DT);
    expect(s.stage).toBe('play');
    s = tick(onTarpNow(s, 'ellie', 3), DT);
    expect(s.stage).toBe('done');
    expect(s.outcome).toBe('made');
    expect(s.final).toEqual({ finn: 3, mom: 3, ellie: 3 });
    s = until(s, (x) => x.over);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(THREE);
  });

  it('each hiker passes or fails on their own count when time runs out', () => {
    let s = newLeafRaker({ tier: 1, goal: 2, sec: 1 }, THREE, 4);
    // Finn: both. Mom: one. Ellie: both, plus plain ones (no help to Mom).
    s = onTarpNow(onTarpNow(onTarpNow(onTarpNow(s, 'finn', 2), 'mom', 1), 'ellie', 2), null, 4);
    s = until(s, (x) => x.stage === 'done');
    expect(s.outcome).toBe('short');
    expect(s.timeLeft).toBe(0);
    expect(s.final).toEqual({ finn: 2, mom: 1, ellie: 2 });
    s = until(s, (x) => x.over);
    expect(made(s, 'finn')).toBe(true);
    expect(made(s, 'mom')).toBe(false);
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
      leaf(0, 60, 80, 'finn'),
      leaf(1, TARP_MIDDLE.x, TARP_MIDDLE.y, 'finn'),
      leaf(2, LR.tarp.x + 3, TARP_MIDDLE.y, 'mom'),
      leaf(3, h.cx + CONTACT, h.cy, 'ellie'),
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
    const lawn = [
      leaf(0, TARP_MIDDLE.x, TARP_MIDDLE.y, 'finn'),
      leaf(1, LR.tarp.x + 3, TARP_MIDDLE.y, 'finn'),
    ];
    let s = lawnWith(lawn, { x: 100, y: 140, angle: Math.PI }, 4);
    // A gust the way that blows the edge leaf off.
    s = { ...s, lawn: { ...s.lawn, gusts: [{ at: 0.1, angle: Math.PI }] } };
    s = run(s, 1.5);
    expect(s.leaves[0]).toEqual(lawn[0]);
    expect(onTarp(s.leaves[1]!.x, s.leaves[1]!.y)).toBe(false);
  });

  it('the testing tab: leaves each, time, gusts and the tarp’s edge by hand', () => {
    const s = newLeafRaker({ tier: 1, goal: 8, sec: 30, gusts: 'on', edge: 'on' }, THREE, 1);
    expect(s.goal).toBe(8);
    expect(s.leaves.filter((l) => l.owner === 'mom')).toHaveLength(leavesEach(8));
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
    // Nearly everyone makes it (a person falls short now and then too).
    expect(passed).toBeGreaterThanOrEqual(22);
    for (const tier of [3, 5] as const) {
      const s = play(newLeafRaker({ tier }, THREE, 2), 2);
      expect(s.over, `Tier ${tier}`).toBe(true);
      expect(Object.keys(s.final ?? {})).toEqual(THREE);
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
    // The leaf against the rake's head, in the middle of the tarp; then the rake turns back.
    const x = TARP_MIDDLE.x - LR.reach - CONTACT;
    for (const to of [
      { x: 100, y: 150 },
      { x: 60, y: 60 },
      { x: 250, y: 180 },
    ]) {
      const s0 = lawnWith([leaf(0, TARP_MIDDLE.x, TARP_MIDDLE.y, 'finn')], {
        x,
        y: TARP_MIDDLE.y,
        angle: 0,
      });
      expect(onTarp(s0.leaves[0]!.x, s0.leaves[0]!.y)).toBe(true);
      const s = run(aimToward(s0, to.x, to.y), 0.6);
      const l = s.leaves[0]!;
      expect(onTarp(l.x, l.y), `${to.x},${to.y}`).toBe(true);
    }
    // Off the tarp, a leaf against the head still moves with it as the rake turns.
    const off = lawnWith([leaf(0, 150 + LR.reach + CONTACT, 130)], { x: 150, y: 130, angle: 0 });
    const turned = run(aimToward(off, 150, 300), 0.6).leaves[0]!;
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
