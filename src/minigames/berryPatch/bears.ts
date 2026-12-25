/**
 * Berry Patch's bears (53-dec-7-fixes-games-and-dodge-weather.md, section 13):
 * each has its own way.
 *
 * - **Big bear:** comes straight for the hiker.
 * - **The cub:** aims [4] tiles ahead of where the hiker is going.
 * - **The grizzly:** guards his quarter of the patch, and charges (a little
 *   faster) when the hiker is within [5] tiles.
 * - **The black bear:** heads for the spare berries nearest the hiker, and
 *   stops [1] s to eat every spare bunch it reaches (Dec 8,
 *   57-minigame-changes.md, section 4.1: a berry is spare when its hiker
 *   has finished, or can lose it and still reach their goal with [2] over).
 *   When none is spare, he chases like the big bear.
 *
 * All of them: [8] s of chasing, then [4] s of wandering; a hidden hiker
 * can't be seen (or caught), so they wander (the grizzly keeps guarding). A honey lure
 * within [6] tiles beats everything: they go to it and eat for [5] s.
 * Like Pac-Man's ghosts they never turn straight back, and at each tile they
 * take the way that's shortest to where they're headed (a wrong turn now and
 * then, more at low tiers).
 *
 * Online, with a hiker out for each player, each bear goes for the one
 * nearest it that it can see.
 */
import { BALANCE } from '../../config/balance';
import { pick, roll } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import type { Bear, BearMode, BerryPatchState, Dir, Lure } from './logic';
import { playing } from '../quick/turns';
import { isFresh, seatsOf, viewOf } from './pickers';
import { isSpare, spareOwners } from './spare';
import {
  DIRS,
  cornerOf,
  distances,
  keyOf,
  nearestPath,
  quarterOf,
  step,
  xOf,
  yOf,
  type Maze,
} from './mazes';

const BP = BALANCE.minigames.berryPatch;

/** Chasing (not wandering) at this point of the hiker's go. */
export function chasing(s: BerryPatchState): boolean {
  const t = s.play - s.goStart;
  return t % (BP.chaseSec + BP.wanderSec) < BP.chaseSec;
}

/** Hidden: standing still in tall grass for [0.5] s. */
export const isHidden = (s: BerryPatchState): boolean =>
  s.hiker.dir === null &&
  s.still >= BP.grassSec &&
  s.maze.ground[keyOf(s.maze, s.hiker.x, s.hiker.y)] === 'grass';

const tileDist = (m: Maze, a: number, b: number): number =>
  Math.hypot(xOf(m, a) - xOf(m, b), yOf(m, a) - yOf(m, b));

/** The hiker's tile (the next one once they're past halfway). */
export function hikerTile(s: BerryPatchState): number {
  const h = s.hiker;
  if (h.dir === null || h.k < 0.5) return keyOf(s.maze, h.x, h.y);
  return keyOf(s.maze, h.x + DIRS[h.dir][0], h.y + DIRS[h.dir][1]);
}

/**
 * The game with the hiker a bear at a tile goes for (online the nearest it can
 * see, not one whose go has just begun), or null when it sees nobody.
 */
function preyOf(s: BerryPatchState, tile: number): BerryPatchState | null {
  if (!s.pickers) return isHidden(s) ? null : s;
  let best: BerryPatchState | null = null;
  let bestD = Infinity;
  for (const seat of seatsOf(s)) {
    const v = viewOf(s, seat);
    if (!playing(v.turns) || isFresh(v) || isHidden(v)) continue;
    const d = tileDist(s.maze, tile, hikerTile(v));
    if (d < bestD) [best, bestD] = [v, d];
  }
  return best;
}

/** The lure nearest a tile, within [6] tiles. */
export function lureNear(s: BerryPatchState, tile: number): Lure | undefined {
  let best: Lure | undefined;
  for (const l of s.lures) {
    const d = tileDist(s.maze, tile, l.tile);
    if (d > BP.lureTiles) continue;
    if (!best || d < tileDist(s.maze, tile, best.tile)) best = l;
  }
  return best;
}

/**
 * Where a bear at a tile is headed and why: a tile to get to, or -1 to
 * wander (the grizzly's guarding wanders inside his quarter).
 */
export function bearGoal(s: BerryPatchState, b: Bear): { mode: BearMode; to: number } {
  const m = s.maze;
  const here = keyOf(m, b.x, b.y);
  if (!b.out) return { mode: 'den', to: m.door };
  const lure = lureNear(s, here);
  if (lure) return { mode: 'lure', to: lure.tile };
  const prey = chasing(s) ? preyOf(s, here) : null;
  const h = prey ? hikerTile(prey) : -1;
  if (b.kind === 'grizzly') {
    if (prey && tileDist(m, here, h) <= BP.grizzlyRange) return { mode: 'charge', to: h };
    if (quarterOf(m, here) !== s.guard) return { mode: 'guard', to: cornerOf(m, s.guard) };
    return { mode: 'guard', to: -1 };
  }
  if (!prey) return { mode: 'wander', to: -1 };
  if (b.kind === 'cub') {
    const ax = xOf(m, h) + DIRS[prey.facing][0] * BP.cubAhead;
    const ay = yOf(m, h) + DIRS[prey.facing][1] * BP.cubAhead;
    const to = nearestPath(
      m,
      Math.max(0, Math.min(m.cols - 1, ax)),
      Math.max(0, Math.min(m.rows - 1, ay)),
    );
    // Once it's where it aimed, it comes for the hiker.
    return { mode: 'cut', to: to === here ? h : to };
  }
  if (b.kind === 'black') {
    const owners = spareOwners(s);
    let best = -1;
    for (const k of s.berries)
      if (isSpare(s, k, owners) && (best < 0 || tileDist(m, k, h) < tileDist(m, best, h) - 1e-9))
        best = k;
    // Nothing spare: he chases like the big bear.
    return best >= 0 ? { mode: 'berries', to: best } : { mode: 'chase', to: h };
  }
  return { mode: 'chase', to: h };
}

/** The way a bear takes from the tile it's on, toward its goal (never straight back if it can help it). */
export function bearWay(
  s: BerryPatchState,
  b: Bear,
  g: { mode: BearMode; to: number },
  rng: RngState,
): Dir | null {
  const m = s.maze;
  const here = keyOf(m, b.x, b.y);
  const den = !b.out;
  const ways = ([0, 1, 2, 3] as Dir[]).filter((d) => step(m, here, d, den) >= 0);
  const back = b.dir === null ? -1 : (b.dir + 2) % 4;
  const fwd = ways.filter((d) => d !== back);
  const options = fwd.length ? fwd : ways;
  if (!options.length) return null;
  if (g.to < 0) {
    if (g.mode !== 'guard') return pick(rng, options);
    // The grizzly keeps to his quarter, turning back if every way on leaves it.
    const inside = (ds: Dir[]) => ds.filter((d) => quarterOf(m, step(m, here, d)) === s.guard);
    const on = inside(options);
    const any = inside(ways);
    return pick(rng, on.length ? on : any.length ? any : options);
  }
  const hunting = g.mode === 'chase' || g.mode === 'cut' || g.mode === 'charge';
  if (hunting && roll(rng, BP.tiers[s.tier].wobble)) return pick(rng, options);
  const dist = distances(m, g.to, den);
  const cost = (d: Dir) => {
    const v = dist[step(m, here, d, den)]!;
    return v < 0 ? Infinity : v;
  };
  return options.reduce((best, d) => (cost(d) < cost(best) ? d : best));
}

/**
 * One bear's step. Updates the world in place where the bear changes it
 * (a bunch of berries eaten, a lure started), so `world` must be the tick's
 * own copy.
 */
export function bearStep(world: BerryPatchState, b0: Bear, dt: number, rng: RngState): Bear {
  const m = world.maze;
  let b = b0;
  if (!b.out && world.play < b.leaveAt) return b.mode === 'den' ? b : { ...b, mode: 'den' };
  if (b.eating) {
    if (world.play < b.eatUntil) return b;
    b = { ...b, eating: null };
  }
  let arrived = b.dir === null;
  // What's left of this step past the tile it reached: it carries on into the next way.
  let spare = 0;
  if (b.dir !== null) {
    const charge = b.mode === 'charge' ? BP.grizzlyCharge : 1;
    const k = b.k + BP.speed * BP.tiers[world.tier].bearSpeed * charge * dt;
    if (k < 1) return { ...b, k };
    b = { ...b, x: b.x + DIRS[b.dir][0], y: b.y + DIRS[b.dir][1], k: 0 };
    spare = Math.min(k - 1, 0.999);
    arrived = true;
  }
  if (!arrived) return b;
  const here = keyOf(m, b.x, b.y);
  if (!b.out && here === m.door) b = { ...b, out: true };
  if (b.out) {
    // At a lure: eat it.
    const lure = world.lures.find((l) => l.tile === here);
    if (lure) {
      if (lure.until === null) lure.until = world.play + BP.lureSec;
      world.noms++;
      return { ...b, dir: null, k: 0, eating: 'lure', eatUntil: lure.until, mode: 'eat' };
    }
    // The black bear stops for every spare bunch of berries it reaches (not on its way to a lure).
    if (
      b.kind === 'black' &&
      b.mode !== 'lure' &&
      isSpare(world, here) &&
      world.berries.delete(here)
    ) {
      world.bearAte++;
      world.noms++;
      return {
        ...b,
        dir: null,
        k: 0,
        eating: 'berries',
        eatUntil: world.play + BP.blackEatSec,
        mode: 'eat',
      };
    }
  }
  const g = bearGoal(world, b);
  const dir = bearWay(world, b, g, rng);
  return { ...b, mode: g.mode, dir, k: dir === null ? 0 : spare };
}
