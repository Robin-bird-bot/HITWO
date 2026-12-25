/**
 * Remember the Path (docs/design/11-minigames-puzzles.md, section 4): a ranger
 * walks a trail across a grid, then each hiker walks it from memory. Pure
 * and seeded.
 *
 * A path starts on the bottom row and ends on the top row (its last tile is
 * its only one there), moving up, down, left or right and never back onto a
 * tile it used. Each hiker, in line-up order, gets a new path: the ranger
 * walks it, then they repeat it. A wrong step costs a strike; the last
 * strike fails the hiker. Reaching the end passes.
 *
 * Online (88-minigames-online.md, section 6): one path on every screen.
 * Each player walks their own hikers' turns and the others watch. The
 * ranger's walk, a wrong tile's flash and the rest between hikers go by the
 * game's own clock there (`live`).
 */
import { BALANCE } from '../../config/balance';
import { int, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { passFailResult } from '../lineup';
import type { SharedRules } from '../shared';
import type { MinigameResult, Tier } from '../types';

const R = BALANCE.minigames.rememberPath;

export type { Tier };

/** A tile: column, and row (0 is the top row). */
export interface Tile {
  c: number;
  r: number;
}

export const sameTile = (a: Tile, b: Tile): boolean => a.c === b.c && a.r === b.r;
export const nextTo = (a: Tile, b: Tile): boolean =>
  Math.abs(a.c - b.c) + Math.abs(a.r - b.r) === 1;

/**
 * A path: a random walk from a random bottom-row tile, thrown away and tried
 * again if it reaches the top row too early, runs too long, or gets stuck.
 */
export function makePath(
  rng: RngState,
  cols: number,
  rows: number,
  length: readonly [number, number],
): Tile[] {
  const [min, max] = length;
  for (let attempt = 0; attempt < 2000; attempt++) {
    const path: Tile[] = [{ c: int(rng, 0, cols - 1), r: rows - 1 }];
    while (path.length < max) {
      const at = path.at(-1)!;
      const steps = shuffle(rng, [
        { c: at.c, r: at.r - 1 },
        { c: at.c - 1, r: at.r },
        { c: at.c + 1, r: at.r },
        { c: at.c, r: at.r + 1 },
      ]).filter(
        (t) =>
          t.c >= 0 &&
          t.c < cols &&
          t.r >= 0 &&
          t.r < rows &&
          !path.some((p) => sameTile(p, t)) &&
          // The top row only as the last tile, and only when the path is long enough.
          (t.r > 0 || path.length + 1 >= min),
      );
      const step = steps[0];
      if (!step) break;
      path.push(step);
      if (step.r === 0) break;
    }
    const end = path.at(-1)!;
    if (end.r === 0 && path.length >= min && path.length <= max) return path;
  }
  // Never expected: a straight walk up.
  const c = int(rng, 0, cols - 1);
  return Array.from({ length: rows }, (_, i) => ({ c, r: rows - 1 - i }));
}

/**
 * The ranger's route in tile units (rows = the strip just below the grid):
 * from below the middle, along under the grid to the start tile's column,
 * up into it, along the path, and off the top edge.
 */
export function rangerRoute(path: readonly Tile[], cols: number, rows: number): Tile[] {
  const start = path[0];
  if (!start) return [];
  const route: Tile[] = [{ c: (cols - 1) / 2, r: rows }];
  let c = route[0]!.c;
  while (c !== start.c) {
    c = start.c > c ? Math.floor(c) + 1 : Math.ceil(c) - 1;
    route.push({ c, r: rows });
  }
  route.push(...path, { c: path.at(-1)!.c, r: -1 });
  return route;
}

/** A hiker made it or is out: a moment to read it (s), then the next one. */
export const REST_SEC = 0.9;

/** Each hiker starts below the grid, in the middle. */
export const BELOW = -1;

/**
 * Whether a tile is next to where the hiker is. Below the grid, every
 * bottom-row tile counts as next to them.
 */
export function isNext(s: RememberPathState, tile: Tile): boolean {
  if (s.pos === BELOW) return tile.r === s.rows - 1 && tile.c >= 0 && tile.c < s.cols;
  const at = s.path[s.pos];
  return !!at && nextTo(at, tile);
}

export interface RememberPathState {
  tier: Tier;
  /** Prepare's −1 STEP: steps off every path. */
  fewerSteps: number;
  /** Prepare's BREADCRUMBS: steps of each path that stay marked (24-challenges-reset.md, section 5). */
  crumbCount: number;
  /** This path's marked steps (never the first or the last). */
  crumbs: Tile[];
  cols: number;
  rows: number;
  order: string[];
  /** Whose turn it is (index in the order). */
  current: number;
  path: Tile[];
  /** How far along the path the current hiker is: −1 below the grid (where they start), 0 the start tile. */
  pos: number;
  strikesLeft: number;
  /** Extra strikes each hiker gets (a Custom hike's Extra Heart; 56, section 9.7). */
  extraStrikes?: number;
  /** The ranger walks the path; the hiker repeats it; everyone is done. */
  phase: 'watch' | 'repeat' | 'over';
  results: Record<string, 'passed' | 'failed'>;
  live?: LiveWalk;
  rng: RngState;
}

/** Online: what the screen's timers do on one device, the same for everyone. */
export interface LiveWalk {
  /** Each hiker's player's seat. */
  seats: Readonly<Record<string, number>>;
  /** The ranger: a step this often (s), how long until the next, and where he is on his route (−1: not there yet). */
  stepSec: number;
  wait: number;
  walk: number;
  /** The hiker's done: how long that still shows (s). */
  rest: number;
  /** The last wrong step, and how long it still flashes (s). */
  wrong: { tile: Tile; n: number } | null;
  flash: number;
}

function forHiker(s: RememberPathState, index: number): RememberPathState {
  if (index >= s.order.length) return { ...s, current: index, phase: 'over' };
  const rng = [...s.rng] as RngState;
  const tier = R.tiers[s.tier];
  const path = makePath(rng, s.cols, s.rows, [
    Math.max(2, tier.length[0] - s.fewerSteps),
    Math.max(2, tier.length[1] - s.fewerSteps),
  ]);
  return {
    ...s,
    rng,
    current: index,
    path,
    crumbs: s.crumbCount ? shuffle(rng, path.slice(1, -1)).slice(0, s.crumbCount) : [],
    pos: BELOW,
    strikesLeft: tier.strikes + (s.extraStrikes ?? 0),
    phase: 'watch',
    ...(s.live
      ? { live: { ...s.live, wait: s.live.stepSec, walk: -1, rest: 0, wrong: null, flash: 0 } }
      : {}),
  };
}

export function newRememberPath(
  tier: Tier,
  order: readonly string[],
  seed: number,
  /** Prepare's −1 STEP. */
  fewerSteps = 0,
  /** Prepare's BREADCRUMBS. */
  crumbCount = 0,
  /** A Custom hike's Extra Heart: more strikes each. */
  extraStrikes = 0,
  /** Online: each hiker's player's seat, and Prepare's SLOWER RANGER (times as long a step). */
  online?: { seats: Readonly<Record<string, number>>; slow: number },
): RememberPathState {
  const t = R.tiers[tier];
  return forHiker(
    {
      tier,
      fewerSteps,
      crumbCount,
      crumbs: [],
      cols: t.cols,
      rows: t.rows,
      order: [...order],
      current: 0,
      path: [],
      pos: BELOW,
      strikesLeft: t.strikes + extraStrikes,
      ...(extraStrikes ? { extraStrikes } : {}),
      phase: 'watch',
      results: {},
      ...(online
        ? {
            live: {
              seats: online.seats,
              stepSec: (t.stepMs / 1000) * online.slow,
              wait: 0,
              walk: -1,
              rest: 0,
              wrong: null,
              flash: 0,
            },
          }
        : {}),
      rng: seedRng(seed),
    },
    0,
  );
}

/** The ranger is done walking: the hiker's turn. */
export const watched = (s: RememberPathState): RememberPathState =>
  s.phase === 'watch' ? { ...s, phase: 'repeat' } : s;

export const currentHiker = (s: RememberPathState): string | undefined => s.order[s.current];

/**
 * The hiker steps onto a tile. Next on the path: they move there (and pass
 * at the end). Another tile next to them: a strike, and they stay put (the
 * last strike fails them). A tile that isn't next to them: ignored. From
 * below the grid, the first step is into the bottom row: the start tile is
 * right, any other bottom-row tile is a strike.
 */
export function step(
  s: RememberPathState,
  tile: Tile,
): {
  state: RememberPathState;
  outcome: 'right' | 'wrong' | 'ignored';
  passed?: boolean;
  failed?: boolean;
} {
  if (s.phase !== 'repeat' || !isNext(s, tile)) return { state: s, outcome: 'ignored' };
  const who = currentHiker(s)!;
  const next = s.path[s.pos + 1];
  if (next && sameTile(next, tile)) {
    const pos = s.pos + 1;
    if (pos === s.path.length - 1) {
      const done = { ...s, pos, results: { ...s.results, [who]: 'passed' as const } };
      return { state: done, outcome: 'right', passed: true };
    }
    return { state: { ...s, pos }, outcome: 'right' };
  }
  const strikesLeft = s.strikesLeft - 1;
  if (strikesLeft <= 0) {
    const done = { ...s, strikesLeft: 0, results: { ...s.results, [who]: 'failed' as const } };
    return { state: done, outcome: 'wrong', failed: true };
  }
  return { state: { ...s, strikesLeft }, outcome: 'wrong' };
}

/** The current hiker is done (passed or failed): the next one gets a new path, or it's over. */
export function nextHiker(s: RememberPathState): RememberPathState {
  return forHiker(s, s.current + 1);
}

/** Whether this player's hiker is walking now (on one device, any). */
export const canWalk = (s: RememberPathState, seat = 0): boolean => {
  const who = currentHiker(s);
  if (s.phase !== 'repeat' || who === undefined) return false;
  return !s.live || (s.live.rest <= 0 && s.live.seats[who] === seat);
};

/** Online: a player's step. */
function press(s: RememberPathState, tile: Tile, seat: number): RememberPathState {
  if (!canWalk(s, seat)) return s;
  const { state, outcome, passed, failed } = step(s, { c: tile.c, r: tile.r });
  const l = state.live;
  if (!l || outcome === 'ignored') return state;
  return {
    ...state,
    live: {
      ...l,
      rest: passed || failed ? REST_SEC : 0,
      ...(outcome === 'wrong'
        ? { wrong: { tile, n: (l.wrong?.n ?? 0) + 1 }, flash: R.wrongFlashMs / 1000 }
        : {}),
    },
  };
}

/** Online: the ranger's walk, the flash and the rest between hikers. */
function goOn(s: RememberPathState, dt: number): RememberPathState {
  const l = s.live;
  if (!l || s.phase === 'over') return s;
  if (s.phase === 'watch') {
    if (l.wait > dt) return { ...s, live: { ...l, wait: l.wait - dt } };
    const walk = l.walk + 1;
    const next = { ...s, live: { ...l, wait: l.stepSec, walk } };
    return walk > rangerRoute(s.path, s.cols, s.rows).length ? watched(next) : next;
  }
  if (l.rest <= 0 && l.flash <= 0) return s;
  if (l.rest > 0 && l.rest <= dt) return nextHiker(s);
  const [rest, flash] = [Math.max(0, l.rest - dt), Math.max(0, l.flash - dt)];
  return { ...s, live: { ...l, rest, flash } };
}

export const REMEMBER_PATH_RULES: SharedRules<RememberPathState, Tile> = {
  sec: 1 / 60,
  step: goOn,
  act: press,
  over: (s) => s.phase === 'over',
};

export function result(s: RememberPathState): MinigameResult {
  return passFailResult(s.order, (id) => s.results[id] === 'passed');
}
