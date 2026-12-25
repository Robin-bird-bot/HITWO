/**
 * Map & Compass (89-co-op-games.md, section 8), Wyatt's idea: one walks a
 * forest that looks the same everywhere, and one reads the map to them. Pure:
 * every device plays the same forest, and a reader's screen never shows where
 * anyone is.
 *
 * - The 1st and 3rd in line walk, each on a trail of their own. The 2nd and
 *   4th read the map.
 * - More than a tile off the trail is lost: back to the last landmark passed.
 * - A bot reading the map can't talk, so it hands the walkers a small one.
 */
import { BALANCE } from '../../../config/balance';
import { numOr, prep } from '../../popups/common';
import type { MinigameSettings, Tier } from '../../types';
import type { CoopRules } from '../frame';
import { STEP, type Spot, type Way } from '../walk';
import { along, lengthOf, makeForest, pointAt, type Forest, type Mark } from './forest';

const MC = BALANCE.coopGames.mapCompass;
/** How close a hiker's middle gets to a tree's, and to a landmark's (tiles). */
const ROOM = { tree: 0.28, mark: 0.5 };

export interface Walker extends Spot {
  held: readonly Way[];
  face: Way;
  walking: boolean;
  /** The furthest they've been along their trail (tiles). */
  far: number;
  /** Where the last landmark they passed is along it: where being lost takes them back to. */
  safe: number;
  /** When they were last lost. */
  lostAt: number | null;
  /** They've reached the flag. */
  there: boolean;
  /** Everywhere they've walked, half a tile at a time: shown once it's over. */
  steps: readonly (readonly [number, number])[];
}
export interface MapState {
  tier: Tier;
  forest: Forest;
  walkers: readonly Walker[];
  /** Has a bot handed the walkers a map? */
  handed: boolean;
  time: number;
  left: number;
  total: number;
  end: { won: boolean; at: number } | null;
  over: boolean;
}
export type MapAct = { k: 'hold'; ways: readonly Way[] } | { k: 'hand' };

/** Which walker this place is, or none: they read the map. */
export const walkerAt = (place: number): number | null => (place % 2 === 0 ? place / 2 : null);
/** Which half of the map a reader holds (4 players): 0 the left, 1 the right, null all of it. */
export const halfOf = (players: number, place: number): 0 | 1 | null =>
  players < 4 ? null : place === 1 ? 0 : 1;
export const mapSec = (tier: Tier, settings: MinigameSettings = {}): number =>
  numOr(settings, 'sec', MC.tiers[tier].sec) + prep(settings, 'prep.extraSec');

export function newMap(
  tier: Tier,
  players: number,
  seed: number,
  settings: MinigameSettings = {},
): MapState {
  const forest = makeForest(tier, Math.ceil(players / 2), seed);
  const sec = mapSec(tier, settings);
  return {
    tier,
    forest,
    walkers: forest.trails.map(([p]) => ({
      x: p!.x,
      y: p!.y,
      held: [],
      face: 2,
      walking: false,
      far: 0,
      safe: 0,
      lostAt: null,
      there: false,
      steps: [[p!.x, p!.y]],
    })),
    handed: false,
    time: 0,
    left: sec,
    total: sec,
    end: null,
    over: false,
  };
}
export const passed = (s: MapState): boolean => !!s.end?.won;
/** Where the deer is: the landmark it's standing at. On the map it never moves. */
export function deerAt(forest: Forest, time: number): Mark | undefined {
  const ponds = forest.marks.filter((m) => m.kind === 'pond');
  return ponds[Math.floor(time / MC.deerSec) % Math.max(1, ponds.length)];
}

/** Pushed out of every tree and landmark they'd be in. */
function clear(f: Forest, p: Spot): { p: Spot; from: Spot | null } {
  let at = p;
  let from: Spot | null = null;
  const out = (o: Spot, room: number) => {
    const [dx, dy] = [at.x - o.x, at.y - o.y];
    if (Math.abs(dx) >= room || Math.abs(dy) >= room) return;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d >= room) return;
    from = o;
    at =
      d < 1e-6 ? { x: o.x + room, y: o.y } : { x: o.x + (dx / d) * room, y: o.y + (dy / d) * room };
  };
  for (const t of f.trees) out(t, ROOM.tree);
  for (const m of f.marks) out(m, ROOM.mark);
  return { p: at, from };
}

/** A step this way, round whatever's there. */
function walk(f: Forest, w: Spot, vx: number, vy: number, far: number): Spot {
  const to = { x: w.x + vx * far, y: w.y + vy * far };
  const first = clear(f, to);
  if (!first.from) return to;
  const [gx, gy] = [first.p.x - w.x, first.p.y - w.y];
  const gone = gx * vx + gy * vy;
  if (gone > far * 0.6) return first.p;
  // Head on: round the side they're nearer to.
  const [nx, ny] = [w.x - first.from.x, w.y - first.from.y];
  const side = vy * nx - vx * ny >= 0 ? 1 : -1;
  const n = Math.sqrt(nx * nx + ny * ny) || 1;
  const round = { x: w.x + (-ny / n) * side * far, y: w.y + (nx / n) * side * far };
  return clear(f, round).p;
}

function stepWalker(s: MapState, w: Walker, i: number, time: number, dt: number): Walker {
  if (w.there) return w;
  if (w.lostAt !== null && time < w.lostAt + MC.lostSec) return w;
  let vx = 0;
  let vy = 0;
  for (const way of [0, 1, 2, 3] as const) {
    // Two ways that cancel out: the newer one counts.
    const other = ((way + 2) % 4) as Way;
    const k = w.held.indexOf(way);
    const o = w.held.indexOf(other);
    if (k < 0 || (o >= 0 && o < k)) continue;
    vx += STEP[way]![0];
    vy += STEP[way]![1];
  }
  if (!vx && !vy) return w.walking ? { ...w, walking: false } : w;
  if (vx && vy) [vx, vy] = [vx * Math.SQRT1_2, vy * Math.SQRT1_2];
  const p = walk(s.forest, w, vx, vy, MC.speed * dt);
  const trail = s.forest.trails[i]!;
  const face: Way = vx ? (vx > 0 ? 1 : 3) : vy > 0 ? 2 : 0;
  const { off, at } = along(trail, p);
  if (off > MC.offTiles + 0.5) {
    const back = clear(s.forest, pointAt(trail, w.safe)).p;
    return {
      ...w,
      ...back,
      face: 2,
      walking: false,
      lostAt: time,
      steps: [...w.steps, [p.x, p.y], [back.x, back.y]],
    };
  }
  // Only what's next: never on to a later part of the trail.
  const far = at > w.far && at < w.far + 3 ? at : w.far;
  let { safe } = w;
  for (const m of s.forest.marks) {
    const by = along(trail, m);
    if (by.off <= 2.6 && by.at <= far && by.at > safe) safe = by.at;
  }
  const last = w.steps[w.steps.length - 1]!;
  const [dx, dy] = [p.x - last[0], p.y - last[1]];
  const flag = trail[trail.length - 1]!;
  const [ex, ey] = [p.x - flag.x, p.y - flag.y];
  return {
    ...w,
    ...p,
    face,
    walking: true,
    far,
    safe,
    there: ex * ex + ey * ey < MC.flagTiles ** 2,
    steps: dx * dx + dy * dy >= 0.25 ? [...w.steps, [p.x, p.y]] : w.steps,
  };
}

function step(was: MapState, dt: number): MapState {
  if (was.over) return was;
  const time = was.time + dt;
  if (was.end)
    return { ...was, time, over: time >= was.end.at + (was.end.won ? MC.doneSec : MC.answerSec) };
  const left = Math.max(0, was.left - dt);
  const walkers = was.walkers.map((w, i) => stepWalker(was, w, i, time, dt));
  const s = { ...was, time, left, walkers };
  if (walkers.every((w) => w.there)) return { ...s, end: { won: true, at: time } };
  return left <= 0 ? { ...s, end: { won: false, at: time } } : s;
}

function act(s: MapState, a: MapAct, place: number): MapState {
  if (s.end) return s;
  const i = walkerAt(place);
  if (a.k === 'hand') return i === null && !s.handed ? { ...s, handed: true } : s;
  const w = i === null ? undefined : s.walkers[i];
  if (!w || a.ways.join() === w.held.join()) return s;
  return {
    ...s,
    walkers: s.walkers.map((o, k) => (k === i ? { ...o, held: [...a.ways] } : o)),
  };
}

/** How much of their trails everyone's walked, 0 to 1. */
export const wayDone = (s: MapState): number =>
  s.walkers.reduce((n, w, i) => n + (w.there ? 1 : w.far / lengthOf(s.forest.trails[i]!)), 0) /
  s.walkers.length;

export const MAP_RULES: CoopRules<MapState, MapAct> = {
  sec: 1 / 60,
  step,
  act,
  over: (s) => s.over,
};
