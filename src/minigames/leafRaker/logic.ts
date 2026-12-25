/**
 * Leaf Raker (52-gallery-dodge-biome-games-and-muffin.md, section 4.2; one
 * rake for the party, 53-dec-7-fixes-games-and-dodge-weather.md, section
 * 15): a challenge, Autumn Hardwoods only.
 *
 * - **One playthrough for everyone** on a top-down lawn with leaves
 *   scattered on it and a tarp in a corner. The leaves are **colored by
 *   hiker** (the party colors), with some plain ones in the way. The raker
 *   is the first hiker in line (Claude's call).
 * - **Walking:** WASD or the arrows ([70] units a second); the Pad on a phone.
 * - **The rake** reaches a fixed [26] units from the hiker, the way the
 *   pointer is **from the screen's middle** (not from the hiker): walking
 *   with the mouse still keeps its angle. It turns quickly, not at once, so
 *   a fast swing can't skip a leaf. Leaves its head touches move with it as
 *   the hiker walks or the rake turns: the head pushes them out of its way,
 *   and carries those against its face sideways along with it (Claude's
 *   call: so a pile stays on the rake as it turns). Walking away from them
 *   leaves them be.
 * - **Pass:** each hiker needs the tier's number of their leaves on the
 *   tarp when time runs out ([30] s, plus [10] s a hiker); a leaf counts
 *   while its middle is on the tarp. Each hiker passes or fails on their own
 *   count, and the game ends early once everyone has enough.
 * - **By tier:** from Tier III gusts blow loose leaves a short way (not the
 *   ones against the rake, nor those on the tarp); from Tier IV the ones
 *   near the tarp's edge can blow off too.
 * - **Pass and play** (72-pass-and-play.md, sections 7.3 and 7.4): the clock
 *   is cut into the players' parts (`coop`). A player's hikers share one
 *   color, so their leaves count together against the sum of their goals
 *   (`teams`), and they pass or fail together. In a part the player's first
 *   hiker rakes and only their leaves are on the lawn (with the plain ones).
 *   At a part's end (or once that player has enough, skipping the rest of
 *   it) their count is kept (`banked`), their leaves go, the next player's
 *   come out where they were scattered, and the game stands still until the
 *   handoff's CONTINUE. The hiker, the rake and the plain leaves stay where
 *   they are.
 *
 * - **Online** (88-minigames-online.md, section 2): one yard for everyone,
 *   with more plain leaves in it for each player after the first, and a rake
 *   for each player at once (`rakes`), held by their first hiker. Everyone's
 *   leaves are out from the start and anyone can rake any of them. A player's
 *   hikers count together, as in pass and play.
 *
 * Pure and seeded. Scene units (320 × 240); a leaf's (x, y) is its middle,
 * the hiker's is their middle at hand height.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, pick, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { LEAF_KINDS, type LeafKind } from '../leafSearch/shapes';
import { cutPart, inPart, newRun, partIndexAt, teamsOf, type CoopRun, type Side } from '../coop';
import { passFailResult } from '../lineup';
import { seatsIn } from '../online';
import type { SharedRules } from '../shared';
import type { MinigameResult, Tier } from '../types';

const LR = BALANCE.minigames.leafRaker;
const ONLINE = BALANCE.online.minigames.leafRaker;

/** `play`: raking; `done`: the words at the end, before the results. */
export type Stage = 'play' | 'done';
/** Everyone has enough leaves on the tarp; time ran out first. */
export type Outcome = 'made' | 'short';

export interface Leaf {
  id: number;
  x: number;
  y: number;
  /** Drifting after a gust (units a second); 0 at rest. */
  vx: number;
  vy: number;
  kind: LeafKind;
  /** Its green (the lawn's leaves are lighter than the lawn). */
  shade: number;
  flip: boolean;
  /** The hiker whose leaf it is (in their color), or null for a plain one. */
  owner: string | null;
}

/** A gust: seconds into a turn, and the way it blows (radians, 0 is right). */
export interface Gust {
  at: number;
  angle: number;
}

/** The lawn: where the leaves start, and the gusts. */
export interface Lawn {
  leaves: readonly Leaf[];
  gusts: readonly Gust[];
}

/** Online: a player's rake, and the hiker holding it. */
export type OwnRake = Pick<
  LeafRakerState,
  'x' | 'y' | 'angle' | 'pointer' | 'walkX' | 'walkY' | 'drag' | 'touching' | 'catchAt'
>;

export interface LeafRakerState {
  tier: Tier;
  /** The party in line order; the first is the raker. */
  order: readonly string[];
  /** Each hiker's leaves to get on the tarp, and the clock. */
  goal: number;
  sec: number;
  timeLeft: number;
  lawn: Lawn;
  leaves: Leaf[];
  /** The hiker's middle, at hand height. */
  x: number;
  y: number;
  /** The way the rake points (radians, 0 is right, y down). */
  angle: number;
  /** Where the rake is pointed at (the mouse, or the last drag); null before any. */
  pointer: { x: number; y: number } | null;
  /** Walking: −1, 0 or 1 each way (held keys or Pad buttons). */
  walkX: -1 | 0 | 1;
  walkY: -1 | 0 | 1;
  /**
   * RAKE: DRAG on a phone (64-touch-reworks.md, section 8): the finger on the
   * lawn, or null. The rake points from the hiker toward it, and the hiker
   * walks to stand the rake's reach behind it.
   */
  drag: { x: number; y: number } | null;
  /** Whether leaves near the tarp's edge blow off in a gust (Tier IV and V). */
  edge: boolean;
  stage: Stage;
  /** Seconds in this stage; in `play`, seconds into the game. */
  stageTime: number;
  /** The next gust of `lawn.gusts`, and the last one that blew (for the screen and its sound). */
  nextGust: number;
  lastGust: Gust | null;
  /** Leaves against the rake's head now. */
  touching: number;
  /** When the rake last caught leaves (`time`; for its sound), or null. */
  catchAt: number | null;
  outcome: Outcome | null;
  /** Each hiker's leaves on the tarp when it ended. */
  final: Readonly<Record<string, number>> | null;
  time: number;
  over: boolean;
  /**
   * Pass and play (72, section 7.3): the players' parts of the clock (in
   * seconds gone, `sec - timeLeft`). A new part stands still until the
   * handoff's CONTINUE.
   */
  coop?: CoopRun;
  /** Pass and play (72, section 7.4), and online: each hiker's team, keyed by their player's first hiker. */
  teams?: Readonly<Record<string, string>>;
  /** Pass and play: the leaves on the tarp of the hikers whose part is over, as it ended. */
  banked?: Readonly<Record<string, number>>;
  /** Online: each player's rake, by seat (`x` to `drag`, `touching` and `catchAt` above aren't used), and who holds it. */
  rakes?: Readonly<Record<number, OwnRake>>;
  holders?: Readonly<Record<number, string>>;
  rng: RngState;
}

export interface LeafRakerOptions {
  tier: Tier;
  /** The testing tab's overrides (Auto when missing): each hiker's leaves, and the whole clock. */
  goal?: number;
  sec?: number;
  /** Gusts: Auto follows the tier; On at Tiers I and II uses Tier III's. */
  gusts?: 'auto' | 'on' | 'off';
  /** The tarp's edge: Auto follows the tier (from IV). */
  edge?: 'auto' | 'on' | 'off';
  /** Pass and play (72, section 7.3): each hiker's player; the clock is split between them. */
  coop?: Readonly<Record<string, Side>>;
  /** Online: each hiker's player's seat. */
  seats?: Readonly<Record<string, number>>;
}

/** Seconds between gusts: the tier's (from III), or the override's (0: none). */
export function gustEveryFor(tier: Tier, gusts: LeafRakerOptions['gusts'] = 'auto'): number {
  const own = LR.tiers[tier].gustEvery;
  if (gusts === 'off') return 0;
  if (gusts === 'on') return own > 0 ? own : LR.tiers[3].gustEvery;
  return own;
}

/** Whether leaves near the tarp's edge can blow off: the tier's (from IV), or the override's. */
export function edgeFor(tier: Tier, edge: LeafRakerOptions['edge'] = 'auto'): boolean {
  if (edge === 'on') return true;
  if (edge === 'off') return false;
  return LR.tiers[tier].edge;
}

/** The clock for a party: [30] s, plus [10] s a hiker. */
export const secFor = (hikers: number): number => LR.time.base + LR.time.perHiker * hikers;

/** Each hiker's leaves on the lawn for a goal: the goal and a few extra. */
export const leavesEach = (goal: number): number => goal + LR.extra;

// ── The tarp and the rake ─────────────────────────────────────────────────

const T = LR.tarp;

/** Whether a point is on the tarp. */
export const onTarp = (x: number, y: number): boolean =>
  x >= T.x && x <= T.x + T.w && y >= T.y && y <= T.y + T.h;

/** How far inside the tarp a point is (negative: off it). */
export const tarpDepth = (x: number, y: number): number =>
  Math.min(x - T.x, T.x + T.w - x, y - T.y, T.y + T.h - y);

/** A hiker's leaves on the tarp now (`null`: the plain ones). */
export const onTarpCount = (s: Pick<LeafRakerState, 'leaves'>, owner: string | null): number =>
  s.leaves.filter((l) => l.owner === owner && onTarp(l.x, l.y)).length;

type Counting = Pick<LeafRakerState, 'leaves' | 'order' | 'goal' | 'teams' | 'banked'>;

/** A hiker's leaves on the tarp now (in pass and play, as their part ended once it has). */
const ownCount = (s: Pick<LeafRakerState, 'leaves' | 'banked'>, id: string): number =>
  s.banked?.[id] ?? onTarpCount(s, id);

/** Each hiker's leaves on the tarp now, in line order. */
export function counts(
  s: Pick<LeafRakerState, 'leaves' | 'order' | 'banked'>,
): Record<string, number> {
  return Object.fromEntries(s.order.map((id) => [id, ownCount(s, id)]));
}

/** A hiker's team: their player's hikers in pass and play (72, section 7.4), else just them. */
export const teamOf = (s: Pick<LeafRakerState, 'order' | 'teams'>, id: string): string[] =>
  s.teams ? s.order.filter((h) => s.teams![h] === s.teams![id]) : [id];

/** A hiker's team's leaves on the tarp, all together. */
export const teamCount = (s: Counting, id: string): number =>
  teamOf(s, id).reduce((n, h) => n + ownCount(s, h), 0);

/** A hiker's goal: their team's, the sum of each hiker's (72, section 7.4). */
export const goalOf = (s: Pick<LeafRakerState, 'order' | 'teams' | 'goal'>, id: string): number =>
  s.goal * teamOf(s, id).length;

/** The party's leaves that count on the tarp: each hiker's (each team's), up to their goal. */
export const partyCount = (s: Counting): number =>
  s.order
    .filter((id) => !s.teams || s.teams[id] === id)
    .reduce((n, id) => n + Math.min(goalOf(s, id), teamCount(s, id)), 0);

/** Whether a hiker (with their team, in pass and play) still needs leaves on the tarp. */
export const needs = (s: Counting, id: string): boolean => teamCount(s, id) < goalOf(s, id);

/** The tarp's middle. */
export const TARP_MIDDLE = { x: T.x + T.w / 2, y: T.y + T.h / 2 } as const;

/** The rake's head: its middle, the way it faces (`nx`, `ny`) and along it (`tx`, `ty`). */
export interface Head {
  cx: number;
  cy: number;
  nx: number;
  ny: number;
  tx: number;
  ty: number;
}

/**
 * The rake's way for a pointer: from the screen's middle to it (53, section
 * 15), or null when it's too near the middle to tell.
 */
export function aimAngle(p: { x: number; y: number }): number | null {
  const dx = p.x - LR.middle.x;
  const dy = p.y - LR.middle.y;
  return Math.hypot(dx, dy) >= LR.minAim ? Math.atan2(dy, dx) : null;
}

/** A point the pointer can be at to aim the rake `angle` (`far` from the middle). */
export const pointerFor = (angle: number, far: number): { x: number; y: number } => ({
  x: LR.middle.x + Math.cos(angle) * far,
  y: LR.middle.y + Math.sin(angle) * far,
});

export function headOf(s: Pick<LeafRakerState, 'x' | 'y' | 'angle'>): Head {
  const nx = Math.cos(s.angle);
  const ny = Math.sin(s.angle);
  return { cx: s.x + LR.reach * nx, cy: s.y + LR.reach * ny, nx, ny, tx: -ny, ty: nx };
}

/** A leaf touches the head within this of its middle line. */
export const CONTACT = LR.head.thick / 2 + LR.leafR;

/** The nearest point of the head to (x, y): how far along it (`t`, unclamped too) and how far away. */
export function nearHead(
  h: Head,
  x: number,
  y: number,
): { t: number; raw: number; qx: number; qy: number; dist: number } {
  const raw = (x - h.cx) * h.tx + (y - h.cy) * h.ty;
  const t = Math.max(-LR.head.half, Math.min(LR.head.half, raw));
  const qx = h.cx + t * h.tx;
  const qy = h.cy + t * h.ty;
  return { t, raw, qx, qy, dist: Math.hypot(x - qx, y - qy) };
}

/** Whether a leaf is against the head's face (not off its ends). */
export function against(h: Head, l: Pick<Leaf, 'x' | 'y'>): boolean {
  const n = nearHead(h, l.x, l.y);
  return Math.abs(n.raw) <= LR.head.half && n.dist <= CONTACT + LR.grip;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** An angle from −π to π. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

// ── A new game ─────────────────────────────────────────────────────────────

/**
 * The lawn: each hiker's leaves (their goal and a few extra) and the tier's
 * plain ones, mixed and scattered off the tarp and away from the start; and
 * the gusts.
 */
export function newLawn(
  rng: RngState,
  order: readonly string[],
  goal: number,
  plain: number,
  sec: number,
  gustEvery: number,
): Lawn {
  const S = LR.scatter;
  const A = LR.lawn;
  const leaves: Leaf[] = [];
  const owners: (string | null)[] = shuffle(rng, [
    ...order.flatMap((id) => Array.from({ length: leavesEach(goal) }, () => id)),
    ...Array.from({ length: plain }, () => null),
  ]);
  const clear = (x: number, y: number) =>
    !(
      x > T.x - S.tarpGap &&
      x < T.x + T.w + S.tarpGap &&
      y > T.y - S.tarpGap &&
      y < T.y + T.h + S.tarpGap
    ) && Math.hypot(x - LR.start.x, y - LR.start.y) >= S.startGap;
  const somewhere = () => ({
    x: A.left + S.edge + nextFloat(rng) * (A.right - A.left - 2 * S.edge),
    y: A.top + S.edge + nextFloat(rng) * (A.bottom - A.top - 2 * S.edge),
  });
  for (const [k, owner] of owners.entries()) {
    let { x, y } = somewhere();
    for (let tries = 0; tries < S.tries; tries++) {
      if (clear(x, y) && leaves.every((l) => Math.hypot(l.x - x, l.y - y) >= S.spacing)) break;
      ({ x, y } = somewhere());
    }
    // Out of tries: still somewhere clear of the tarp and the start.
    while (!clear(x, y)) ({ x, y } = somewhere());
    leaves.push({
      id: k,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      vx: 0,
      vy: 0,
      kind: pick(rng, LEAF_KINDS),
      shade: int(rng, 6, 9),
      flip: nextFloat(rng) < 0.5,
      owner,
    });
  }
  const gusts: Gust[] = [];
  if (gustEvery > 0) {
    for (let at = gustEvery; at < sec; at += gustEvery)
      gusts.push({ at, angle: Math.round((nextFloat(rng) * 2 - 1) * Math.PI * 100) / 100 });
  }
  return { leaves, gusts };
}

/** The rake's start: toward the tarp. */
const START_ANGLE = Math.atan2(TARP_MIDDLE.y - LR.start.y, TARP_MIDDLE.x - LR.start.x);

export function newLeafRaker(
  opts: LeafRakerOptions,
  order: readonly string[],
  seed: number,
): LeafRakerState {
  const rng = seedRng(seed);
  const tier = opts.tier;
  const goal = Math.max(1, Math.round(opts.goal ?? LR.tiers[tier].goal));
  const sec = Math.max(1, opts.sec ?? secFor(order.length));
  const all = opts.seats ? seatsIn(opts.seats) : [0];
  const plain = Math.round(LR.tiers[tier].plain * (1 + ONLINE.morePlain * (all.length - 1)));
  const lawn = newLawn(rng, order, goal, plain, sec, gustEveryFor(tier, opts.gusts));
  // Pass and play: only the first part's player's leaves (and the plain ones) are out.
  const run = opts.coop ? newRun(opts.coop, sec, order) : undefined;
  const out = (l: Leaf) => l.owner === null || inPart(run, l.owner);
  const s: LeafRakerState = {
    tier,
    order,
    goal,
    sec,
    timeLeft: sec,
    lawn,
    leaves: lawn.leaves.filter(out).map((l) => ({ ...l })),
    x: LR.start.x,
    y: LR.start.y,
    angle: START_ANGLE,
    pointer: null,
    walkX: 0,
    walkY: 0,
    drag: null,
    edge: edgeFor(tier, opts.edge),
    stage: 'play',
    stageTime: 0,
    nextGust: 0,
    lastGust: null,
    touching: 0,
    catchAt: null,
    outcome: null,
    final: null,
    time: 0,
    over: false,
    ...(run && opts.coop ? { coop: run, teams: teamsOf(order, opts.coop), banked: {} } : {}),
    rng,
  };
  if (!opts.seats) return s;
  const first = (seat: number) => order.find((id) => opts.seats![id] === seat)!;
  return {
    ...s,
    teams: teamsOf(order, opts.seats),
    // They start side by side.
    rakes: Object.fromEntries(
      all.map((seat, k) => [
        seat,
        { ...ownOf(s), x: LR.start.x + (k - (all.length - 1) / 2) * ONLINE.apart },
      ]),
    ),
    holders: Object.fromEntries(all.map((seat) => [seat, first(seat)])),
  };
}

/** A player's own part of a game. */
const ownOf = (s: LeafRakerState): OwnRake => ({
  x: s.x,
  y: s.y,
  angle: s.angle,
  pointer: s.pointer,
  walkX: s.walkX,
  walkY: s.walkY,
  drag: s.drag,
  touching: s.touching,
  catchAt: s.catchAt,
});

/** The game as one player sees it: online, with their own rake. */
export const viewOf = (s: LeafRakerState, seat: number): LeafRakerState => ({
  ...s,
  ...s.rakes?.[seat],
});

/** Every rake on the lawn: online one for each player, in seat order. */
const everyRake = (s: LeafRakerState): readonly OwnRake[] =>
  s.rakes ? Object.values(s.rakes) : [s];

/** The raker: the first hiker in line (in pass and play, the part's player's first). */
export const raker = (s: Pick<LeafRakerState, 'order' | 'coop'>): string | undefined =>
  s.order.find((id) => inPart(s.coop, id));

// ── Input ─────────────────────────────────────────────────────────────────

const sign = (v: number): -1 | 0 | 1 => (v > 0 ? 1 : v < 0 ? -1 : 0);

/** Walk this way (held keys or Pad buttons): −1, 0 or 1 across and down. */
export function walk(s: LeafRakerState, dx: number, dy: number): LeafRakerState {
  const x = sign(dx);
  const y = sign(dy);
  return x === s.walkX && y === s.walkY ? s : { ...s, walkX: x, walkY: y };
}

/** The pointer is at (x, y): the mouse, or a drag on a phone. The rake points its way from the middle. */
export function aimAt(s: LeafRakerState, x: number, y: number): LeafRakerState {
  if (s.pointer && s.pointer.x === x && s.pointer.y === y) return s;
  return { ...s, pointer: { x, y } };
}

/**
 * DRAG (64-touch-reworks.md, section 8): a finger on the lawn at (x, y), or
 * let go (null): the hiker stops where they are and the rake stays as it
 * was.
 */
export function dragTo(s: LeafRakerState, p: { x: number; y: number } | null): LeafRakerState {
  if (p === null) return s.drag === null ? s : { ...s, drag: null };
  if (s.drag && s.drag.x === p.x && s.drag.y === p.y) return s;
  return { ...s, drag: { x: p.x, y: p.y } };
}

// ── The physics ───────────────────────────────────────────────────────────

/**
 * DRAG (64, section 8): where the hiker walks to, at `walk` [70], to stand
 * the rake's `reach` [26] behind the finger, so the head ends up under it;
 * within that reach they stand. And the rake's way from the hiker to the
 * finger (null right by the hiker, where it means nothing).
 */
export function dragStep(
  s: Pick<LeafRakerState, 'x' | 'y'>,
  finger: { x: number; y: number },
  h: number,
): { x: number; y: number; angle: number | null } {
  const dx = finger.x - s.x;
  const dy = finger.y - s.y;
  const d = Math.hypot(dx, dy);
  const go = Math.min(LR.walk * h, d - LR.reach);
  const B = LR.hikerBox;
  const x = go > 0 ? clamp(s.x + (dx / d) * go, B.left, B.right) : s.x;
  const y = go > 0 ? clamp(s.y + (dy / d) * go, B.top, B.bottom) : s.y;
  const ax = finger.x - x;
  const ay = finger.y - y;
  return { x, y, angle: Math.hypot(ax, ay) >= LR.minAim ? Math.atan2(ay, ax) : null };
}

/**
 * One short step: the hiker walks, the rake turns, the head moves the leaves
 * it touches. (Online the leaves only drift in the last rake's step, so once.)
 */
function step(s: LeafRakerState, leaves: Leaf[], h: number, drifts = true): LeafRakerState {
  // The hiker walks (diagonals no faster); with a finger down (DRAG), toward it.
  let x = s.x;
  let y = s.y;
  const len = Math.hypot(s.walkX, s.walkY);
  const dragged = s.drag ? dragStep(s, s.drag, h) : null;
  if (dragged) {
    x = dragged.x;
    y = dragged.y;
  } else if (len > 0) {
    const B = LR.hikerBox;
    x = clamp(x + (LR.walk * s.walkX * h) / len, B.left, B.right);
    y = clamp(y + (LR.walk * s.walkY * h) / len, B.top, B.bottom);
  }
  // The rake turns toward the pointer's way from the middle (DRAG: from the
  // hiker to the finger), quickly but not at once.
  let angle = s.angle;
  const want = dragged ? dragged.angle : s.pointer ? aimAngle(s.pointer) : null;
  if (want !== null) {
    const turn = wrap(want - angle);
    const most = LR.turnRate * h;
    angle = wrap(angle + clamp(turn, -most, most));
  }
  const h0 = headOf(s);
  const h1 = headOf({ x, y, angle });
  const A = LR.lawn;
  const drag = Math.exp(-LR.gust.drag * h);
  let touching = 0;
  for (let k = 0; k < leaves.length; k++) {
    const l0 = leaves[k]!;
    let lx = l0.x;
    let ly = l0.y;
    let vx = l0.vx;
    let vy = l0.vy;
    const n0 = nearHead(h0, lx, ly);
    // Against the face: carried along it as the head moves (unless it's pulling away).
    // Not a leaf on the tarp: turning the rake to go for the next one leaves it there.
    if (Math.abs(n0.raw) <= LR.head.half && n0.dist <= CONTACT + LR.grip && !onTarp(lx, ly)) {
      const q1x = h1.cx + n0.t * h1.tx;
      const q1y = h1.cy + n0.t * h1.ty;
      const mx = q1x - n0.qx;
      const my = q1y - n0.qy;
      const moved = Math.hypot(mx, my);
      const side = (lx - n0.qx) * h0.nx + (ly - n0.qy) * h0.ny >= 0 ? 1 : -1;
      const into = (mx * h0.nx + my * h0.ny) * side;
      if (moved > 0 && into >= -LR.carrySlack * moved) {
        const along = mx * h0.tx + my * h0.ty;
        lx += along * h0.tx;
        ly += along * h0.ty;
        vx = 0;
        vy = 0;
      }
    }
    // Pushed out of the head's way.
    const n1 = nearHead(h1, lx, ly);
    if (n1.dist < CONTACT) {
      let ux: number;
      let uy: number;
      if (n1.dist > 1e-6) {
        ux = (lx - n1.qx) / n1.dist;
        uy = (ly - n1.qy) / n1.dist;
      } else {
        const side = (l0.x - h0.cx) * h0.nx + (l0.y - h0.cy) * h0.ny >= 0 ? 1 : -1;
        ux = side * h1.nx;
        uy = side * h1.ny;
      }
      lx = n1.qx + ux * CONTACT;
      ly = n1.qy + uy * CONTACT;
      vx = 0;
      vy = 0;
    }
    // Drifting after a gust.
    if (drifts && (vx !== 0 || vy !== 0)) {
      lx += vx * h;
      ly += vy * h;
      vx *= drag;
      vy *= drag;
      if (Math.hypot(vx, vy) < LR.gust.stopSpeed) {
        vx = 0;
        vy = 0;
      }
    }
    lx = clamp(lx, A.left, A.right);
    ly = clamp(ly, A.top, A.bottom);
    if (lx !== l0.x || ly !== l0.y || vx !== l0.vx || vy !== l0.vy)
      leaves[k] = { ...l0, x: lx, y: ly, vx, vy };
    if (against(h1, leaves[k]!)) touching += 1;
  }
  return { ...s, x, y, angle, touching };
}

/** One short step of every player's rake. */
function stepAll(s: LeafRakerState, leaves: Leaf[], h: number): LeafRakerState {
  if (!s.rakes) return step(s, leaves, h);
  const seats = Object.keys(s.rakes).map(Number);
  const rakes: Record<number, OwnRake> = {};
  for (const [k, seat] of seats.entries())
    rakes[seat] = ownOf(step(viewOf(s, seat), leaves, h, k === seats.length - 1));
  return { ...s, rakes };
}

/** Whether a gust moves this leaf: not against a rake, and off the tarp (or near its edge, from Tier IV). */
function loose(s: LeafRakerState, heads: readonly Head[], l: Leaf): boolean {
  if (heads.some((h) => against(h, l))) return false;
  if (!onTarp(l.x, l.y)) return true;
  return s.edge && tarpDepth(l.x, l.y) < LR.edgeBand;
}

/** A gust: each loose leaf starts drifting a short way, about the gust's way. */
function blow(s: LeafRakerState, leaves: Leaf[], g: Gust): LeafRakerState {
  const rng = [...s.rng] as RngState;
  const heads = everyRake(s).map(headOf);
  const G = LR.gust;
  for (let k = 0; k < leaves.length; k++) {
    const l = leaves[k]!;
    if (!loose(s, heads, l)) continue;
    const a = g.angle + (nextFloat(rng) * 2 - 1) * G.spread;
    const dist = G.dist[0] + nextFloat(rng) * (G.dist[1] - G.dist[0]);
    // Slowing at `drag`, a leaf drifts its speed ÷ `drag`.
    leaves[k] = { ...l, vx: Math.cos(a) * dist * G.drag, vy: Math.sin(a) * dist * G.drag };
  }
  return { ...s, rng, lastGust: g };
}

function finish(s: LeafRakerState, outcome: Outcome): LeafRakerState {
  const still = { walkX: 0, walkY: 0, drag: null } as const;
  return {
    ...s,
    stage: 'done',
    stageTime: 0,
    ...still,
    ...(s.rakes
      ? {
          rakes: Object.fromEntries(
            Object.entries(s.rakes).map(([seat, r]) => [seat, { ...r, ...still }]),
          ),
        }
      : {}),
    outcome,
    final: counts(s),
  };
}

/** How far into the clock it is (the parts' measure). */
const gone = (s: Pick<LeafRakerState, 'sec' | 'timeLeft'>) => s.sec - s.timeLeft;

/**
 * Pass and play: part `at` starts. The last part's hikers keep their count,
 * their leaves go and the new player's come out where they were scattered;
 * the new player's first hiker takes the rake where it is, and the game
 * stands still for the handoff.
 */
function startPart(s: LeafRakerState, at: number): LeafRakerState {
  if (!s.coop) return s;
  const was = s.coop;
  const coop: CoopRun = { ...was, at, wait: true };
  const banked = { ...s.banked };
  for (const id of s.order) if (inPart(was, id)) banked[id] = onTarpCount(s, id);
  const theirs = (l: Leaf) => l.owner !== null && inPart(coop, l.owner);
  return {
    ...s,
    coop,
    banked,
    leaves: [
      ...s.leaves.filter((l) => l.owner === null),
      ...s.lawn.leaves.filter(theirs).map((l) => ({ ...l })),
    ],
    walkX: 0,
    walkY: 0,
    drag: null,
    touching: 0,
  };
}

/**
 * The part's player has enough: in pass and play the rest of their part is
 * skipped (the clock is that much shorter) and the next part starts; after
 * the last part (or without pass and play), the game ends.
 */
function enough(s: LeafRakerState): LeafRakerState {
  const run = s.coop;
  if (!run || run.at >= run.parts.length - 1) return finish(s, 'made');
  const { run: cut, by } = cutPart(run, gone(s));
  return startPart({ ...s, coop: cut, sec: s.sec - by, timeLeft: s.timeLeft - by }, run.at + 1);
}

function rake(s0: LeafRakerState, dt: number): LeafRakerState {
  const leaves = [...s0.leaves];
  const n = Math.max(1, Math.ceil(dt / LR.maxStep - 1e-9));
  const h = dt / n;
  let s = s0;
  for (let k = 0; k < n; k++) {
    s = stepAll(s, leaves, h);
    const t = s.stageTime + h;
    s = { ...s, stageTime: t };
    const g = s.lawn.gusts[s.nextGust];
    if (g && t >= g.at) s = { ...blow(s, leaves, g), nextGust: s.nextGust + 1 };
  }
  // The rake catching leaves (for its sound), not too often.
  const caught = (was: OwnRake, now: OwnRake) =>
    was.touching === 0 &&
    now.touching > 0 &&
    (now.catchAt === null || s.time - now.catchAt >= LR.catchGapSec);
  if (s.rakes) {
    const rakes = Object.entries(s.rakes).map(([seat, r]) => [
      seat,
      caught(s0.rakes![Number(seat)]!, r) ? { ...r, catchAt: s.time } : r,
    ]);
    s = { ...s, leaves, rakes: Object.fromEntries(rakes) as Record<number, OwnRake> };
  } else s = { ...s, leaves, ...(caught(s0, s) ? { catchAt: s.time } : {}) };
  // (In pass and play, the part's player's hikers.)
  if (s.order.every((id) => !inPart(s.coop, id) || !needs(s, id))) return enough(s);
  const timeLeft = Math.max(0, s.timeLeft - dt);
  if (timeLeft <= 0) return finish({ ...s, timeLeft }, 'short');
  // Pass and play: a new part starts (and stands still for the handoff).
  if (s.coop) {
    const at = partIndexAt(s.coop.parts, s.sec - timeLeft);
    if (at > s.coop.at) return startPart({ ...s, timeLeft }, at);
  }
  return { ...s, timeLeft };
}

export function tick(s: LeafRakerState, dt: number): LeafRakerState {
  // Pass and play: still while the device passes.
  if (s.over || s.coop?.wait) return s;
  const time = s.time + dt;
  if (s.stage === 'play') return rake({ ...s, time }, dt);
  const t = s.stageTime + dt;
  return { ...s, time, stageTime: t, ...(t >= LR.doneSec ? { over: true } : {}) };
}

/**
 * Whether a hiker made it: enough of their leaves on the tarp at the end (or
 * now). In pass and play, their team's leaves against their team's goal.
 */
export const made = (s: LeafRakerState, id: string): boolean =>
  teamOf(s, id).reduce((n, h) => n + (s.final?.[h] ?? ownCount(s, h)), 0) >= goalOf(s, id);

/**
 * Each hiker on their own count: enough of their leaves on the tarp passes,
 * fewer fails (in pass and play, a player's hikers together).
 */
export function result(s: LeafRakerState): MinigameResult {
  return passFailResult(s.order, (id) => made(s, id));
}

/** What a player can do with their rake (88, section 2): walk, point it, or drag it (a phone's finger, or none). */
export type LeafRakerAct =
  | { walk: readonly [number, number] }
  | { aim: { x: number; y: number } }
  | { drag: { x: number; y: number } | null };

const did = (s: LeafRakerState, a: LeafRakerAct): LeafRakerState => {
  if ('walk' in a) return walk(s, a.walk[0], a.walk[1]);
  if ('aim' in a) return aimAt(s, a.aim.x, a.aim.y);
  return dragTo(s, a.drag);
};

export const LEAF_RAKER_RULES: SharedRules<LeafRakerState, LeafRakerAct> = {
  sec: 1 / 120,
  step: tick,
  act: (s, a, seat) => {
    if (!s.rakes) return did(s, a);
    if (!s.rakes[seat] || s.stage !== 'play') return s;
    const v = viewOf(s, seat);
    const next = did(v, a);
    return next === v ? s : { ...s, rakes: { ...s.rakes, [seat]: ownOf(next) } };
  },
  over: (s) => s.over,
};
