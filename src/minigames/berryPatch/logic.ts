/**
 * Berry Patch (docs/design/48-hikers-games-and-gallery.md, section 9.5): a
 * challenge, Pac-Man in a hedge maze. Forest and Wildlife.
 *
 * - **Eat the berries** along the paths (arrows or WASD, or swipe/tap
 *   toward a way; turns wait until the hiker can make them).
 * - **Bears** ([1, 2, 2, 3, 4] by tier) come out of the den: they chase for
 *   [8 s], then wander to their corners for [4 s]. A bear that catches the
 *   hiker ends their turn: they fail.
 * - **Honey pots** in the four corners send the bears running ([7 s] at
 *   Tier I, less higher up); catch one then and it goes back to the den.
 * - **The whole party shares one patch.** Berries eaten stay eaten; a
 *   caught hiker's place goes to the next in line. Eat [60–100%] of the
 *   berries and everyone not caught passes; everyone caught, everyone fails.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  allDone,
  current,
  endTurn,
  newTurns,
  playing,
  quickResult,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier } from '../types';
import { DIRS, isPath, makeMaze, type Maze } from './maze';

const BP = BALANCE.minigames.berryPatch;

export type Dir = 0 | 1 | 2 | 3;
export interface Mover {
  x: number;
  y: number;
  /** The cell it's heading to, and how far along (0–1). */
  dir: Dir | null;
  k: number;
}
export interface Bear extends Mover {
  home: readonly [number, number];
  /** Back in the den until this time. */
  denUntil: number;
}

export interface BerryPatchState {
  tier: Tier;
  maze: Maze;
  turns: Turns;
  hiker: Mover;
  want: Dir | null;
  bears: Bear[];
  berries: Set<number>;
  honey: Set<number>;
  total: number;
  need: number;
  scaredUntil: number;
  /** Seconds into this hiker's go (for chase and scatter). */
  clock: number;
  caught: string[];
  caughtAt: number;
  won: boolean;
  time: number;
  over: boolean;
  rng: RngState;
}

const cellKey = (m: Maze, x: number, y: number) => y * m.cols + x;

function freshBears(m: Maze, tier: Tier, time: number): Bear[] {
  return Array.from({ length: BP.tiers[tier].bears }, (_, k) => {
    const [x, y] = m.den[k % m.den.length]!;
    return {
      x,
      y,
      dir: null,
      k: 0,
      home: m.corners[k % m.corners.length]!,
      denUntil: time + 1 + k * 1.5,
    };
  });
}

export function newBerryPatch(
  options: { tier: Tier },
  order: readonly string[],
  seed: number,
): BerryPatchState {
  const rng = seedRng(seed);
  const maze = makeMaze(rng, BP.cols, BP.rows);
  const honey = new Set(maze.corners.map(([x, y]) => cellKey(maze, x, y)));
  const berries = new Set<number>();
  const denKeys = new Set(maze.den.map(([x, y]) => cellKey(maze, x, y)));
  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const k = cellKey(maze, x, y);
      if (
        isPath(maze, x, y) &&
        !denKeys.has(k) &&
        !honey.has(k) &&
        !(x === maze.start[0] && y === maze.start[1])
      )
        berries.add(k);
    }
  }
  return {
    tier: options.tier,
    maze,
    turns: newTurns(order),
    hiker: { x: maze.start[0], y: maze.start[1], dir: null, k: 0 },
    want: null,
    bears: freshBears(maze, options.tier, 0),
    berries,
    honey,
    total: berries.size,
    need: Math.ceil(berries.size * BP.tiers[options.tier].need),
    scaredUntil: 0,
    clock: 0,
    caught: [],
    caughtAt: -9,
    won: false,
    time: 0,
    over: order.length === 0,
    rng,
  };
}

export const eaten = (s: BerryPatchState): number => s.total - s.berries.size;

export function steer(s: BerryPatchState, d: Dir): BerryPatchState {
  return s.over ? s : { ...s, want: d };
}

const opens = (m: Maze, x: number, y: number, d: Dir) => isPath(m, x + DIRS[d][0], y + DIRS[d][1]);
/** Where a mover is drawn (cells, fractional). */
export const posOf = (v: Mover): { x: number; y: number } =>
  v.dir === null
    ? { x: v.x, y: v.y }
    : { x: v.x + DIRS[v.dir][0] * v.k, y: v.y + DIRS[v.dir][1] * v.k };

/** A bear's next way at a cell: toward its target, never straight back unless it must. */
function bearDir(
  s: BerryPatchState,
  b: Bear,
  scared: boolean,
  chase: boolean,
  rng: RngState,
): Dir | null {
  const m = s.maze;
  const back = b.dir === null ? -1 : (b.dir + 2) % 4;
  const ways = ([0, 1, 2, 3] as Dir[]).filter((d) => opens(m, b.x, b.y, d));
  const choices = ways.filter((d) => d !== back);
  const from = choices.length ? choices : ways;
  if (!from.length) return null;
  const h = posOf(s.hiker);
  const [tx, ty] = chase ? [h.x, h.y] : b.home;
  // Low tiers wander off the trail now and then.
  if (!scared && nextFloat(rng) < 0.35 - s.tier * 0.06)
    return from[Math.floor(nextFloat(rng) * from.length)]!;
  const score = (d: Dir) => Math.hypot(b.x + DIRS[d][0] - tx, b.y + DIRS[d][1] - ty);
  return from.reduce((best, d) =>
    (scared ? score(d) > score(best) : score(d) < score(best)) ? d : best,
  );
}

function advance<V extends Mover>(v: V, speed: number, dt: number): { v: V; arrived: boolean } {
  if (v.dir === null) return { v, arrived: true };
  const k = v.k + speed * dt;
  if (k < 1) return { v: { ...v, k }, arrived: false };
  return { v: { ...v, x: v.x + DIRS[v.dir][0], y: v.y + DIRS[v.dir][1], k: 0 }, arrived: true };
}

function caughtNow(s: BerryPatchState): BerryPatchState {
  const id = current(s.turns)!;
  const turns = endTurn(s.turns, false);
  const caught = [...s.caught, id];
  const base = { ...s, turns, caught, caughtAt: s.time };
  if (allDone(turns)) return { ...base, over: true };
  return {
    ...base,
    hiker: { x: s.maze.start[0], y: s.maze.start[1], dir: null, k: 0 },
    want: null,
    bears: freshBears(s.maze, s.tier, s.time + 1.2),
    scaredUntil: 0,
    clock: 0,
  };
}

export function tick(s0: BerryPatchState, dt: number): BerryPatchState {
  if (s0.over) return s0;
  const s = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  const m = s.maze;
  const t = BP.tiers[s.tier];
  const rng: RngState = [...s.rng];
  const clock = s.clock + dt;
  // The hiker.
  let hiker = s.hiker;
  const { want } = s;
  let { scaredUntil } = s;
  const berries = new Set(s.berries);
  const honey = new Set(s.honey);
  const step = advance(hiker, BP.speed, dt);
  hiker = step.v;
  if (step.arrived) {
    const k = cellKey(m, hiker.x, hiker.y);
    berries.delete(k);
    if (honey.delete(k)) scaredUntil = s.time + t.honeySec;
    if (want !== null && opens(m, hiker.x, hiker.y, want)) hiker = { ...hiker, dir: want };
    else if (hiker.dir === null || !opens(m, hiker.x, hiker.y, hiker.dir))
      hiker = { ...hiker, dir: null };
  }
  // The bears.
  const scared = s.time < scaredUntil;
  const cycle = BP.chaseSec + BP.scatterSec;
  const chase = clock % cycle < BP.chaseSec;
  const bears = s.bears.map((b0) => {
    if (s.time < b0.denUntil) return b0;
    const st = advance(b0, BP.speed * t.bearSpeed * (scared ? 0.6 : 1), dt);
    let b = st.v;
    if (st.arrived) b = { ...b, dir: bearDir({ ...s, hiker }, b, scared, chase, rng) };
    return b;
  });
  const out: BerryPatchState = {
    ...s,
    rng,
    hiker,
    want,
    bears,
    berries,
    honey,
    scaredUntil,
    clock,
  };
  if (eaten(out) >= out.need) {
    // Everyone not caught passes, the ones still waiting too.
    const done = Object.fromEntries(out.turns.order.map((id) => [id, !out.caught.includes(id)]));
    return {
      ...out,
      won: true,
      over: true,
      turns: { ...out.turns, at: out.turns.order.length, done, handoff: 0 },
    };
  }
  const h = posOf(hiker);
  for (let i = 0; i < bears.length; i++) {
    const b = bears[i]!;
    if (out.time < b.denUntil) continue;
    const p = posOf(b);
    if (Math.hypot(p.x - h.x, p.y - h.y) > 0.6) continue;
    if (scared) {
      const [dx, dy] = m.den[i % m.den.length]!;
      bears[i] = { ...b, x: dx, y: dy, dir: null, k: 0, denUntil: out.time + BP.denSec };
      continue;
    }
    return caughtNow(out);
  }
  return out;
}

export const result = (s: BerryPatchState): MinigameResult =>
  quickResult(s.turns.order, (id) => s.won && !s.caught.includes(id));
