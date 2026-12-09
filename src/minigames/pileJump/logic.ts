/**
 * Pile Jump, and its Cliff Dive skin (52-gallery-dodge-biome-games-and-muffin.md,
 * section 4.3): a challenge, Autumn Hardwoods only (Cliff Dive: the Oregon
 * Coast).
 *
 * - **One hiker at a time** jumps off the ledge at the cliff top and falls
 *   down a tall shaft between the cliff and the trees (the rock walls). The
 *   camera follows them down; a meter and a gauge show the depth.
 * - **Steering:** A D or ← → push them sideways, with a little drift.
 * - **In the way:** branches from both sides and birds (outcrops and
 *   gulls). **A hit costs a heart** ([2]) and knocks the hiker sideways.
 *   From Tier III gusts push them.
 * - **Faster at higher tiers** (53-dec-7-fixes-games-and-dodge-weather.md,
 *   section 14): the fall speed is the tier's.
 * - **Birds stay in the shaft** (53, section 14): each lives at its own
 *   depth and flies a pattern: hovering, patrolling, circling (from Tier
 *   III) or figure eights (from Tier IV). They're spread like the
 *   branches, so there's always a way down.
 * - **The landing (Wyatt):** land in the target, the leaf pile (the deep
 *   water between the rocks). Landing outside it, or losing every heart,
 *   fails: a Fall, and they stay on the tile (`fell`).
 *
 * Every hiker jumps the same cliff, new birds (57-minigame-changes.md,
 * section 7): the branches, the target and the gusts stay, and at the start
 * of each jump after the first the birds are placed again from the game's
 * RNG (`rebird`), the same kinds and count for the tier, with the same check
 * that leaves a way down. Pure and seeded. World units: x as on screen, y
 * down from the ledge's top (0) to the landing (`depth`).
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { passFailResult } from '../lineup';
import { allDone, endTurn, newTurns, playing, tickTurns, type Turns } from '../quick/turns';
import type { MinigameResult, Tier } from '../types';
import {
  blockedRow,
  finishRows,
  meet,
  rowAt,
  startRow,
  stepRow,
  wayGrid,
  type Block,
} from './ways';

export type { Block } from './ways';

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

/** How a bird flies (53, section 14). */
export type BirdKind = 'hover' | 'patrol' | 'circle' | 'eight';
export const BIRD_KINDS: readonly BirdKind[] = ['hover', 'patrol', 'circle', 'eight'];

/**
 * A bird (gull) at its own depth, flying its pattern round its middle
 * (`x`, `y`): `ax` and `ay` are half the pattern's width and height
 * (a hovering bird's `ay` is its bob). It goes round `rate` radians a
 * second (the sign is the way round), from `phase` at the jump; a
 * hovering bird faces `face`.
 */
export interface Bird {
  kind: BirdKind;
  x: number;
  y: number;
  ax: number;
  ay: number;
  rate: number;
  phase: number;
  face: 1 | -1;
}

export interface Course {
  depth: number;
  /** How fast they fall (units a second): the tier's. */
  fall: number;
  /** The target's middle and width. */
  targetX: number;
  target: number;
  obstacles: Obstacle[];
  birds: Bird[];
  /** How many birds the tier puts in this course (each jump's are placed again: 57, section 7). */
  birdCount: number;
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
  fall?: number;
  hearts?: number;
  gusts?: 'auto' | 'on' | 'off';
  /** Custom hikes' Extra Heart: hearts more for each hiker. */
  extraLives?: number;
}

const shaftWidth = PJ.shaft.right - PJ.shaft.left;
const between = (rng: RngState, [a, b]: readonly [number, number]) => a + nextFloat(rng) * (b - a);
const round2 = (v: number) => Math.round(v * 100) / 100;

/** The bird kinds flying at a tier (53, section 14). */
export function birdKinds(tier: Tier): BirdKind[] {
  return BIRD_KINDS.filter((k) => tier >= PJ.bird.from[k]);
}

/** A bird's place, `t` seconds into the fall, and the way it faces. */
export function birdAt(b: Bird, t: number): { x: number; y: number; face: 1 | -1 } {
  const a = b.phase + b.rate * t;
  const way = (v: number): 1 | -1 => (v < 0 ? -1 : v > 0 ? 1 : b.face);
  switch (b.kind) {
    case 'hover':
      return { x: b.x, y: b.y + b.ay * Math.sin(a), face: b.face };
    case 'patrol':
      return { x: b.x + b.ax * Math.sin(a), y: b.y, face: way(Math.cos(a) * b.rate) };
    case 'circle':
      return {
        x: b.x + b.ax * Math.cos(a),
        y: b.y + b.ay * Math.sin(a),
        face: way(-Math.sin(a) * b.rate),
      };
    case 'eight':
      return {
        x: b.x + b.ax * Math.sin(a),
        y: b.y + b.ay * Math.sin(2 * a),
        face: way(Math.cos(a) * b.rate),
      };
  }
}

/** Everything a bird's whole path covers, with its box: across, and down. */
export function birdSweep(b: Bird): Block {
  const B = PJ.bird;
  return {
    from: b.x - b.ax - B.halfW,
    to: b.x + b.ax + B.halfW,
    top: b.y - b.ay - B.halfH,
    bottom: b.y + b.ay + B.halfH,
  };
}

/** A branch (outcrop) as a block. */
export const branchBlock = (o: Obstacle): Block => ({
  ...obstacleSpan(o),
  top: o.y - PJ.obstacle.half,
  bottom: o.y + PJ.obstacle.half,
});

/** How far apart two blocks are, up and down (0 when they overlap). */
export const gapDown = (a: Block, b: Block) => Math.max(0, a.top - b.bottom, b.top - a.bottom);

/** The widest way down the shaft between these spans. */
export function widestWay(spans: readonly { from: number; to: number }[]): number {
  const sorted = [...spans].sort((a, b) => a.from - b.from);
  let at = PJ.shaft.left;
  let most = 0;
  for (const sp of sorted) {
    most = Math.max(most, sp.from - at);
    at = Math.max(at, sp.to);
  }
  return Math.max(most, PJ.shaft.right - at);
}

/**
 * Whether a bird leaves a way down (a branch's `passage`): with everything
 * within `near` above or below its path (all at once), and with the
 * nearest thing above and below it.
 */
export function birdLeavesWay(b: Bird, others: readonly Block[]): boolean {
  const B = PJ.bird;
  const me = birdSweep(b);
  const pass = PJ.obstacle.passage;
  if (widestWay([me, ...others.filter((o) => gapDown(me, o) < B.near)]) < pass) return false;
  const above = others.filter((o) => o.bottom <= me.top).sort((x, y) => y.bottom - x.bottom)[0];
  const below = others.filter((o) => o.top >= me.bottom).sort((x, y) => x.top - y.top)[0];
  return [above, below].every((o) => !o || widestWay([me, o]) >= pass);
}

/** A new bird of a kind: its pattern's size and speed, at random, fitting `room` up and down. */
function birdOf(rng: RngState, kind: BirdKind, room: number): Bird {
  const B = PJ.bird;
  const speed = between(rng, B.speed);
  const way = nextFloat(rng) < 0.5 ? 1 : -1;
  const face: 1 | -1 = nextFloat(rng) < 0.5 ? 1 : -1;
  const phase = round2(nextFloat(rng) * 2 * Math.PI);
  const fit = (v: number) => Math.max(0, Math.min(v, room - B.halfH));
  const at = (ax: number, ay: number) => ({ kind, x: 0, y: 0, ax, ay, phase, face });
  switch (kind) {
    case 'hover':
      return { ...at(0, Math.round(fit(B.bob))), rate: round2((2 * Math.PI) / B.bobSec) };
    case 'patrol': {
      const ax = Math.round(between(rng, B.patrol));
      return { ...at(ax, 0), rate: round2((way * speed) / ax) };
    }
    case 'circle': {
      const r = Math.round(fit(between(rng, B.circle)));
      return { ...at(r, r), rate: round2((way * speed) / Math.max(1, r)) };
    }
    case 'eight': {
      const ax = Math.round(between(rng, B.eight.w));
      const ay = Math.round(fit(between(rng, B.eight.h)));
      return { ...at(ax, ay), rate: round2((way * speed) / ax) };
    }
  }
}

/**
 * The birds (53, section 14): the drop between the clear top and bottom is
 * cut into a slot for each, so they're spread and each has its own depth.
 * The kinds are dealt in turn from the tier's (shuffled), so every kind
 * flies. Each tries places in its slot, clear of the branches' heights
 * first, until it leaves a way down: the passage rule, and a way from the
 * ledge past it to the target on the grid (`ways.ts`), with each bird's
 * whole path in the way. A bird with no such place isn't put in.
 */
function placeBirds(
  rng: RngState,
  tier: Tier,
  course: { depth: number; fall: number; targetX: number; target: number },
  obstacles: readonly Obstacle[],
  count: number,
): Bird[] {
  const B = PJ.bird;
  const H = PJ.hiker;
  const clear = clearOf(course.fall);
  const slot = (course.depth - clear.land - clear.start) / Math.max(1, count);
  const kinds = birdKinds(tier);
  let deck: BirdKind[] = [];
  const birds: Bird[] = [];
  const branches = obstacles.map(branchBlock);
  const grid = wayGrid(course);
  const target = { x: course.targetX, w: course.target };
  // From the bottom up, past the branches (the birds go in from the top down),
  // with `grow` round everything, unless the branches alone need it all.
  let grow = PJ.way.grow;
  let fin = finishRows(grid, target, branches, grow);
  if (!meet(startRow(grid, branches, grow), fin[0]!)) {
    grow = 0;
    fin = finishRows(grid, target, branches);
  }
  // From the top down, past what's in so far.
  const reach: Uint8Array[] = [startRow(grid, branches, grow)];
  const reachTo = (row: number, blocks: readonly Block[]) => {
    while (reach.length <= row)
      reach.push(stepRow(reach.at(-1)!, blockedRow(grid, reach.length, blocks, grow)));
  };
  for (let k = 0; k < count; k++) {
    if (deck.length === 0) deck = shuffle(rng, kinds);
    const kind = deck.pop()!;
    const from = clear.start + k * slot;
    const blocks = [...branches, ...birds.map(birdSweep)];
    for (let tries = 0; tries < 2 * B.tries; tries++) {
      const shape = birdOf(rng, kind, slot / 2);
      const half = shape.ay + B.halfH;
      const y = Math.round(from + half + nextFloat(rng) * Math.max(0, slot - 2 * half));
      const lo = PJ.shaft.left + shape.ax + B.halfW;
      const hi = PJ.shaft.right - shape.ax - B.halfW;
      const x = Math.round(lo + nextFloat(rng) * Math.max(0, hi - lo));
      const bird = { ...shape, x, y };
      const me = birdSweep(bird);
      // The first tries keep off the branches' heights; the rest may cross them.
      if (tries < B.tries && branches.some((o) => gapDown(me, o) < B.keepOff)) continue;
      if (!birdLeavesWay(bird, blocks)) continue;
      // The rows it's in the way of, from the row above it down past it.
      const first = Math.max(1, rowAt(grid, me.top) - 1);
      const last = Math.min(grid.rows - 1, rowAt(grid, me.bottom + H.h) + 1);
      reachTo(first - 1, blocks);
      const withIt = [...blocks, me];
      const rows: Uint8Array[] = [];
      let row = reach[first - 1]!;
      for (let i = first; i <= last; i++) {
        row = stepRow(row, blockedRow(grid, i, withIt, grow));
        rows.push(row);
      }
      if (!meet(row, fin[last]!)) continue;
      reach.length = first;
      reach.push(...rows);
      birds.push(bird);
      break;
    }
  }
  return birds;
}

/** How far below the top the first thing can be, and how far above the landing the last. */
export function clearOf(fall: number): { start: number; land: number } {
  return {
    start: Math.round(PJ.obstacle.startSec * fall),
    land: Math.round(PJ.obstacle.landSec * fall),
  };
}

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
  opts: { target: number; screens: number; gusts: boolean; fall?: number },
): Course {
  const T = PJ.tiers[tier];
  const depth = Math.round(opts.screens * PJ.screen);
  const target = opts.target;
  const margin = target / 2 + PJ.targetMargin;
  const targetX = Math.round(
    PJ.shaft.left + margin + nextFloat(rng) * Math.max(0, shaftWidth - 2 * margin),
  );
  // Branches (outcrops) down the shaft, from either wall.
  const fall = opts.fall ?? T.fall;
  const clear = clearOf(fall);
  const obstacles: Obstacle[] = [];
  const O = PJ.obstacle;
  const gap = PJ.screen / T.perScreen;
  for (let y = clear.start; y < depth - clear.land; y += gap * between(rng, O.spacing)) {
    const side = nextFloat(rng) < 0.5 ? 'left' : 'right';
    let reach = Math.round(shaftWidth * between(rng, O.reach));
    // From the other side straight after one: leave a way down between the tips.
    const last = obstacles.at(-1);
    if (last && last.side !== side) reach = Math.min(reach, shaftWidth - O.passage - last.reach);
    obstacles.push({ y: Math.round(y), side, reach });
  }
  // Birds (gulls), each at its own depth in the shaft, leaving a way down.
  const count = Math.round(T.birds * opts.screens);
  const birds = placeBirds(rng, tier, { depth, fall, targetX, target }, obstacles, count);
  // Gusts, through the longest fall there could be.
  const gusts: Course['gusts'] = [];
  if (opts.gusts) {
    const last = depth / fall + PJ.gust.spareSec;
    const G = PJ.gust;
    for (let t = G.everySec * between(rng, [1 - G.jitter, 1 + G.jitter]); t < last;) {
      gusts.push({ at: Math.round(t * 100) / 100, dir: nextFloat(rng) < 0.5 ? 1 : -1 });
      t += G.everySec * between(rng, [1 - G.jitter, 1 + G.jitter]);
    }
  }
  return { depth, fall, targetX, target, obstacles, birds, birdCount: count, gusts };
}

/**
 * New birds for the next jump (57-minigame-changes.md, section 7): the same
 * kinds and count, placed again from the game's RNG with the same check that
 * leaves a way down. The branches, the target and the gusts stay.
 */
export function rebird(s: PileJumpState): PileJumpState {
  const rng: RngState = [...s.rng];
  const birds = placeBirds(rng, s.tier, s.course, s.course.obstacles, s.course.birdCount);
  return { ...s, rng, course: { ...s.course, birds } };
}

/**
 * The birds' clock: seconds into the fall. Before the jump it runs up to 0
 * (they fly their patterns while the hiker waits), and after a landing it
 * runs on.
 */
export function birdClock(s: Pick<PileJumpState, 'stage' | 'stageTime' | 'flown'>): number {
  if (s.stage === 'fall') return s.stageTime;
  if (s.stage === 'landed') return s.flown + s.stageTime;
  return s.stageTime - PJ.readySec;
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
    ...(opts.fall !== undefined ? { fall: opts.fall } : {}),
  });
  const hearts = Math.max(1, opts.hearts ?? PJ.hearts) + (opts.extraLives ?? 0);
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
    const at = birdAt(b, t);
    if (at.y + B.halfH < top || at.y - B.halfH > s.y) continue;
    if (right < at.x - B.halfW || left > at.x + B.halfW) continue;
    return { by: 'bird', knock: s.x < at.x ? -1 : 1 };
  }
  return null;
}

function fall(s: PileJumpState, dt: number, t: number): PileJumpState {
  const c = s.course;
  const S = PJ.steer;
  const vy = Math.min(c.fall, s.vy + PJ.gravity * dt);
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
      // The same cliff, new birds.
      return standing(rebird({ ...now, turns: next }));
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

/**
 * How far below the top of the view the camera keeps the hiker (53, section
 * 14, after the review): `camera.above` at Tier I's fall, down to
 * `camera.aboveFast` at Tier V's, so faster falls show more of what's coming.
 */
export function cameraAbove(fall: number): number {
  const { above, aboveFast } = PJ.camera;
  const slow = PJ.tiers[1].fall;
  const fast = PJ.tiers[5].fall;
  const u = fast > slow ? Math.max(0, Math.min(1, (fall - slow) / (fast - slow))) : 0;
  return above + (aboveFast - above) * u;
}
