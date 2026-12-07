import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { current, playing } from '../quick/turns';
import { TIERS } from '../types';
import { pileJumpBot } from './bot';
import {
  birdClock,
  birdX,
  gustAt,
  hitAt,
  newPileJump,
  obstacleSpan,
  result,
  steer,
  tick,
  type PileJumpState,
} from './logic';

const PJ = BALANCE.minigames.pileJump;
const THREE = ['finn', 'mom', 'ellie'];
const DT = 1 / 60;

/** Ticks until the stage (or the hiker) changes, or a limit. */
function until(s0: PileJumpState, done: (s: PileJumpState) => boolean, sec = 60): PileJumpState {
  let s = s0;
  for (let k = 0; k < sec / DT && !done(s) && !s.over; k++) s = tick(s, DT);
  return s;
}

/** A course with nothing in the way. */
const clear = (s: PileJumpState): PileJumpState => ({
  ...s,
  course: { ...s.course, obstacles: [], birds: [], gusts: [] },
});

function play(s0: PileJumpState, seed: number): PileJumpState {
  let s = s0;
  const mem: Record<string, unknown> = {};
  const rng = seedRng(seed);
  for (let k = 0; k < 400 / DT && !s.over; k++) {
    s = tick(s, DT);
    const m = pileJumpBot(s, mem, rng);
    if (m !== null) s = steer(s, m);
  }
  return s;
}

describe('Pile Jump (52, section 4.3)', () => {
  it('the tier table: the drop, things in the way, the target, gusts and flocks', () => {
    expect(TIERS.map((t) => PJ.tiers[t].screens)).toEqual([3, 4, 4, 5, 6]);
    expect(TIERS.map((t) => PJ.tiers[t].target)).toEqual([64, 56, 48, 40, 34]);
    expect(PJ.hearts).toBe(2);
    for (const tier of TIERS) {
      const T = PJ.tiers[tier];
      const s = newPileJump({ tier }, THREE, 5);
      expect(s.course.depth).toBe(T.screens * PJ.screen);
      expect(s.course.target).toBe(T.target);
      expect(s.hearts).toBe(PJ.hearts);
      expect(s.course.gusts.length > 0).toBe(tier >= 3);
      // Single birds to Tier III, flocks from IV.
      const flocks = new Map<number, number>();
      for (const b of s.course.birds) flocks.set(b.flock, (flocks.get(b.flock) ?? 0) + 1);
      for (const n of flocks.values()) expect(n).toBe(tier >= 4 ? 3 : 1);
      // The target is inside the shaft.
      expect(s.course.targetX - T.target / 2).toBeGreaterThanOrEqual(PJ.shaft.left);
      expect(s.course.targetX + T.target / 2).toBeLessThanOrEqual(PJ.shaft.right);
    }
    // More in the way, tier by tier ("few, more, more, many, many").
    const per = (tier: 1 | 2 | 3 | 4 | 5) => {
      const s = newPileJump({ tier }, THREE, 2);
      return s.course.obstacles.length / (s.course.depth / PJ.screen);
    };
    expect(per(1)).toBeLessThan(per(2));
    expect(per(3)).toBeLessThan(per(5));
  });

  it('always a way down: branches straight after one from the other side leave room', () => {
    const width = PJ.shaft.right - PJ.shaft.left;
    for (const tier of TIERS) {
      for (let seed = 1; seed <= 20; seed++) {
        const { obstacles } = newPileJump({ tier }, THREE, seed).course;
        obstacles.forEach((o, k) => {
          const last = obstacles[k - 1];
          if (last && last.side !== o.side)
            expect(width - last.reach - o.reach).toBeGreaterThanOrEqual(PJ.obstacle.passage);
        });
      }
    }
  });

  it('is seeded: the same seed, the same course', () => {
    expect(newPileJump({ tier: 3 }, THREE, 7).course).toEqual(
      newPileJump({ tier: 3 }, THREE, 7).course,
    );
    expect(newPileJump({ tier: 3 }, THREE, 7).course).not.toEqual(
      newPileJump({ tier: 3 }, THREE, 8).course,
    );
  });

  it('one hiker at a time: on the ledge, the jump, then the fall down the shaft', () => {
    let s = newPileJump({ tier: 1 }, THREE, 1);
    expect(current(s.turns)).toBe('finn');
    expect(s.stage).toBe('ready');
    s = until(s, (x) => x.stage === 'fall');
    expect(s.vy).toBeLessThan(0);
    s = until(s, (x) => x.y > PJ.ledge.h + 40);
    expect(s.vy).toBeCloseTo(PJ.fallSpeed, 0);
  });

  it('steering pushes them sideways, with a little drift after letting go', () => {
    let s = clear(newPileJump({ tier: 1 }, THREE, 1));
    s = until(s, (x) => x.stage === 'fall' && x.y > PJ.ledge.h + 2);
    const x0 = s.x;
    s = steer(s, 1);
    s = until(s, (x) => x.stageTime > 1.5);
    expect(s.x).toBeGreaterThan(x0 + 20);
    s = steer(s, 0);
    const v = s.vx;
    s = tick(s, DT);
    // Still drifting, a little slower.
    expect(s.vx).toBeGreaterThan(0);
    expect(s.vx).toBeLessThan(v);
    // The walls hold them in.
    s = steer(s, 1);
    s = until(s, (x) => x.stageTime > 4);
    expect(s.x).toBeLessThanOrEqual(PJ.shaft.right - PJ.hiker.halfW);
  });

  it('a hit costs a heart and knocks them sideways; out of hearts fails at once', () => {
    let s = newPileJump({ tier: 1 }, THREE, 1);
    const o = { y: 150, side: 'left' as const, reach: 80 };
    s = { ...s, course: { ...s.course, obstacles: [o], birds: [], gusts: [] } };
    s = until(s, (x) => x.stage === 'fall' && x.y > PJ.ledge.h + 2);
    // Over the branch.
    s = { ...s, x: obstacleSpan(o).from + 30, vx: 0 };
    s = until(s, (x) => x.heartsLeft < PJ.hearts);
    expect(s.heartsLeft).toBe(PJ.hearts - 1);
    expect(s.vx).toBe(PJ.hit.knock);
    expect(s.lastHit?.by).toBe('branch');
    // One more, and that hiker is out.
    s = { ...s, safe: 0, x: obstacleSpan(o).from + 30, y: o.y };
    s = tick(s, DT);
    expect(s.stage).toBe('landed');
    expect(s.outcome).toBe('out');
  });

  it('birds fly across and wrap; they hit too', () => {
    const b = { y: 200, x0: 100, speed: 50, dir: 1 as const, flock: 0 };
    expect(birdX(b, 2)).toBe(200);
    const [lo, hi] = PJ.bird.span;
    expect(birdX(b, 1000)).toBeGreaterThanOrEqual(lo);
    expect(birdX(b, 1000)).toBeLessThan(hi);
    const s = newPileJump({ tier: 1 }, THREE, 1);
    const course = { ...s.course, obstacles: [], birds: [b] };
    expect(hitAt({ course, x: 200, y: 205 }, 2)?.by).toBe('bird');
    expect(hitAt({ course, x: 240, y: 205 }, 2)).toBeNull();
  });

  it('gusts from Tier III push them, on their own clock', () => {
    const s = newPileJump({ tier: 3 }, THREE, 3);
    const g = s.course.gusts[0]!;
    expect(gustAt(s.course, g.at + 0.1)).toBe(g.dir);
    // Over once it has blown its time (the next comes seconds later).
    expect(gustAt(s.course, g.at + PJ.gust.sec + 0.01)).toBe(0);
    expect(newPileJump({ tier: 1, gusts: 'on' }, THREE, 3).course.gusts.length).toBeGreaterThan(0);
    expect(newPileJump({ tier: 5, gusts: 'off' }, THREE, 3).course.gusts).toEqual([]);
  });

  it('pass and fail per hiker: the target passes; beside it, or out of hearts, fails with a Fall', () => {
    let s = clear(newPileJump({ tier: 1 }, THREE, 4));
    const c = s.course;
    const land = (x: number) => {
      s = until(s, (z) => z.stage === 'fall' && playing(z.turns));
      s = { ...s, x, y: c.depth - 1, vx: 0, vy: PJ.fallSpeed };
      s = tick(s, DT);
      expect(s.stage).toBe('landed');
      const out = s.outcome;
      s = until(s, (z) => z.stage === 'ready' || z.over);
      return out;
    };
    expect(land(c.targetX + c.target / 2 - 1)).toBe('made');
    expect(land(c.targetX + c.target / 2 + 3)).toBe('missed');
    expect(land(c.targetX)).toBe('made');
    expect(s.over).toBe(true);
    const r = result(s);
    expect(r.safe).toEqual(['finn', 'ellie']);
    expect(r.hit.map((h) => h.hikerId)).toEqual(['mom']);
    expect(r.fell).toEqual(['mom']);
  });

  it('the testing tab: target, drop and hearts by hand', () => {
    const s = newPileJump({ tier: 1, target: 30, screens: 2, hearts: 3 }, THREE, 1);
    expect(s.course.target).toBe(30);
    expect(s.course.depth).toBe(2 * PJ.screen);
    expect(s.heartsLeft).toBe(3);
  });

  it('a bot can pass Tier I, both looks', () => {
    for (const skin of ['pile', 'cliffDive'] as const) {
      let passed = 0;
      for (let seed = 1; seed <= 8; seed++) {
        const s = play(newPileJump({ tier: 1, skin }, THREE, seed), seed);
        expect(s.over).toBe(true);
        passed += result(s).safe.length;
      }
      // Nearly every jump lands (a person misses now and then too).
      expect(passed, skin).toBeGreaterThanOrEqual(22);
    }
  });
});

describe('Pile Jump, after review', () => {
  it('the birds’ clock never jumps: in from before the jump, on through the landing', () => {
    let s = newPileJump({ tier: 1 }, THREE, 2);
    s = until(s, (z) => playing(z.turns));
    let last = birdClock(s);
    expect(last).toBeLessThanOrEqual(0);
    let landings = 0;
    for (let k = 0; k < 60 / DT && !s.over && landings < 2; k++) {
      const was = s.stage;
      s = tick(s, DT);
      if (s.stage === 'ready') {
        last = birdClock(s);
        continue;
      }
      const now = birdClock(s);
      // A new turn starts the clock over (the camera's back at the top); otherwise it runs on.
      if (!(was === 'landed' && s.stage !== 'landed')) expect(now - last).toBeCloseTo(DT, 5);
      if (was === 'fall' && s.stage === 'landed') landings++;
      last = now;
    }
    expect(landings).toBe(2);
  });

  it('a little drift: let go at full speed and they coast about max ÷ drag', () => {
    let s = clear(newPileJump({ tier: 1 }, THREE, 3));
    s = until(s, (z) => z.stage === 'fall' && z.y > PJ.ledge.h + 2);
    s = steer(s, 1);
    for (let k = 0; k < 1 / DT; k++) s = tick(s, DT);
    expect(Math.abs(s.vx)).toBeGreaterThan(PJ.steer.max * 0.9);
    s = steer(s, 0);
    const from = s.x;
    for (let k = 0; k < 2 / DT && s.stage === 'fall'; k++) s = tick(s, DT);
    const coast = s.x - from;
    expect(coast).toBeGreaterThan(0);
    expect(coast).toBeLessThanOrEqual((PJ.steer.max / PJ.steer.drag) * 1.05);
    // Smaller than Tier I's half-target, so letting go over the pile lands in it.
    expect(coast).toBeLessThan(PJ.tiers[1].target / 2);
  });
});
