/**
 * Pile Jump, and its Cliff Dive skin (52-gallery-dodge-biome-games-and-muffin.md,
 * section 4.3): a challenge, Autumn Hardwoods only (Cliff Dive: the Oregon
 * Coast).
 *
 * - **One hiker at a time** jumps off the ledge at the cliff top and falls
 *   down a tall shaft between the cliff and the trees (the rock walls). The
 *   camera follows them down; a meter and a gauge show the depth.
 * - **Steering:** A D or ← → push them sideways, with a little drift.
 * - **In the way:** branches from both sides and birds flying across
 *   (outcrops and gulls). **A hit costs a heart** ([2]) and knocks the
 *   hiker sideways. From Tier III gusts push them; from Tier IV birds fly
 *   in flocks.
 * - **The landing (Wyatt):** land in the target, the leaf pile (the deep
 *   water between the rocks). Landing outside it, or losing every heart,
 *   fails: a Fall, and they stay on the tile (`fell`).
 *
 * Every hiker falls the same course (Claude's call: fair, and the next
 * hiker can learn from the last): the birds and the gusts start over at
 * each jump, so each hiker meets them the same way. Pure and seeded. World units: x as on screen, y
 * down from the ledge's top (0) to the landing (`depth`).
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { passFailResult } from '../lineup';
import { allDone, endTurn, newTurns, playing, tickTurns, type Turns } from '../quick/turns';
import type { MinigameResult, Tier } from '../types';

const PJ = BALANCE.minigames.pileJump;

export type PileSkin = 'pile' | 'cliffDive';
/** `ready`: on the ledge before the jump. */
export type Stage = 'ready' | 'fall' | 'landed';
/** In the target; outside it; out of hearts. */
export type Outcome = 'made' | 'missed' | 'out';

/** A branch (outcrop) from one wall, `reach` into the shaft, at depth `y`. */
export interface Obstacle {
  y: number;
  side: 'left' | 'right';
  reach: number;
}

/** A bird (gull) flying across at depth `y`: where it was at the jump, its speed and way. */
export interface Bird {
  y: number;
  x0: number;
  speed: number;
  dir: 1 | -1;
  /** Its flock (birds of one flock share it). */
  flock: number;
}

export interface Course {
  depth: number;
  /** The target's middle and width. */
  targetX: number;
  target: number;
  obstacles: Obstacle[];
  birds: Bird[];
  /** Gusts: seconds into the fall, and the way they push. */
  gusts: { at: number; dir: 1 | -1 }[];
}

export interface PileJumpState {
  tier: Tier;
  skin: PileSkin;
  turns: Turns;
  course: Course;
  /** Each hiker's hearts, and the jumper's left. */
  hearts: number;
  heartsLeft: number;
  stage: Stage;
  /** Seconds in this stage (in `fall`: since the jump). */
  stageTime: number;
  /** How long the last fall took (the birds fly on from there while landed). */
  flown: number;
  /** The jumper: the middle of their feet, and their speed. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Held steering: −1 left, 1 right, 0 none. */
  steer: -1 | 0 | 1;
  /** Seconds left of no hits after one. */
  safe: number;
  /** The last hit (for the screen): when, and what. */
  lastHit: { at: number; by: 'branch' | 'bird' } | null;
  outcome: Outcome | null;
  outcomes: Record<string, Outcome>;
  time: number;
  over: boolean;
  rng: RngState;
}

export interface PileJumpOptions {
  tier: Tier;
  skin?: PileSkin;
  /** The testing tab's overrides (Auto when missing). */
  target?: number;
  screens?: number;
  hearts?: number;
  gusts?: 'auto' | 'on' | 'off';
}

const shaftWidth = PJ.shaft.right - PJ.shaft.left;
const between = (rng: RngState, [a, b]: readonly [number, number]) => a + nextFloat(rng) * (b - a);

/** Whether gusts blow: the tier's (from III), or the override's. */
export function gustsFor(tier: Tier, gusts: PileJumpOptions['gusts'] = 'auto'): boolean {
  if (gusts === 'on') return true;
  if (gusts === 'off') return false;
  return PJ.tiers[tier].gusts;
}

/** The course: the drop, the target, the branches, the birds and the gusts. */
export function newCourse(
  rng: RngState,
  tier: Tier,
  opts: { target: number; screens: number; gusts: boolean },
): Course {
  const T = PJ.tiers[tier];
  const depth = Math.round(opts.screens * PJ.screen);
  const target = opts.target;
  const margin = target / 2 + PJ.targetMargin;
  const targetX = Math.round(
    PJ.shaft.left + margin + nextFloat(rng) * Math.max(0, shaftWidth - 2 * margin),
  );
  // Branches (outcrops) down the shaft, from either wall.
  const obstacles: Obstacle[] = [];
  const O = PJ.obstacle;
  const gap = PJ.screen / T.perScreen;
  for (let y = O.startClear; y < depth - O.landClear; y += gap * between(rng, O.spacing)) {
    const side = nextFloat(rng) < 0.5 ? 'left' : 'right';
    let reach = Math.round(shaftWidth * between(rng, O.reach));
    // From the other side straight after one: leave a way down between the tips.
    const last = obstacles.at(-1);
    if (last && last.side !== side) reach = Math.min(reach, shaftWidth - O.passage - last.reach);
    obstacles.push({ y: Math.round(y), side, reach });
  }
  // Birds (gulls): single, or flocks from Tier IV, clear of the branches.
  const birds: Bird[] = [];
  const groups = Math.round(T.birds * opts.screens);
  const [lo, hi] = PJ.bird.span;
  for (let k = 0; k < groups; k++) {
    let y = 0;
    for (let tries = 0; tries < PJ.bird.tries; tries++) {
      y = Math.round(O.startClear + nextFloat(rng) * (depth - O.landClear - O.startClear));
      const near = [...obstacles.map((o) => o.y), ...birds.map((b) => b.y)].some(
        (oy) => Math.abs(oy - y) < PJ.bird.keepOff,
      );
      if (!near) break;
    }
    const dir: 1 | -1 = nextFloat(rng) < 0.5 ? 1 : -1;
    const speed = between(rng, PJ.bird.speed);
    const x0 = lo + nextFloat(rng) * (hi - lo);
    const G = PJ.bird.flockGap;
    for (let m = 0; m < T.flock; m++) {
      // A V: the leader, then pairs behind it, above and below.
      const row = Math.ceil(m / 2);
      const up = m % 2 === 1 ? -1 : 1;
      birds.push({
        y: y + (m === 0 ? 0 : up * row * G.y),
        x0: x0 - dir * row * G.x,
        speed,
        dir,
        flock: k,
      });
    }
  }
  // Gusts, through the longest fall there could be.
  const gusts: Course['gusts'] = [];
  if (opts.gusts) {
    const last = depth / PJ.fallSpeed + PJ.gust.spareSec;
    const G = PJ.gust;
    for (let t = G.everySec * between(rng, [1 - G.jitter, 1 + G.jitter]); t < last;) {
      gusts.push({ at: Math.round(t * 100) / 100, dir: nextFloat(rng) < 0.5 ? 1 : -1 });
      t += G.everySec * between(rng, [1 - G.jitter, 1 + G.jitter]);
    }
  }
  return { depth, targetX, target, obstacles, birds, gusts };
}

/**
 * The birds' clock: seconds into the fall. Before the jump it runs up to 0
 * (they fly in while the hiker waits), and after a landing it runs on.
 */
export function birdClock(s: Pick<PileJumpState, 'stage' | 'stageTime' | 'flown'>): number {
  if (s.stage === 'fall') return s.stageTime;
  if (s.stage === 'landed') return s.flown + s.stageTime;
  return s.stageTime - PJ.readySec;
}

/** Where a bird is, `t` seconds into the fall (it wraps round past the screen's edges). */
export function birdX(b: Bird, t: number): number {
  const [lo, hi] = PJ.bird.span;
  const span = hi - lo;
  const x = b.x0 + b.dir * b.speed * t - lo;
  return lo + (((x % span) + span) % span);
}

/** The gust blowing now (seconds into the fall), if any. */
export function gustAt(c: Course, t: number): 1 | -1 | 0 {
  for (const g of c.gusts) if (t >= g.at && t < g.at + PJ.gust.sec) return g.dir;
  return 0;
}

/** A branch's (outcrop's) span across the shaft. */
export function obstacleSpan(o: Obstacle): { from: number; to: number } {
  return o.side === 'left'
    ? { from: PJ.shaft.left, to: PJ.shaft.left + o.reach }
    : { from: PJ.shaft.right - o.reach, to: PJ.shaft.right };
}

function standing(s: PileJumpState): PileJumpState {
  return {
    ...s,
    stage: 'ready',
    stageTime: 0,
    x: PJ.ledge.standX,
    y: 0,
    vx: 0,
    vy: 0,
    safe: 0,
    lastHit: null,
    heartsLeft: s.hearts,
    outcome: null,
  };
}

export function newPileJump(
  opts: PileJumpOptions,
  order: readonly string[],
  seed: number,
): PileJumpState {
  const rng = seedRng(seed);
  const tier = opts.tier;
  const T = PJ.tiers[tier];
  const course = newCourse(rng, tier, {
    target: opts.target ?? T.target,
    screens: opts.screens ?? T.screens,
    gusts: gustsFor(tier, opts.gusts),
  });
  const hearts = Math.max(1, opts.hearts ?? PJ.hearts);
  return standing({
    tier,
    skin: opts.skin ?? 'pile',
    turns: newTurns(order),
    course,
    hearts,
    heartsLeft: hearts,
    stage: 'ready',
    stageTime: 0,
    flown: 0,
    x: PJ.ledge.standX,
    y: 0,
    vx: 0,
    vy: 0,
    steer: 0,
    safe: 0,
    lastHit: null,
    outcome: null,
    outcomes: {},
    time: 0,
    over: false,
    rng,
  });
}

/** Hold left, right, or nothing (A D, ← →, the ◀ ▶ buttons). */
export function steer(s: PileJumpState, dir: number): PileJumpState {
  const d = dir > 0 ? 1 : dir < 0 ? -1 : 0;
  return d === s.steer ? s : { ...s, steer: d };
}

function landed(s: PileJumpState, outcome: Outcome): PileJumpState {
  const id = s.turns.order[s.turns.at];
  return {
    ...s,
    stage: 'landed',
    stageTime: 0,
    flown: s.stageTime,
    vx: 0,
    vy: 0,
    outcome,
    outcomes: id ? { ...s.outcomes, [id]: outcome } : s.outcomes,
  };
}

/** What the jumper hits now, if anything: a branch (and which way it knocks them) or a bird. */
export function hitAt(
  s: Pick<PileJumpState, 'course' | 'x' | 'y'>,
  t: number,
): { by: 'branch' | 'bird'; knock: 1 | -1 } | null {
  const H = PJ.hiker;
  const top = s.y - H.h;
  const left = s.x - H.halfW;
  const right = s.x + H.halfW;
  for (const o of s.course.obstacles) {
    if (o.y + PJ.obstacle.half < top || o.y - PJ.obstacle.half > s.y) continue;
    const span = obstacleSpan(o);
    if (right < span.from || left > span.to) continue;
    return { by: 'branch', knock: o.side === 'left' ? 1 : -1 };
  }
  const B = PJ.bird;
  for (const b of s.course.birds) {
    if (b.y + B.halfH < top || b.y - B.halfH > s.y) continue;
    const bx = birdX(b, t);
    if (right < bx - B.halfW || left > bx + B.halfW) continue;
    return { by: 'bird', knock: s.x < bx ? -1 : 1 };
  }
  return null;
}

function fall(s: PileJumpState, dt: number, t: number): PileJumpState {
  const c = s.course;
  const S = PJ.steer;
  const vy = Math.min(PJ.fallSpeed, s.vy + PJ.gravity * dt);
  // No steering until they're past the ledge.
  const steering = s.y > PJ.ledge.h ? s.steer * S.accel : 0;
  const ax = steering + gustAt(c, t) * PJ.gust.accel;
  let vx = (s.vx + ax * dt) * Math.max(0, 1 - S.drag * dt);
  const most = Math.max(S.max, PJ.hit.knock);
  vx = Math.max(-most, Math.min(most, vx));
  let x = s.x + vx * dt;
  const lo = PJ.shaft.left + PJ.hiker.halfW;
  const hi = PJ.shaft.right - PJ.hiker.halfW;
  // Above the ledge's foot, they can still be over it; below, the walls hold them in.
  if (s.y > PJ.ledge.h && (x < lo || x > hi)) {
    x = Math.max(lo, Math.min(hi, x));
    vx = 0;
  }
  const y = s.y + vy * dt;
  let out: PileJumpState = { ...s, stageTime: t, x, y, vx, vy, safe: Math.max(0, s.safe - dt) };
  if (y >= c.depth) {
    out = { ...out, y: c.depth };
    return landed(out, Math.abs(x - c.targetX) <= c.target / 2 ? 'made' : 'missed');
  }
  if (out.safe <= 0) {
    const hit = hitAt(out, t);
    if (hit) {
      const heartsLeft = out.heartsLeft - 1;
      out = {
        ...out,
        heartsLeft,
        safe: PJ.hit.invulnSec,
        vx: hit.knock * PJ.hit.knock,
        lastHit: { at: s.time, by: hit.by },
      };
      if (heartsLeft <= 0) return landed(out, 'out');
    }
  }
  return out;
}

export function tick(s: PileJumpState, dt: number): PileJumpState {
  if (s.over) return s;
  const time = s.time + dt;
  const turns = tickTurns(s.turns, dt);
  if (!playing(turns)) return { ...s, time, turns };
  const t = s.stageTime + dt;
  const now = { ...s, time, turns };
  switch (s.stage) {
    case 'ready':
      if (t < PJ.readySec) return { ...now, stageTime: t };
      // The jump: up and out over the edge.
      return { ...now, stage: 'fall', stageTime: 0, vx: PJ.jump.out, vy: -PJ.jump.up };
    case 'fall':
      return fall(now, dt, t);
    case 'landed': {
      if (t < PJ.landedSec) return { ...now, stageTime: t };
      const next = endTurn(turns, s.outcome === 'made');
      if (allDone(next)) return { ...now, turns: next, over: true };
      return standing({ ...now, turns: next });
    }
  }
}

/** In the target: passed. The rest failed, with a Fall, and stay on the tile (`fell`). */
export function result(s: PileJumpState): MinigameResult {
  const order = s.turns.order;
  const made = (id: string) => s.outcomes[id] === 'made';
  return {
    ...passFailResult(order, made),
    fell: order.filter((id) => !made(id)),
  };
}
