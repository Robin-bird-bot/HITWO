/**
 * Berry Patch, rebuilt (53-dec-7-fixes-games-and-dodge-weather.md, section
 * 13; first 48-hikers-games-and-gallery.md, section 9.5): a challenge, a
 * maze chase in a hand-made hedge maze (`mazes.ts`). Forest and Wildlife.
 *
 * - **Fill the basket.** Walk the dirt path picking the berries (arrows or
 *   WASD, held; the hiker stops when let go). The basket's goal is the
 *   tier's share ([60–100%]) of the berries the hikers can still get: the
 *   ones the black bear eats don't count.
 * - **The bears** come out of the den one at a time, none for the first [3] s
 *   of a hiker's go. One of each, by tier ([1, 2, 3, 4, 4], in this order):
 *   the big bear comes straight for you, the cub aims [4] tiles ahead of
 *   where you're going, the grizzly guards his quarter and charges within
 *   [5] tiles, and the black bear heads for the berries nearest you and
 *   stops to eat them ([1] s a bunch). Each chases for [8] s, then wanders
 *   for [4] s (`bears.ts`).
 * - **Tall grass:** standing still in it for [1] s hides the hiker. Bears that
 *   can't see them wander instead (the grizzly still guards).
 * - **Honey:** walk over a pot to carry it (one at a time); E or Space drops
 *   it as a lure. Bears within [6] tiles go to it and eat for [5] s, and
 *   can be walked past then.
 * - **The whole party shares one patch.** A bear that catches the hiker ends
 *   their turn (they fail) and the next starts at the start with the bears
 *   back in the den. Fill the basket and everyone not caught passes.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, seedRng } from '../../engine/rng';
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
import { isTier, type MinigameResult, type MinigameSettings, type Tier } from '../types';
import { bearStep, hikerTile, isHidden } from './bears';
import {
  DIRS,
  distances,
  isPath,
  keyOf,
  nearestPath,
  pickMaze,
  step,
  xOf,
  yOf,
  type Maze,
} from './mazes';

const BP = BALANCE.minigames.berryPatch;

export type Dir = 0 | 1 | 2 | 3;
export type BearKind = 'big' | 'cub' | 'grizzly' | 'black';
/** The bears in the order the tiers bring them. */
export const BEAR_KINDS: readonly BearKind[] = ['big', 'cub', 'grizzly', 'black'];

/** What a bear is up to (`bears.ts`). */
export type BearMode =
  'den' | 'chase' | 'cut' | 'charge' | 'guard' | 'berries' | 'wander' | 'lure' | 'eat';

export interface Mover {
  x: number;
  y: number;
  /** The way it's walking to the next tile, and how far along (0–1). */
  dir: Dir | null;
  k: number;
}

export interface Bear extends Mover {
  kind: BearKind;
  /** Play time it leaves the den. */
  leaveAt: number;
  /** Out of the den (bears never go back in). */
  out: boolean;
  /** Eating until this play time: a bunch of berries or a lure. */
  eatUntil: number;
  eating: 'berries' | 'lure' | null;
  mode: BearMode;
}

/** A honey pot dropped as a lure. */
export interface Lure {
  tile: number;
  /** Where the pot was picked up. */
  from: number;
  /** Eaten up at this play time (set when the first bear starts eating). */
  until: number | null;
}

/** Ready-made scenes for the testing tab's stills and screenshots. */
export type Setup = 'out' | 'hiding' | 'lure';

export interface BerryPatchOptions {
  tier: Tier;
  /** How many bears (the first of `BEAR_KINDS`); the tier's when missing. */
  bears?: number;
  /** One bear on its own. */
  only?: BearKind;
  /** A maze by id (`MAZES`); one by seed when missing. */
  maze?: string;
  setup?: Setup;
}

export interface BerryPatchState {
  tier: Tier;
  maze: Maze;
  turns: Turns;
  hiker: Mover;
  /** The way the hiker last walked: the cub aims ahead of it. */
  facing: Dir;
  /** The way held (the hiker turns there when it can), or none: they stop at the next tile. */
  want: Dir | null;
  /** Seconds the hiker has stood still. */
  still: number;
  /** The honey pot carried (the tile it was picked up from), or -1. */
  carrying: number;
  kinds: readonly BearKind[];
  bears: Bear[];
  /** The quarter the grizzly guards (0 top left, 1 top right, 2 bottom left, 3 bottom right). */
  guard: number;
  berries: Set<number>;
  honey: Set<number>;
  lures: Lure[];
  total: number;
  /** Berries the hikers picked, and the ones the bears ate. */
  picked: number;
  bearAte: number;
  /** Bites the bears took (berries and lures), for the NOM sound. */
  noms: number;
  /** Seconds played (not counting hand-offs), and when this hiker's go began. */
  play: number;
  goStart: number;
  caught: string[];
  caughtAt: number;
  won: boolean;
  time: number;
  over: boolean;
  rng: RngState;
}

const tierOf = (v: unknown): Tier => (isTier(v) ? v : 1);
const asNumber = (v: unknown): number | undefined =>
  typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : undefined;
const isKind = (v: unknown): v is BearKind => BEAR_KINDS.includes(v as BearKind);
const isSetup = (v: unknown): v is Setup => v === 'out' || v === 'hiding' || v === 'lure';

/** The game's options from the testing tab's settings (numbers may come as text from a link). */
export function optionsFrom(settings: MinigameSettings): BerryPatchOptions {
  const bears = asNumber(settings.bears);
  return {
    tier: tierOf(settings.tier),
    ...(bears !== undefined && Number.isFinite(bears) ? { bears } : {}),
    ...(isKind(settings.bear) ? { only: settings.bear } : {}),
    ...(typeof settings.maze === 'string' && settings.maze !== 'auto'
      ? { maze: settings.maze }
      : {}),
    ...(isSetup(settings.setup) ? { setup: settings.setup } : {}),
  };
}

/** The bears in play: one alone, or the first [1, 2, 3, 4, 4] by tier (or the Bears setting). */
export function bearsIn(o: Pick<BerryPatchOptions, 'tier' | 'bears' | 'only'>): BearKind[] {
  if (o.only) return [o.only];
  const n = Math.round(o.bears ?? BP.tiers[o.tier].bears);
  return BEAR_KINDS.slice(0, Math.max(1, Math.min(BEAR_KINDS.length, n)));
}

const at = (m: Maze, k: number): Mover => ({ x: xOf(m, k), y: yOf(m, k), dir: null, k: 0 });

/** The bears back in the den for a hiker's go that begins at `goStart`. */
function freshBears(m: Maze, kinds: readonly BearKind[], goStart: number): Bear[] {
  return kinds.map((kind, i) => ({
    ...at(m, m.den[0]!),
    kind,
    leaveAt: goStart + BP.denSec + i * BP.denStagger,
    out: false,
    eatUntil: 0,
    eating: null,
    mode: 'den',
  }));
}

export function newBerryPatch(
  options: BerryPatchOptions,
  order: readonly string[],
  seed: number,
): BerryPatchState {
  const rng = seedRng(seed);
  const maze = pickMaze(rng, options.maze);
  const kinds = bearsIn(options);
  const berries = new Set(maze.berries);
  const s: BerryPatchState = {
    tier: options.tier,
    maze,
    turns: newTurns(order),
    hiker: at(maze, maze.start),
    facing: 0,
    want: null,
    still: 0,
    carrying: -1,
    kinds,
    bears: freshBears(maze, kinds, 0),
    guard: int(rng, 0, 3),
    berries,
    honey: new Set(maze.honey),
    lures: [],
    total: berries.size,
    picked: 0,
    bearAte: 0,
    noms: 0,
    play: 0,
    goStart: 0,
    caught: [],
    caughtAt: -9,
    won: false,
    time: 0,
    over: order.length === 0,
    rng,
  };
  return options.setup ? setUp(s, options.setup) : s;
}

/** The basket's goal: the tier's share of the berries the hikers can still get. */
export const goal = (s: BerryPatchState): number =>
  Math.ceil(BP.tiers[s.tier].need * (s.total - s.bearAte));

/** Where a mover is drawn (tiles, fractional). */
export const posOf = (v: Mover): { x: number; y: number } =>
  v.dir === null
    ? { x: v.x, y: v.y }
    : { x: v.x + DIRS[v.dir][0] * v.k, y: v.y + DIRS[v.dir][1] * v.k };

/** Hidden: standing still in tall grass for [1] s. */
export const hidden = isHidden;

const opens = (m: Maze, v: Mover, d: Dir) => isPath(m, v.x + DIRS[d][0], v.y + DIRS[d][1]);

/** Hold a way (or let go: null). Turning straight back happens at once, even between tiles. */
export function steer(s: BerryPatchState, d: Dir | null): BerryPatchState {
  if (s.over) return s;
  const h = s.hiker;
  if (d !== null && h.dir !== null && d === (h.dir + 2) % 4) {
    const hiker =
      h.k > 0
        ? { x: h.x + DIRS[h.dir][0], y: h.y + DIRS[h.dir][1], dir: d, k: 1 - h.k }
        : { ...h, dir: opens(s.maze, h, d) ? d : null };
    return { ...s, want: d, hiker, facing: hiker.dir ?? s.facing };
  }
  return s.want === d ? s : { ...s, want: d };
}

/** E or Space: drop the honey pot carried, as a lure on the hiker's tile. */
export function dropHoney(s: BerryPatchState): BerryPatchState {
  if (s.over || s.carrying < 0 || !playing(s.turns)) return s;
  const lure: Lure = { tile: hikerTile(s), from: s.carrying, until: null };
  return { ...s, carrying: -1, lures: [...s.lures, lure] };
}

/** The hiker walks: turns where they can, eats berries and picks up honey on arriving. */
function walk(s: BerryPatchState, dt: number): BerryPatchState {
  const m = s.maze;
  let h = s.hiker;
  let { facing, picked, carrying } = s;
  const berries = s.berries;
  const honey = s.honey;
  let arrived = h.dir === null;
  let spare = 0;
  if (h.dir !== null) {
    const k = h.k + BP.speed * dt;
    if (k < 1) h = { ...h, k };
    else {
      h = { x: h.x + DIRS[h.dir][0], y: h.y + DIRS[h.dir][1], dir: h.dir, k: 0 };
      spare = k - 1;
      arrived = true;
      const tile = keyOf(m, h.x, h.y);
      if (berries.delete(tile)) picked++;
      if (carrying < 0 && honey.delete(tile)) carrying = tile;
    }
  }
  if (arrived) {
    const w = s.want;
    let dir: Dir | null = null;
    if (w !== null && opens(m, h, w)) dir = w;
    else if (w !== null && h.dir !== null && opens(m, h, h.dir)) dir = h.dir;
    h = { ...h, dir, k: dir === null ? 0 : spare };
    if (dir !== null) facing = dir;
  }
  const still = h.dir === null ? s.still + dt : 0;
  return { ...s, hiker: h, facing, picked, carrying, still };
}

/** The hiker is caught: they fail, and the next one starts with the bears back in the den. */
function caughtNow(s: BerryPatchState): BerryPatchState {
  const id = current(s.turns)!;
  const turns = endTurn(s.turns, false);
  const caught = [...s.caught, id];
  const base = { ...s, turns, caught, caughtAt: s.time };
  if (allDone(turns)) return { ...base, over: true };
  const honey = new Set(s.honey);
  // A pot carried goes back where it was.
  if (s.carrying >= 0) honey.add(s.carrying);
  return {
    ...base,
    hiker: at(s.maze, s.maze.start),
    facing: 0,
    want: null,
    still: 0,
    carrying: -1,
    honey,
    bears: freshBears(s.maze, s.kinds, s.play),
    goStart: s.play,
  };
}

export function tick(s0: BerryPatchState, dt: number): BerryPatchState {
  if (s0.over) return s0;
  let s: BerryPatchState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  s = { ...s, play: s.play + dt, berries: new Set(s.berries), honey: new Set(s.honey) };
  s = walk(s, dt);
  // Lures eaten up are gone.
  const lures = s.lures.filter((l) => l.until === null || s.play < l.until).map((l) => ({ ...l }));
  const rng: RngState = [...s.rng];
  const out = { ...s, lures, rng };
  out.bears = s.bears.map((b) => bearStep(out, b, dt, rng));
  if (out.picked >= goal(out)) {
    // Everyone not caught passes, the ones still waiting too.
    const done = Object.fromEntries(out.turns.order.map((id) => [id, !out.caught.includes(id)]));
    return {
      ...out,
      won: true,
      over: true,
      turns: { ...out.turns, at: out.turns.order.length, done, handoff: 0 },
    };
  }
  const h = posOf(out.hiker);
  for (const b of out.bears) {
    if (!b.out || b.eating === 'lure') continue;
    const p = posOf(b);
    if (Math.hypot(p.x - h.x, p.y - h.y) < BP.catchTiles) return caughtNow(out);
  }
  return out;
}

export const result = (s: BerryPatchState): MinigameResult =>
  quickResult(s.turns.order, (id) => s.won && !s.caught.includes(id));

// ── Ready-made scenes (the testing tab's Start with) ─────────────────────────

/** Where each bear stands in a ready-made scene, as shares of the patch. */
const SPOTS: Readonly<Record<BearKind, readonly [number, number]>> = {
  big: [0.5, 0.25],
  cub: [0.3, 0.55],
  grizzly: [0.1, 0.12],
  black: [0.75, 0.55],
};

/** The tile with three or more ways out nearest a spot. */
function nearestJunction(m: Maze, x: number, y: number): number {
  let best = -1;
  m.ground.forEach((_, k) => {
    if ([0, 1, 2, 3].filter((d) => step(m, k, d) >= 0).length < 3) return;
    if (!isPath(m, xOf(m, k), yOf(m, k))) return;
    const d = (t: number) => Math.hypot(xOf(m, t) - x, yOf(m, t) - y);
    if (best < 0 || d(k) < d(best)) best = k;
  });
  return best >= 0 ? best : nearestPath(m, x, y);
}

function setUp(s: BerryPatchState, setup: Setup): BerryPatchState {
  const m = s.maze;
  const berries = new Set(s.berries);
  const honey = new Set(s.honey);
  let { picked, bearAte, noms } = s;
  const lures: Lure[] = [];
  let hiker = s.hiker;
  let still = 0;
  // The grizzly stands in the quarter he guards.
  const spot = (kind: BearKind): number => {
    const [fx, fy] = SPOTS[kind];
    const gx = s.guard % 2 ? 1 - fx : fx;
    const gy = s.guard >= 2 ? 1 - fy : fy;
    const [x, y] = kind === 'grizzly' ? [gx, gy] : [fx, fy];
    return nearestPath(m, x * (m.cols - 1), y * (m.rows - 1));
  };
  const bears: Bear[] = s.bears.map((b) => ({ ...b, out: true, leaveAt: -1, mode: 'wander' }));
  if (setup === 'lure') {
    // On a crossing of paths near the bottom middle, where the bears have room round it.
    const tile = nearestJunction(m, (m.cols - 1) / 2, m.rows - 4);
    if (berries.delete(tile)) picked++;
    // The pot nearest the lure is the one used.
    const dist = distances(m, tile);
    const used = [...honey].sort((a, b) => dist[a]! - dist[b]!)[0]!;
    honey.delete(used);
    lures.push({ tile, from: used, until: BP.lureSec });
    for (const b of bears)
      Object.assign(b, at(m, tile), { eating: 'lure', eatUntil: BP.lureSec, mode: 'eat' });
    noms++;
    // The hiker three steps off, to the side of it.
    let away = -1;
    dist.forEach((d, k) => {
      const side = (t: number) => Math.abs(xOf(m, t) - xOf(m, tile));
      if (d === 3 && (away < 0 || side(k) > side(away))) away = k;
    });
    hiker = at(m, away >= 0 ? away : m.start);
  } else {
    bears.forEach((b) => {
      let tile = spot(b.kind);
      if (b.kind === 'black') {
        // The black bear on a bunch of berries, eating.
        const [fx, fy] = SPOTS.black;
        const near = [...berries].sort(
          (a, c) =>
            Math.hypot(xOf(m, a) - fx * (m.cols - 1), yOf(m, a) - fy * (m.rows - 1)) -
            Math.hypot(xOf(m, c) - fx * (m.cols - 1), yOf(m, c) - fy * (m.rows - 1)),
        )[0];
        if (near !== undefined) {
          tile = near;
          berries.delete(near);
          bearAte++;
          noms++;
          Object.assign(b, { eating: 'berries', eatUntil: BP.blackEatSec, mode: 'eat' });
        }
      }
      Object.assign(b, at(m, tile));
    });
    if (setup === 'hiding') {
      // The tall grass nearest the start, the hiker standing still in it.
      const dist = distances(m, m.start);
      let grass = -1;
      for (let k = 0; k < m.ground.length; k++)
        if (m.ground[k] === 'grass' && dist[k]! >= 0 && (grass < 0 || dist[k]! < dist[grass]!))
          grass = k;
      if (grass >= 0) {
        hiker = at(m, grass);
        still = BP.grassSec;
      }
    }
  }
  return { ...s, hiker, still, bears, berries, honey, lures, picked, bearAte, noms };
}
