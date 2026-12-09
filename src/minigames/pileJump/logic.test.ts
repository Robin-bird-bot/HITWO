import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { current, playing } from '../quick/turns';
import { TIERS } from '../types';
import { pileJumpBot } from './bot';
import {
  birdAt,
  birdClock,
  birdKinds,
  birdSweep,
  cameraAbove,
  branchBlock,
  clearOf,
  gapDown,
  gustAt,
  hitAt,
  newPileJump,
  obstacleSpan,
  result,
  steer,
  tick,
  widestWay,
  type Bird,
  type PileJumpState,
} from './logic';
import { samples } from '../../test/slow';
import { wayDown } from './ways';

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
  it('the tier table: the drop, things in the way, the target and gusts', () => {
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
    expect(s.vy).toBeCloseTo(PJ.tiers[1].fall, 0);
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

  it('birds hit too, where their pattern has them', () => {
    const b: Bird = { kind: 'patrol', x: 180, y: 200, ax: 30, ay: 0, rate: 1, phase: 0, face: 1 };
    // A quarter of the way round, at the far end of its patrol.
    expect(birdAt(b, Math.PI / 2).x).toBeCloseTo(210);
    const s = newPileJump({ tier: 1 }, THREE, 1);
    const course = { ...s.course, obstacles: [], birds: [b] };
    expect(hitAt({ course, x: 210, y: 205 }, Math.PI / 2)?.by).toBe('bird');
    expect(hitAt({ course, x: 180, y: 205 }, Math.PI / 2)).toBeNull();
    expect(hitAt({ course, x: 180, y: 205 }, 0)?.by).toBe('bird');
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
      s = { ...s, x, y: c.depth - 1, vx: 0, vy: c.fall };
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
    expect(newPileJump({ tier: 1, fall: 120 }, THREE, 1).course.fall).toBe(120);
  });

  it('a bot can pass Tier I, both looks', { timeout: 20000 }, () => {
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

/** A course's birds over a whole turn of each one's pattern. */
function onPath(b: Bird, steps = 48): { x: number; y: number }[] {
  const turn = (2 * Math.PI) / Math.abs(b.rate);
  return Array.from({ length: steps }, (_, k) => birdAt(b, (turn * k) / steps));
}

describe('Pile Jump and Cliff Dive, Dec 7 (53, section 14)', () => {
  it('faster at higher tiers: the fall speed by tier; steering the same', () => {
    expect(TIERS.map((t) => PJ.tiers[t].fall)).toEqual([85, 100, 115, 130, 150]);
    for (const tier of TIERS) {
      let s = clear(newPileJump({ tier }, THREE, 2));
      expect(s.course.fall).toBe(PJ.tiers[tier].fall);
      s = until(s, (x) => x.y > PJ.ledge.h + 80);
      expect(s.vy).toBeCloseTo(PJ.tiers[tier].fall, 0);
    }
    expect(PJ.steer).toEqual({ accel: 560, drag: 5, max: 110 });
  });

  it('birds a screen by tier, and the patterns: hover and patrol, circles from III, eights from IV', () => {
    expect(TIERS.map((t) => PJ.tiers[t].birds)).toEqual([1, 1.2, 1.5, 1.8, 2]);
    expect(birdKinds(1)).toEqual(['hover', 'patrol']);
    expect(birdKinds(2)).toEqual(['hover', 'patrol']);
    expect(birdKinds(3)).toEqual(['hover', 'patrol', 'circle']);
    expect(birdKinds(4)).toEqual(['hover', 'patrol', 'circle', 'eight']);
    for (const tier of TIERS) {
      const want = Math.round(PJ.tiers[tier].birds * PJ.tiers[tier].screens);
      let birds = 0;
      const kinds = new Set<string>();
      for (let seed = 1; seed <= 10; seed++) {
        const c = newPileJump({ tier }, THREE, seed).course;
        birds += c.birds.length;
        for (const b of c.birds) {
          kinds.add(b.kind);
          expect(birdKinds(tier)).toContain(b.kind);
        }
      }
      // Nearly every one finds a place that leaves a way down.
      expect(birds / 10, `tier ${tier}`).toBeGreaterThanOrEqual(want * 0.85);
      expect([...kinds].sort()).toEqual([...birdKinds(tier)].sort());
    }
  });

  it('each bird flies its pattern: bobbing, back and forth, round, and figure eights', () => {
    const at = (b: Bird, t: number) => birdAt(b, t);
    const base = { x: 180, y: 300, rate: 2, phase: 0, face: 1 as const };
    // Hover: stays put across, bobs up and down.
    const hover: Bird = { ...base, kind: 'hover', ax: 0, ay: 3 };
    expect(onPath(hover).every((p) => p.x === 180)).toBe(true);
    expect(Math.max(...onPath(hover).map((p) => p.y))).toBeCloseTo(303, 0);
    // Patrol: back and forth at one depth.
    const patrol: Bird = { ...base, kind: 'patrol', ax: 30, ay: 0 };
    expect(onPath(patrol).every((p) => p.y === 300)).toBe(true);
    expect(Math.min(...onPath(patrol).map((p) => p.x))).toBeCloseTo(150, 0);
    expect(at(patrol, 0.1).face).toBe(1);
    expect(at(patrol, Math.PI / 2 + 0.1).face).toBe(-1);
    // Circle: always its radius from its middle.
    const circle: Bird = { ...base, kind: 'circle', ax: 15, ay: 15 };
    for (const p of onPath(circle)) expect(Math.hypot(p.x - 180, p.y - 300)).toBeCloseTo(15);
    // Figure eight: a loop either side of its middle, crossing it twice a turn.
    const eight: Bird = { ...base, kind: 'eight', ax: 30, ay: 10 };
    expect(at(eight, 0)).toMatchObject({ x: 180, y: 300 });
    expect(at(eight, Math.PI / 2).x).toBeCloseTo(180);
    expect(at(eight, Math.PI / 2).y).toBeCloseTo(300);
    const quarter = (k: number) => at(eight, (k * Math.PI) / 8);
    // The right loop: down, then up; the left loop: down, then up.
    expect(quarter(1).x > 180 && quarter(1).y > 300).toBe(true);
    expect(quarter(3).x > 180 && quarter(3).y < 300).toBe(true);
    expect(quarter(5).x < 180 && quarter(5).y > 300).toBe(true);
    expect(quarter(7).x < 180 && quarter(7).y < 300).toBe(true);
  });

  it('birds stay in the shaft at their own depths: none fly across', () => {
    for (const tier of TIERS) {
      for (let seed = 1; seed <= 15; seed++) {
        const c = newPileJump({ tier }, THREE, seed).course;
        const clear = clearOf(c.fall);
        const sweeps = c.birds.map(birdSweep);
        for (const [k, b] of c.birds.entries()) {
          for (const p of onPath(b)) {
            expect(p.x - PJ.bird.halfW).toBeGreaterThanOrEqual(PJ.shaft.left);
            expect(p.x + PJ.bird.halfW).toBeLessThanOrEqual(PJ.shaft.right);
          }
          const me = sweeps[k]!;
          expect(me.top).toBeGreaterThanOrEqual(clear.start);
          expect(me.bottom).toBeLessThanOrEqual(c.depth - clear.land);
          // No other bird shares its depths.
          sweeps.forEach((o, j) => {
            if (j !== k) expect(me.top >= o.bottom || me.bottom <= o.top).toBe(true);
          });
        }
      }
    }
  });

  it('a passage past every bird: its whole path and a branch at the same depth leave one, at every phase', () => {
    for (const tier of TIERS) {
      for (let seed = 1; seed <= 15; seed++) {
        const c = newPileJump({ tier }, THREE, seed).course;
        const branches = c.obstacles.map(branchBlock);
        for (const b of c.birds) {
          const me = birdSweep(b);
          const near = branches.filter((o) => gapDown(me, o) < PJ.bird.near);
          // The whole path at once…
          expect(widestWay([me, ...near])).toBeGreaterThanOrEqual(PJ.obstacle.passage);
          // …so at every phase of its pattern too.
          for (const p of onPath(b)) {
            const box = { from: p.x - PJ.bird.halfW, to: p.x + PJ.bird.halfW };
            expect(widestWay([box, ...near])).toBeGreaterThanOrEqual(PJ.obstacle.passage);
          }
        }
      }
    }
  });

  it('always a way down, from the ledge to the target, with every bird’s whole path in the way', () => {
    for (const tier of TIERS) {
      for (let seed = 1; seed <= 15; seed++) {
        const c = newPileJump({ tier }, THREE, seed).course;
        const blocks = [...c.obstacles.map(branchBlock), ...c.birds.map(birdSweep)];
        expect(wayDown(c, blocks), `tier ${tier} seed ${seed}`).toBe(true);
      }
    }
  });

  it('is seeded, birds and all', () => {
    expect(newPileJump({ tier: 4 }, THREE, 9).course.birds).toEqual(
      newPileJump({ tier: 4 }, THREE, 9).course.birds,
    );
  });

  it('the bot still lands at every tier, both looks', { timeout: 60000 }, () => {
    // Seeds 1 to 6 with SLOW_TESTS; 3 of them by default.
    const seeds = samples([1, 2, 3, 4, 5, 6], 3);
    for (const tier of TIERS) {
      for (const skin of ['pile', 'cliffDive'] as const) {
        let passed = 0;
        for (const seed of seeds) {
          const s = play(newPileJump({ tier, skin }, THREE, seed), seed);
          expect(s.over).toBe(true);
          passed += result(s).safe.length;
        }
        // Most jumps land (a person misses now and then too): at most 3 misses,
        // as over all six seeds. Seed 4 at Tier III misses all three, so it stays in.
        const jumps = seeds.length * THREE.length;
        expect(passed, `tier ${tier} ${skin}`).toBeGreaterThanOrEqual(jumps - 3);
      }
    }
  });
});

describe('the same cliff, new birds (57 §7)', () => {
  /** Each hiker's course as their jump starts. */
  function coursesOf(s0: PileJumpState) {
    let s = s0;
    const seen = [s.course];
    let at = s.turns.at;
    // Let every hiker fall straight down; the birds and branches don't matter here.
    for (let k = 0; k < 400 / DT && !s.over; k++) {
      s = tick(s, DT);
      if (s.turns.at !== at && !s.over) {
        at = s.turns.at;
        seen.push(s.course);
      }
    }
    return seen;
  }

  it('each turn’s birds differ from the last turn’s (same seed), and every turn still leaves a way down', () => {
    for (const tier of TIERS)
      for (const skin of ['pile', 'cliffDive'] as const)
        for (let seed = 1; seed <= 4; seed++) {
          const courses = coursesOf(newPileJump({ tier, skin }, THREE, seed));
          expect(courses).toHaveLength(THREE.length);
          for (let k = 1; k < courses.length; k++) {
            const [a, b] = [courses[k - 1]!, courses[k]!];
            if (a.birds.length) expect(b.birds, `tier ${tier} seed ${seed}`).not.toEqual(a.birds);
            // The same cliff: branches, target and gusts stay; the tier's kinds and count of birds
            // (a bird with no place that leaves a way down isn't put in, as before).
            expect(b.obstacles).toEqual(a.obstacles);
            expect([b.targetX, b.target, b.gusts]).toEqual([a.targetX, a.target, a.gusts]);
            expect(b.birdCount).toBe(a.birdCount);
            expect(b.birds.length).toBeLessThanOrEqual(b.birdCount);
            expect(b.birds.length).toBeGreaterThanOrEqual(Math.min(1, b.birdCount));
            for (const x of b.birds) expect(birdKinds(tier)).toContain(x.kind);
            const blocks = [...b.obstacles.map(branchBlock), ...b.birds.map(birdSweep)];
            expect(wayDown(b, blocks), `tier ${tier} seed ${seed}`).toBe(true);
          }
        }
  });

  it('is seeded: the same seed, the same birds every turn', () => {
    const a = coursesOf(newPileJump({ tier: 4 }, THREE, 5)).map((c) => c.birds);
    const b = coursesOf(newPileJump({ tier: 4 }, THREE, 5)).map((c) => c.birds);
    expect(a).toEqual(b);
  });
});

describe('the camera (53, section 14, after the review)', () => {
  it('keeps the hiker lower in the view at faster falls, so more of what’s coming shows', () => {
    expect(cameraAbove(PJ.tiers[1].fall)).toBe(PJ.camera.above);
    expect(cameraAbove(PJ.tiers[5].fall)).toBe(PJ.camera.aboveFast);
    expect(cameraAbove(PJ.tiers[3].fall)).toBeLessThan(PJ.camera.above);
    expect(cameraAbove(PJ.tiers[3].fall)).toBeGreaterThan(PJ.camera.aboveFast);
    // Clamped outside the tiers' range.
    expect(cameraAbove(10)).toBe(PJ.camera.above);
    expect(cameraAbove(999)).toBe(PJ.camera.aboveFast);
  });
});
