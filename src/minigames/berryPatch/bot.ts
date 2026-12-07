/**
 * Berry Patch's demo bot (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 13): it heads for the nearest berry by the shortest way that keeps
 * clear of the bears, picks up honey pots near its way, drops one when a
 * bear comes close, and hides in tall grass when a bear's close and it has
 * no honey.
 */
import { playing } from '../quick/turns';
import { DIRS, distances, keyOf, step, type Maze } from './mazes';
import { posOf, type BerryPatchState, type Dir } from './logic';

/** What the bot does: hold a way, let go (stop at the next tile), or drop the honey. */
export type BerryMove = Dir | 'stop' | 'drop';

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
  for (const t of threats) {
    const around = distances(m, t);
    around.forEach((d, k) => {
      if (d >= 0 && d <= KEEP_CLEAR) danger.add(k);
    });
  }
  // A bear close: drop the honey where it'll smell it.
  if (s.carrying >= 0 && nearest <= CLOSE) return 'drop';
  // Hidden in the grass: wait while a bear's about, unless one is about to bump into us.
  const inGrass = m.ground[from] === 'grass';
  if (inGrass && nearest > 1 && nearest <= WAIT_NEAR && s.still < WAIT_MOST) return 'stop';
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
  const wanted = (k: number) => potNear(k) || s.berries.has(k);
  const way = firstStep(m, from, wanted, avoid) ?? firstStep(m, from, wanted, () => false);
  if (way === null || way === 'here') return null;
  return way;
}
