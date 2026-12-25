/**
 * Berry Patch's demo bot (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 13): it heads for the nearest berry of the hiker still in the pool
 * who is closest to their goal, then any berry (Dec 9,
 * 58-hikers-unlocks-and-crafters.md, section 22), by the shortest way that
 * keeps clear of the bears, picks up honey pots near its way, drops one when
 * a bear comes close, and hides in tall grass when a bear's close and it has
 * no honey.
 */
import { current, playing } from '../quick/turns';
import { DIRS, distances, keyOf, step, type Maze } from './mazes';
import { viewOf } from './pickers';
import { teamOf } from './spare';
import {
  goal,
  hidden,
  leftOf,
  pickedBy,
  poolOf,
  posOf,
  type BerryMove,
  type BerryPatchState,
  type Dir,
} from './logic';

export type { BerryMove } from './logic';

/** A bear this many steps away is close: drop the honey, or hide. */
const CLOSE = 4;
/** Tiles this many steps from a bear are kept clear of. */
const KEEP_CLEAR = 2;
/** Hidden, the bot waits while a bear is within this many steps... */
const WAIT_NEAR = 6;
/** ...but no longer than this (seconds still). */
const WAIT_MOST = 8;
/** Grass this many steps away is worth running to. */
const GRASS_NEAR = 3;
/** A honey pot this many steps away is worth the detour. */
const POT_NEAR = 8;

const bearTile = (m: Maze, b: { x: number; y: number; dir: Dir | null; k: number }) => {
  const p = posOf(b);
  return keyOf(m, Math.round(p.x), Math.round(p.y));
};

/** The first step toward the nearest tile that `goal` likes, keeping off `blocked` tiles. */
function firstStep(
  m: Maze,
  from: number,
  goal: (k: number) => boolean,
  blocked: (k: number) => boolean,
): Dir | 'here' | null {
  if (goal(from)) return 'here';
  const first = new Map<number, Dir>();
  const queue = [from];
  const seen = new Set(queue);
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i]!;
    for (let d = 0; d < 4; d++) {
      const n = step(m, k, d);
      if (n < 0 || seen.has(n) || blocked(n)) continue;
      seen.add(n);
      const way = k === from ? (d as Dir) : first.get(k)!;
      if (goal(n)) return way;
      first.set(n, way);
      queue.push(n);
    }
  }
  return null;
}

/** The hiker in the pool closest to their goal who still has berries on the ground. */
export function nearestToGoal(s: BerryPatchState): string | undefined {
  const left = leftOf(s);
  const short = (id: string) => goal(s, id) - pickedBy(s, id);
  return poolOf(s)
    .filter((id) => (left[teamOf(s, id)] ?? 0) > 0)
    .sort((a, b) => short(a) - short(b))[0];
}

export function berryPatchBot(s: BerryPatchState): BerryMove | null {
  if (s.over || !playing(s.turns)) return null;
  const m = s.maze;
  const h = s.hiker;
  // Plan from the tile the hiker is heading to.
  const from =
    h.dir === null ? keyOf(m, h.x, h.y) : keyOf(m, h.x + DIRS[h.dir][0], h.y + DIRS[h.dir][1]);
  const dist = distances(m, from);
  // Bears that can catch: out of the den and not eating honey.
  const threats = s.bears.filter((b) => b.out && b.eating !== 'lure').map((b) => bearTile(m, b));
  const steps = threats.map((t) => (dist[t]! < 0 ? Infinity : dist[t]!));
  const nearest = Math.min(Infinity, ...steps);
  const danger = new Set<number>();
  const fromBears = threats.map((t) => distances(m, t));
  for (const around of fromBears) {
    around.forEach((d, k) => {
      if (d >= 0 && d <= KEEP_CLEAR) danger.add(k);
    });
  }
  // A bear close: drop the honey where it'll smell it.
  if (s.carrying >= 0 && nearest <= CLOSE) return 'drop';
  // In the grass: wait while a bear's about, unless one is about to bump into us before
  // we're hidden. Hidden, a bear walks right past (57 section 4.3): stay put while it's on us.
  const inGrass = m.ground[from] === 'grass';
  const hid = hidden(s);
  if (hid && nearest <= 1) return 'stop';
  if (inGrass && (hid || nearest > 1) && nearest <= WAIT_NEAR && s.still < WAIT_MOST) return 'stop';
  const avoid = (k: number) => danger.has(k) && k !== from;
  // A bear close and no honey: run for tall grass nearby.
  if (nearest <= CLOSE && s.carrying < 0) {
    const way = firstStep(
      m,
      from,
      (k) => m.ground[k] === 'grass' && dist[k]! >= 0 && dist[k]! <= GRASS_NEAR,
      avoid,
    );
    if (way === 'here') return 'stop';
    if (way !== null) return way;
  }
  const potNear = (k: number) =>
    s.carrying < 0 && s.honey.has(k) && dist[k]! >= 0 && dist[k]! <= POT_NEAR;
  // The berries of the hiker closest to their goal first, then any. (Online, their own color's.)
  const target = s.pickers ? current(s.turns) : nearestToGoal(s);
  const wanted = (k: number) =>
    potNear(k) ||
    (s.berries.has(k) && target !== undefined && s.owner.get(k) === teamOf(s, target));
  const anyBerry = (k: number) => potNear(k) || s.berries.has(k);
  const safe = firstStep(m, from, wanted, avoid) ?? firstStep(m, from, anyBerry, avoid);
  if (safe !== null) return safe === 'here' ? null : safe;
  // No safe way with a bear close: run the way that's furthest from the bears.
  if (nearest <= CLOSE) {
    const away = (n: number) => Math.min(...fromBears.map((d) => (d[n]! < 0 ? Infinity : d[n]!)));
    let best: Dir | null = null;
    for (let d = 0; d < 4; d++) {
      const n = step(m, from, d);
      if (n >= 0 && (best === null || away(n) > away(step(m, from, best)))) best = d as Dir;
    }
    if (best !== null) return best;
  }
  const way = firstStep(m, from, wanted, () => false) ?? firstStep(m, from, anyBerry, () => false);
  if (way === null || way === 'here') return null;
  return way;
}

/** Online, for a player who's gone: the demo bot, with their hiker. (A way already held isn't said again.) */
export function berrySeatBot(s: BerryPatchState, seat: number): BerryMove | null {
  if (!s.pickers?.[seat]) return null;
  const v = viewOf(s, seat);
  const a = berryPatchBot(v);
  return a === (v.want ?? 'stop') ? null : a;
}
