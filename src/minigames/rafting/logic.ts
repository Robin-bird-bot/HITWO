/**
 * Rafting (docs/design/17-minigames-lanes.md, section 3), overhauled on Dec 8
 * (57-minigame-changes.md, section 8): the whole party in one raft, heading
 * upriver to the dock. Pure and seeded, in small steps.
 *
 * - **Paddle strokes** (Dec 9, 58-hikers-unlocks-and-crafters.md, section
 *   20): each press of A or D (← or →), or a tap on a side, is a stroke that
 *   adds [45] a second of sideways speed that way (up to [150]); holding a
 *   key is one stroke. The raft keeps going: its speed fades only slowly
 *   ([0.35] a second), so to stop or turn, stroke the other way. The current
 *   nudges it toward the middle ([8] a second²). A bank stops it.
 * - **The river comes down** at the tier's pace ([90–130] a second) over a
 *   course of [2200–3600], [1.4–2.6] things every 100.
 * - **Things on the river**, in rows; every row leaves a way through at
 *   least [44] wide, reachable from the last row's way at the raft's speed:
 *   - **Rocks** (big ones [2]× wide from Tier IV) and **drifting logs**
 *     (Tier I), **low branches** from a bank (Tier II): a hit costs a life.
 *   - **Whirlpools** (Tier III) pull the raft toward their middle; the
 *     middle costs a life and spits the raft out the far side.
 *   - **Waterfall chutes** (Tier IV): a shelf of rocks across the river with
 *     [2] gaps (one at Tier V). The rocks cost a life; a gap is a splash.
 * - **Rapids** don't cost a life: the pace goes up for the rest of the run,
 *   and strokes are [30%] weaker while in them.
 * - **Lives:** one per hiker, lost in line order (Prepare's spare lives and
 *   the sturdier raft first), then [1] s of safety.
 * - **The dock:** reaching it with any life left, everyone passes; with
 *   none left, everyone fails (the everyone-fails rule).
 * - **Pass and play** (72-pass-and-play.md, section 7.3): the river is cut
 *   into the players' parts by distance (`coop`). In a part a hit costs only
 *   that player's hikers' lives; at its end the game stands still until the
 *   handoff's CONTINUE. The dock stays the party's: a player with nobody
 *   left hands the raft to the other player (if they have a life left) from
 *   there to the dock.
 * - **Online** (88-minigames-online.md, section 2): everyone's in the one
 *   raft, and each player has a paddle on one side of it (`paddles`). A
 *   paddle pushes the raft away from its side, so strokes on both sides at
 *   once cancel out, and going the other way is another player's to do.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng, weightedPick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { inPart, newRun, partIndexAt, sideNow, sideOf, type CoopRun, type Side } from '../coop';
import { passingResult } from '../passing';
import type { SharedRules } from '../shared';
import type { MinigameResult, Tier } from '../types';

const R = BALANCE.minigames.rafting;
const [LEFT, RIGHT]: readonly [number, number] = R.river;
const MID = (LEFT + RIGHT) / 2;
const WIDTH = RIGHT - LEFT;

export type { Tier };
export type RockSize = 's' | 'm' | 'l';
export type ThingKind = 'rock' | 'rapids' | 'log' | 'branch' | 'whirlpool' | 'chute';
/** The kinds a row can be (rapids lie between rows). */
export type RowKind = 'rocks' | 'log' | 'branch' | 'whirlpool' | 'chute';
export const ROW_KINDS: readonly RowKind[] = ['rocks', 'log', 'branch', 'whirlpool', 'chute'];

/**
 * The things' heights on the river, the art's (`rafting_mock.py`): a log's
 * trunk, a branch's leaves and their band, a chute's shelf of rocks, and the
 * rapids' rows of chevrons.
 */
export const HEIGHT = { log: 7, branch: 12, chute: 10, rapids: 22 } as const;

/** Something on the river. */
export interface RaftThing {
  kind: ThingKind;
  /** Where on the course its middle is. */
  at: number;
  /**
   * Its middle across the river (scene x), and how wide it is. A log's `x`
   * is where it is as it reaches the raft's line; it drifts there.
   */
  x: number;
  w: number;
  /** The row it belongs to (rapids: −1). */
  row: number;
  /** Rocks. */
  size?: RockSize;
  /** Logs: drifting across, units a second (they bounce off the banks). */
  vx?: number;
  /** Whirlpools. */
  r?: number;
  /** Branches: the bank they reach out from, and how far over the river. */
  side?: 'left' | 'right';
  reach?: number;
  /** Chutes: the gaps in the shelf, scene x from–to. */
  gaps?: readonly (readonly [number, number])[];
  /** Hit, passed through (a chute's gap), or spent (a whirlpool that spat the raft out). */
  done?: true;
  /** A whirlpool that has started pulling (once, for its sound). */
  pulled?: true;
}

export interface RaftingState {
  tier: Tier;
  order: string[];
  /** Hikers whose life is gone, in the order they lost it (line order). */
  lost: string[];
  /** Prepare: spare lives by hiker (+1 LIFE), and a sturdier raft whose first hit doesn't count. */
  spare: Record<string, number>;
  sturdy: boolean;
  /** The raft: across the river (scene x) and its speed that way (kept between frames). */
  x: number;
  vx: number;
  /** Paddle strokes so far, for the paddle's sound. */
  strokes: number;
  /** The last stroke: the way it pushed (−1 left, 1 right) and when, for the paddle's dip. */
  lastStroke: { dir: -1 | 1; at: number } | null;
  /** How far the raft has come, out of the whole distance, and its pace now. */
  traveled: number;
  distance: number;
  pace: number;
  startPace: number;
  things: RaftThing[];
  safeFor: number;
  lastHit?: { hikerId: string; at: number };
  /** Every hit (the sturdy raft's too), for its sound: what it hit and when. */
  bump?: { kind: ThingKind; at: number };
  /** The last splash through a chute's gap (the raft drops a little). */
  splashAt: number;
  /** Whether the raft is in rapids now (strokes are weaker). */
  inRapids: boolean;
  time: number;
  over: boolean;
  /**
   * Pass and play (72-pass-and-play.md, section 7.3): the players' parts of
   * the distance. In a part a hit costs only that player's hikers; a new part
   * stands still until the handoff's CONTINUE.
   */
  coop?: CoopRun;
  /** Online: each player's paddle, by seat. */
  paddles?: Readonly<Record<number, Paddle>>;
  rng: RngState;
}

/** Online: a player's paddle. */
export interface Paddle {
  /** The side of the raft it's on (−1 left, 1 right; 0: a player on their own has both). */
  side: -1 | 0 | 1;
  /** When it last went in, for its dip. */
  at?: number;
}

/**
 * Whose paddle is on which side, in seat order: left, right, right, left (so
 * with 3 players, the first has the left side to themselves).
 */
const SIDES = [-1, 1, 1, -1] as const;
function dealPaddles(
  order: readonly string[],
  seats: Readonly<Record<string, number>>,
): Record<number, Paddle> {
  const players = [...new Set(order.map((id) => seats[id] ?? 0))].sort((a, b) => a - b);
  return Object.fromEntries(
    players.map((seat, k) => [
      seat,
      { side: players.length > 1 ? SIDES[k % SIDES.length]! : (0 as const) },
    ]),
  );
}

export interface RaftingOptions {
  tier: Tier;
  /** The testing tab's override: "auto" uses the tier's. */
  distance?: 'auto' | number;
  /** The testing tab's "On the river": only this kind of row (any tier). */
  only?: RowKind;
  /**
   * Prepare (20-challenge-popup.md, section 7): extra lives by hiker, the
   * share slower the river goes, and a sturdier raft.
   */
  extraLives?: Readonly<Record<string, number>>;
  slower?: number;
  sturdy?: boolean;
  /** Pass and play (72, section 7.3): each hiker's player; the distance is split between them. */
  coop?: Readonly<Record<string, Side>>;
  /** Online: each hiker's player's seat. */
  seats?: Readonly<Record<string, number>>;
}

/** The kinds of row a tier has, each with how often it comes (or just one, from the testing tab). */
export function rowKindsAt(tier: Tier, only?: RowKind): RowKind[] {
  if (only) return [only];
  const from: Readonly<Record<RowKind, number>> = {
    rocks: 1,
    log: R.logs.from,
    branch: R.branches.from,
    whirlpool: R.whirlpools.from,
    chute: R.chutes.from,
  };
  return ROW_KINDS.filter((k) => tier >= from[k]);
}

const between = (rng: RngState, lo: number, hi: number) => lo + nextFloat(rng) * (hi - lo);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const rockR = (size: RockSize) => R.rocks.r[size];
/** How far a rock may sit up or down its row (a small rock's radius). */
const NUDGE = R.rocks.r.s;

/** A rock's half height (its radius); its half width is `w / 2` (twice that for a big one from Tier IV). */
export const rockHalfH = (th: RaftThing): number => rockR(th.size ?? 'm');

/** A free stretch across the river, scene x from–to. */
export type Span = readonly [number, number];

/**
 * How far across the raft can get in `sec` from a standstill, stroking as
 * fast as the bot ([6] strokes a second of [45] each): full speed after its
 * run-up (`max / accel`), on average half speed during it.
 */
export function reachIn(sec: number): number {
  const S = R.stroke;
  const runUp = S.max / (S.push * R.botStrokesPerSec);
  return S.max * Math.max(0, sec - runUp / 2);
}

/** Where a log is across the river when it's `gap` units up the course from the raft (it bounces off the banks). */
export function logXAt(th: RaftThing, gap: number, startPace: number): number {
  const lo = LEFT + th.w / 2;
  const hi = RIGHT - th.w / 2;
  const span = hi - lo;
  if (span <= 0) return th.x;
  // Back in time from where it reaches the raft's line, folded between the banks.
  const raw = th.x - lo - (th.vx ?? 0) * (gap / startPace);
  const m = ((raw % (2 * span)) + 2 * span) % (2 * span);
  return lo + (m <= span ? m : 2 * span - m);
}

/** A log's x now. */
export const logX = (s: RaftingState, th: RaftThing): number =>
  logXAt(th, th.at - s.traveled, s.startPace);

/**
 * How far a log can drift while the raft passes it: the stretch of course
 * where the two overlap, at the run's starting pace.
 */
export const logSweep = (th: RaftThing, startPace: number): number =>
  (Math.abs(th.vx ?? 0) * (R.raft.hitH + HEIGHT.log)) / 2 / startPace;

/**
 * The stretches of river a thing blocks at its row (where it is as it
 * reaches the raft's line). Rapids block nothing; a chute blocks all but its
 * gaps; a whirlpool blocks the pool itself.
 */
export function blocks(th: RaftThing, startPace: number): Span[] {
  switch (th.kind) {
    case 'rapids':
      return [];
    case 'chute': {
      const gaps = [...(th.gaps ?? [])].sort((a, b) => a[0] - b[0]);
      const out: Span[] = [];
      let from = LEFT;
      for (const [g0, g1] of gaps) {
        if (g0 > from) out.push([from, g0]);
        from = Math.max(from, g1);
      }
      if (from < RIGHT) out.push([from, RIGHT]);
      return out;
    }
    case 'branch':
      return th.side === 'left'
        ? [[LEFT, LEFT + (th.reach ?? 0)]]
        : [[RIGHT - (th.reach ?? 0), RIGHT]];
    case 'log': {
      const m = logSweep(th, startPace);
      return [[th.x - th.w / 2 - m, th.x + th.w / 2 + m]];
    }
    case 'whirlpool':
      return [[th.x - (th.r ?? 0), th.x + (th.r ?? 0)]];
    default:
      return [[th.x - th.w / 2, th.x + th.w / 2]];
  }
}

/** The free stretches of river left between blocked ones. */
export function freeSpans(blocked: readonly Span[]): Span[] {
  const sorted = [...blocked].sort((a, b) => a[0] - b[0]);
  const out: Span[] = [];
  let from = LEFT;
  for (const [a, b] of sorted) {
    if (a > from) out.push([from, Math.min(a, RIGHT)]);
    from = Math.max(from, b);
    if (from >= RIGHT) break;
  }
  if (from < RIGHT) out.push([from, RIGHT]);
  return out.filter(([a, b]) => b > a);
}

/** A row being built: its things and the way left through it. */
interface Row {
  things: RaftThing[];
  way: Span;
}

/**
 * Rocks filling the river outside the way: 1–3 of them (one of the sizes,
 * a big one twice as wide from Tier IV), never into the way.
 */
function rocksOutside(
  rng: RngState,
  tier: Tier,
  at: number,
  row: number,
  way: Span,
  count: number,
): RaftThing[] {
  const free: [number, number][] = [
    [LEFT, way[0]],
    [way[1], RIGHT],
  ];
  const out: RaftThing[] = [];
  for (let k = 0; k < count; k++) {
    const size: RockSize = (['s', 'm', 'l'] as const)[int(rng, 0, 2)]!;
    const big = size === 'l' && tier >= R.rocks.bigFrom;
    const w = rockR(size) * 2 * (big ? R.rocks.bigWide : 1);
    const room = free.filter(([a, b]) => b - a >= w);
    if (!room.length) break;
    const span = room[int(rng, 0, room.length - 1)]!;
    const x = between(rng, span[0] + w / 2, span[1] - w / 2);
    // What's left of that stretch, either side of the rock.
    free.splice(free.indexOf(span), 1, [span[0], x - w / 2], [x + w / 2, span[1]]);
    // A little up or down the row, so rows don't look ruled.
    const nudge = between(rng, -1, 1) * NUDGE;
    out.push({ kind: 'rock', size, at: at + nudge, x, w, row });
  }
  return out;
}

/** A way `width` wide whose middle is within `reach` of `from`, inside `lo`–`hi`. Null when there's none. */
function wayNear(
  rng: RngState,
  from: number,
  reach: number,
  width: number,
  lo = LEFT,
  hi = RIGHT,
): Span | null {
  const a = Math.max(lo + width / 2, from - reach);
  const b = Math.min(hi - width / 2, from + reach);
  if (a > b) return null;
  const mid = between(rng, a, b);
  return [mid - width / 2, mid + width / 2];
}

/** One row of the course at `at`, its way within `reach` of the last way's middle `from`. */
function buildRow(
  rng: RngState,
  tier: Tier,
  kind: RowKind,
  at: number,
  row: number,
  from: number,
  reach: number,
  startPace: number,
): Row | null {
  // The way: [44] and some room.
  const width = R.way + between(rng, 0, R.way * 0.5);
  switch (kind) {
    case 'rocks': {
      const way = wayNear(rng, from, reach, width);
      if (!way) return null;
      const [lo, hi] = R.rocks.perRow;
      return { things: rocksOutside(rng, tier, at, row, way, int(rng, lo, hi)), way };
    }
    case 'log': {
      const way = wayNear(rng, from, reach, width);
      if (!way) return null;
      const w = between(rng, R.logs.length[0], R.logs.length[1]);
      const speed =
        between(rng, R.logs.speed[0], R.logs.speed[1]) * (nextFloat(rng) < 0.5 ? -1 : 1);
      const log: RaftThing = { kind: 'log', at, x: 0, w, vx: speed, row };
      // It reaches the raft's line beside the way, its drift kept out of it.
      const need = w / 2 + logSweep(log, startPace);
      const sides = (
        [
          [LEFT + w / 2, way[0] - need],
          [way[1] + need, RIGHT - w / 2],
        ] as Span[]
      ).filter(([a, b]) => b >= a);
      if (!sides.length) return { things: [], way };
      const side = sides[int(rng, 0, sides.length - 1)]!;
      return { things: [{ ...log, x: between(rng, side[0], side[1]) }], way };
    }
    case 'branch': {
      const reachShare = between(rng, R.branches.reach[0], R.branches.reach[1]);
      const len = reachShare * WIDTH;
      const sides = (['left', 'right'] as const)
        .map((side) => {
          const way =
            side === 'left'
              ? wayNear(rng, from, reach, width, LEFT + len, RIGHT)
              : wayNear(rng, from, reach, width, LEFT, RIGHT - len);
          return way && { side, way };
        })
        .filter((v): v is { side: 'left' | 'right'; way: Span } => v !== null);
      if (!sides.length) return null;
      const { side, way } = sides[int(rng, 0, sides.length - 1)]!;
      const x = side === 'left' ? LEFT + len / 2 : RIGHT - len / 2;
      return { things: [{ kind: 'branch', at, x, w: len, side, reach: len, row }], way };
    }
    case 'whirlpool': {
      const r = between(rng, R.whirlpools.r[0], R.whirlpools.r[1]);
      const way = wayNear(rng, from, reach, width);
      if (!way) return null;
      const sides = (
        [
          [LEFT + r, way[0] - r],
          [way[1] + r, RIGHT - r],
        ] as Span[]
      ).filter(([a, b]) => b >= a);
      if (!sides.length) return { things: [], way };
      const side = sides[int(rng, 0, sides.length - 1)]!;
      return {
        things: [{ kind: 'whirlpool', at, x: between(rng, side[0], side[1]), w: 2 * r, r, row }],
        way,
      };
    }
    case 'chute': {
      const gap = R.chutes.gap;
      const way = wayNear(rng, from, reach, gap);
      if (!way) return null;
      const gaps: Span[] = [way];
      // The other gap anywhere else, clear of the first.
      for (let n = 1; n < R.chutes.gaps[tier]; n++) {
        const room = (
          [
            [LEFT, way[0] - gap],
            [way[1] + gap, RIGHT],
          ] as Span[]
        ).filter(([a, b]) => b - a >= gap);
        if (!room.length) break;
        const [a, b] = room[int(rng, 0, room.length - 1)]!;
        const g0 = between(rng, a, b - gap);
        gaps.push([g0, g0 + gap]);
      }
      gaps.sort((a, b) => a[0] - b[0]);
      return { things: [{ kind: 'chute', at, x: MID, w: WIDTH, gaps, row }], way };
    }
  }
}

/**
 * The course: rows of things down the river, each leaving a way through
 * that the raft can reach from the last row's way, and the rapids between
 * them. Things come [1.4–2.6] every 100 units; nothing comes in the [140]
 * above a chute.
 */
function course(
  rng: RngState,
  tier: Tier,
  distance: number,
  startPace: number,
  only?: RowKind,
): RaftThing[] {
  const t = R.tiers[tier];
  const from = R.startClear;
  const to = Math.max(from + 100, distance - R.endClear);
  // The rapids first, so each row knows how fast the river may be going by then.
  const rapidsAt = Array.from({ length: t.rapids }, () => between(rng, from, to)).sort(
    (a, b) => a - b,
  );
  const kinds = rowKindsAt(tier, only);
  const weights = kinds.map((item) => ({ item, weight: R.mix[item] }));
  const out: RaftThing[] = [];
  let at = from;
  let lastAt = 0;
  let lastWay = MID;
  let row = 0;
  while (at < to) {
    // The fastest the river can be here: every rapids before it taken.
    const boosts = rapidsAt.filter((a) => a < at).length;
    const pace = startPace * (1 + R.rapidsBoost) ** boosts;
    // Rocks sit a little up or down their row: count the rows that much closer.
    const reach = reachIn((at - lastAt - 2 * NUDGE) / pace);
    const kind = weightedPick(rng, weights);
    const built =
      buildRow(rng, tier, kind, at, row, lastWay, reach, startPace) ??
      buildRow(rng, tier, 'rocks', at, row, lastWay, reach, startPace);
    if (!built) {
      // No way within reach this close: try a little further on.
      at += R.way;
      continue;
    }
    out.push(...built.things);
    const n = Math.max(1, built.things.length);
    let step = ((n * 100) / t.thingsPer100) * between(rng, 0.85, 1.15);
    if (kind === 'chute' && built.things.some((th) => th.kind === 'chute'))
      step = Math.max(step, R.chutes.clearAbove + NUDGE);
    lastAt = at;
    lastWay = (built.way[0] + built.way[1]) / 2;
    at += step;
    row++;
  }
  // Rapids: white chevrons across part of the river.
  for (const a of rapidsAt) {
    const w = between(rng, 0.4, 0.75) * WIDTH;
    out.push({ kind: 'rapids', at: a, x: between(rng, LEFT + w / 2, RIGHT - w / 2), w, row: -1 });
  }
  return out.sort((a, b) => a.at - b.at);
}

export function newRafting(
  options: RaftingOptions,
  order: readonly string[],
  seed: number,
): RaftingState {
  const rng = seedRng(seed);
  const t = R.tiers[options.tier];
  const distance = typeof options.distance === 'number' ? options.distance : t.distance;
  const pace = t.pace * (1 - Math.max(0, Math.min(0.8, options.slower ?? 0)));
  return {
    tier: options.tier,
    order: [...order],
    lost: [],
    spare: Object.fromEntries(order.map((id) => [id, options.extraLives?.[id] ?? 0])),
    sturdy: options.sturdy ?? false,
    x: MID,
    vx: 0,
    strokes: 0,
    lastStroke: null,
    traveled: 0,
    distance,
    pace,
    startPace: pace,
    things: course(rng, options.tier, distance, pace, options.only),
    safeFor: 0,
    splashAt: -9,
    inRapids: false,
    time: 0,
    over: order.length === 0,
    ...(options.coop ? { coop: newRun(options.coop, distance, order, {}) } : {}),
    ...(options.seats ? { paddles: dealPaddles(order, options.seats) } : {}),
    rng,
  };
}

/**
 * A paddle stroke (58, section 20): the raft gains [45] a second of sideways
 * speed `dir` (−1 left, 1 right), up to [150] either way; [30%] less in
 * rapids. It keeps that speed after (`tick` fades it slowly).
 */
export function stroke(s: RaftingState, dir: -1 | 1): RaftingState {
  if (s.over || s.coop?.wait) return s;
  const S = R.stroke;
  const push = S.push * (s.inRapids ? 1 - S.rapids : 1);
  return {
    ...s,
    vx: clamp(s.vx + dir * push, -S.max, S.max),
    strokes: s.strokes + 1,
    lastStroke: { dir, at: s.time },
  };
}

/** Hikers who still have their life. */
export const livesLeft = (s: RaftingState): string[] =>
  s.order.filter((id) => !s.lost.includes(id));

/**
 * Pass and play: part `from` (or the first after it whose player has a life
 * left) starts and stands still for the handoff. Nobody left: the game ends.
 */
function startPart(s: RaftingState, from: number): RaftingState {
  const run = s.coop;
  if (!run) return { ...s, over: true };
  const left = livesLeft(s);
  for (let at = from; at < run.parts.length; at++) {
    const side = run.parts[at]!.side;
    if (left.some((id) => sideOf(run.owners, id) === side))
      return { ...s, coop: { ...run, at, wait: at > run.at || run.wait } };
  }
  return { ...s, over: true };
}

/**
 * Pass and play: the part's player has nobody left, so their part ends here
 * and the other player (with a life left) takes the raft on to the dock.
 */
function handOver(s: RaftingState): RaftingState {
  const run = s.coop;
  if (!run) return s;
  const now = sideNow(run);
  const next = livesLeft(s)
    .map((id) => sideOf(run.owners, id))
    .find((side) => side !== now);
  if (next === undefined) return { ...s, over: true };
  const parts = [
    ...run.parts.slice(0, run.at),
    { ...run.parts[run.at]!, to: s.traveled },
    { side: next, from: s.traveled, to: s.distance },
  ];
  return { ...s, coop: { ...run, parts, at: run.at + 1, wait: true } };
}

/** The pace compared with the start ("SPEED ×1.12"). */
export const speedUp = (s: RaftingState): number => s.pace / s.startPace;

/** The banks the raft's middle stays between. */
export const RAFT_X_MIN = LEFT + R.raft.w / 2;
export const RAFT_X_MAX = RIGHT - R.raft.w / 2;

/** The raft's hit box against a box (scene x from–to, and course units up from the raft's middle). */
function overlaps(x: number, x0: number, x1: number, y0: number, y1: number): boolean {
  const hw = R.raft.hitW / 2;
  const hh = R.raft.hitH / 2;
  return x + hw > x0 && x - hw < x1 && hh > y0 && -hh < y1;
}

/** Whether a thing touches the raft now (whirlpools: only their middle; rapids: anywhere). */
export function touching(s: RaftingState, th: RaftThing, x = s.x): boolean {
  // Up the course from the raft's middle.
  const dy = th.at - s.traveled;
  switch (th.kind) {
    case 'rock': {
      // The point of the hit box nearest the rock's middle, inside its ellipse.
      const rx = th.w / 2;
      const ry = rockHalfH(th);
      const px = clamp(th.x, x - R.raft.hitW / 2, x + R.raft.hitW / 2);
      const py = clamp(dy, -R.raft.hitH / 2, R.raft.hitH / 2);
      return ((px - th.x) / rx) ** 2 + ((py - dy) / ry) ** 2 < 1;
    }
    case 'log': {
      const lx = logX(s, th);
      return overlaps(x, lx - th.w / 2, lx + th.w / 2, dy - HEIGHT.log / 2, dy + HEIGHT.log / 2);
    }
    case 'branch': {
      const [a, b] = blocks(th, s.startPace)[0]!;
      // The leaves reach a little up the course from the limb.
      return overlaps(x, a, b, dy - HEIGHT.branch / 4, dy + (HEIGHT.branch * 3) / 4);
    }
    case 'chute': {
      if (!overlaps(x, LEFT, RIGHT, dy - HEIGHT.chute / 2, dy + HEIGHT.chute / 2)) return false;
      const hw = R.raft.hitW / 2;
      return !(th.gaps ?? []).some(([g0, g1]) => x - hw >= g0 && x + hw <= g1);
    }
    case 'whirlpool':
      return Math.hypot(th.x - x, dy) <= (th.r ?? 0) * R.whirlpools.middle;
    case 'rapids':
      return overlaps(
        x,
        th.x - th.w / 2,
        th.x + th.w / 2,
        dy - HEIGHT.rapids / 2,
        dy + HEIGHT.rapids / 2,
      );
  }
}

/**
 * A hit: the sturdier raft takes it, then a spare life, then the next hiker's
 * own (in pass and play, the part's player's); then safety.
 */
function hit(s: RaftingState, kind: ThingKind): RaftingState {
  const bump = { kind, at: s.time };
  const who = livesLeft(s).find((id) => inPart(s.coop, id));
  if (s.sturdy) return { ...s, sturdy: false, safeFor: R.safeSec, bump };
  if (who && (s.spare[who] ?? 0) > 0)
    return {
      ...s,
      spare: { ...s.spare, [who]: s.spare[who]! - 1 },
      safeFor: R.safeSec,
      lastHit: { hikerId: who, at: s.time },
      bump,
    };
  if (who)
    return {
      ...s,
      lost: [...s.lost, who],
      safeFor: R.safeSec,
      lastHit: { hikerId: who, at: s.time },
      bump,
    };
  return s;
}

/** The raft's speed across after a step: it fades slowly, the current nudges it to the middle, whirlpools pull. */
function driftStep(s: RaftingState, dt: number): number {
  const S = R.stroke;
  let vx = s.vx * Math.exp(-S.fade * dt);
  // The current, toward the middle.
  vx += clamp(MID - s.x, -1, 1) * S.current * dt;
  // Whirlpools pull toward their middle.
  for (const th of s.things) {
    if (th.kind !== 'whirlpool' || th.done) continue;
    const dy = th.at - s.traveled;
    if (Math.hypot(th.x - s.x, dy) < (th.r ?? 0) * R.whirlpools.pullR)
      vx += Math.sign(th.x - s.x) * R.whirlpools.pull * dt;
  }
  return vx;
}

/** Time passes: the raft drifts and goes on; things hit, rapids speed it up; the dock wins. */
export function tick(s0: RaftingState, dt: number): RaftingState {
  // Pass and play: still while the device passes.
  if (s0.over || s0.coop?.wait) return s0;
  let s: RaftingState = {
    ...s0,
    time: s0.time + dt,
    traveled: s0.traveled + s0.pace * dt,
    safeFor: Math.max(0, s0.safeFor - dt),
  };
  // Pass and play: a new part starts (and stands still for the handoff).
  if (s.coop) {
    const at = partIndexAt(s.coop.parts, s.traveled);
    if (at > s.coop.at) {
      s = startPart(s, at);
      if (s.over || s.coop?.wait) return s;
    }
  }
  // The drift, then the banks: reaching one stops the raft (a bump, no harm).
  const inRapids = s.things.some((th) => th.kind === 'rapids' && touching(s, th));
  let vx = driftStep(s, dt);
  let x = s.x + vx * dt;
  if (x < RAFT_X_MIN || x > RAFT_X_MAX) {
    x = clamp(x, RAFT_X_MIN, RAFT_X_MAX);
    vx = 0;
  }
  s = { ...s, x, vx };
  let things = s.things;
  const mark = (k: number, patch: Partial<RaftThing>) => {
    things = things.map((th, j) => (j === k ? { ...th, ...patch } : th));
  };
  for (const [k, th] of s.things.entries()) {
    if (th.kind === 'rapids') {
      if (!touching(s, th)) continue;
      // Faster for the rest of the run, once; never a life.
      if (!th.done) {
        s = { ...s, pace: s.pace * (1 + R.rapidsBoost) };
        mark(k, { done: true });
      }
      continue;
    }
    if (th.done) continue;
    if (th.kind === 'whirlpool') {
      const dy = th.at - s.traveled;
      if (!th.pulled && Math.hypot(th.x - s.x, dy) < (th.r ?? 0) * R.whirlpools.pullR)
        mark(k, { pulled: true });
      if (!touching(s, th)) continue;
      // The middle: a life (unless safe), and the raft is spat out the far side.
      if (s.safeFor <= 0) s = hit(s, 'whirlpool');
      const r = (th.r ?? 0) * R.whirlpools.pullR + R.raft.hitW / 2;
      const way = s.vx !== 0 ? Math.sign(s.vx) : s.x < MID ? 1 : -1;
      const out = th.x + way * r;
      const spat = out >= RAFT_X_MIN && out <= RAFT_X_MAX ? out : th.x - way * r;
      s = { ...s, x: clamp(spat, RAFT_X_MIN, RAFT_X_MAX), vx: 0 };
      mark(k, { done: true, pulled: true });
      continue;
    }
    if (th.kind === 'chute' && th.at <= s.traveled) {
      // The raft's middle crosses the shelf: through a gap, a splash (the raft drops a little).
      if (!touching(s, th)) s = { ...s, splashAt: s.time };
      else if (s.safeFor <= 0) s = hit(s, 'chute');
      mark(k, { done: true });
      continue;
    }
    if (!touching(s, th) || s.safeFor > 0) continue;
    s = hit(s, th.kind);
    mark(k, { done: true });
  }
  s = { ...s, things, inRapids };
  if (!livesLeft(s).length || s.traveled >= s.distance) return { ...s, over: true };
  // Pass and play: the part's player has nobody left; the other player takes the raft on.
  if (s.coop && !livesLeft(s).some((id) => inPart(s.coop, id))) s = handOver(s);
  return s;
}

/** Everyone passes with any life left at the dock; with none, everyone fails. */
export function result(s: RaftingState): MinigameResult {
  const made = livesLeft(s).length > 0 && s.traveled >= s.distance;
  return passingResult(s.order, s.tier, made ? s.order : [], {});
}

/** What a player can do (88, section 2): a stroke. `dir`: the way they pressed, for one with both paddles. */
export interface RaftingAct {
  dir: -1 | 1;
}
/** The way a player's stroke pushes the raft: away from their paddle's side. */
export const pushOf = (s: RaftingState, seat: number, dir: -1 | 1): -1 | 1 => {
  const side = s.paddles?.[seat]?.side;
  return side ? (side === 1 ? -1 : 1) : dir;
};
export const RAFTING_RULES: SharedRules<RaftingState, RaftingAct> = {
  sec: 1 / 120,
  step: tick,
  act: (s, a, seat) => {
    if (!s.paddles) return stroke(s, a.dir);
    const own = s.paddles[seat];
    if (!own || s.over) return s;
    return {
      ...stroke(s, pushOf(s, seat, a.dir)),
      paddles: { ...s.paddles, [seat]: { ...own, at: s.time } },
    };
  },
  over: (s) => s.over,
};
