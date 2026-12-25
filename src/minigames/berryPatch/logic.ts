/**
 * Berry Patch, rebuilt (53-dec-7-fixes-games-and-dodge-weather.md, section
 * 13; first 48-hikers-games-and-gallery.md, section 9.5): a challenge, a
 * maze chase in a hand-made hedge maze (`mazes.ts`). Forest and Wildlife.
 *
 * - **Fill the baskets** (Dec 8, 57-minigame-changes.md, section 4; Dec 9,
 *   58-hikers-unlocks-and-crafters.md, section 22). Every berry is a
 *   hiker's: they're dealt in turn (shuffled, seeded), each drawn in its
 *   hiker's color. Walk the dirt path (arrows or WASD, held; the hiker stops
 *   when let go) picking **any berry**: each counts for the hiker of its
 *   color, whoever picks it. Each hiker's goal is the tier's share
 *   ([0.6–0.95]) of their berries, set at the start.
 * - **The pool:** the hikers still in it. Reaching a goal passes a hiker and
 *   takes them out (they can't fail any more, and never need a go); if
 *   they're playing, the next hiker in the pool starts (BASKET FULL!). A
 *   catch fails the hiker playing and takes them out. Either way, their
 *   berries still on the ground change, each to a hiker still in the pool
 *   at random, blinking from the old color for [0.6] s. The game ends when
 *   the pool is empty.
 * - **The bears** come out of the den one at a time, none for the first [3] s
 *   of a hiker's go. One of each, by tier ([1, 2, 3, 4, 4], in this order):
 *   the big bear comes straight for you, the cub aims [4] tiles ahead of
 *   where you're going, the grizzly guards his quarter and charges within
 *   [5] tiles, and the black bear heads for the spare berries nearest you
 *   and stops to eat them ([1] s a bunch): only berries a hiker can lose
 *   and still reach their goal with [2] over. Each chases for [8] s, then
 *   wanders for [4] s (`bears.ts`).
 * - **Tall grass:** standing still in it for [0.5] s hides the hiker, and a
 *   hidden hiker can't be caught. Bears that can't see them wander instead
 *   (the grizzly still guards).
 * - **Honey:** walk over a pot to carry it (one at a time); E or Space drops
 *   it as a lure. Bears within [6] tiles go to it and eat for [5] s, and
 *   can be walked past then.
 * - **The whole party shares one patch and one clock:** [45–55] s a hiker,
 *   running while someone plays (not in the hand-offs). After a go the next
 *   hiker in the pool starts at the start with the bears back in the den.
 *   Time's up: everyone still in the pool fails.
 *
 * - **Pass and play** (72-pass-and-play.md, section 7.4): a player's hikers
 *   share one color, so the berries are dealt to the players (`team`, keyed
 *   by each player's first hiker) and count together: the player's goal is
 *   the sum of their hikers', and reaching it passes all of them. A catch
 *   still fails only the hiker caught; their player's berries change color
 *   only when none of that player's hikers is left in the pool.
 * - **Online** (88-minigames-online.md, section 3): one patch, with a hiker
 *   out for each player at once (`pickers.ts`), and a player's hikers
 *   counting together as above. Each bear goes for the hiker nearest it that
 *   it can see. When a go ends, that player's next hiker starts at the start
 *   while the others play on: the bears stay out, but leave them alone for
 *   the first [3] s. The clock runs while anyone plays.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  allDone,
  current,
  newTurns,
  playing,
  quickResult,
  tickTurns,
  type Turns,
} from '../quick/turns';
import { isTier, type MinigameResult, type MinigameSettings, type Tier } from '../types';
import type { SharedRules } from '../shared';
import { bearStep, hikerTile, isHidden } from './bears';
import {
  inForm,
  isFresh,
  isUp,
  nextOf,
  putBack,
  seatsOf,
  viewOf,
  withPickers,
  type BerryGame,
  type Picker,
} from './pickers';
import { finished, goal, isSpare, pickedBy, spareOwners, teamOf } from './spare';
import { teamsOf, type Side } from '../coop';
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
const Q = BALANCE.minigames.quick;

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

/**
 * Berries that changed color when their hiker left the pool (58 section
 * 22): they blink from `from`'s color to their new one for [0.6] s from `at`.
 */
export interface Recolor {
  at: number;
  from: string;
  tiles: readonly number[];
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
  /** Pass and play (72, section 7.4): each hiker's player; a player's hikers count together. */
  coop?: Readonly<Record<string, Side>>;
  /** Online: each hiker's player's seat; a player's hikers count together, as in pass and play. */
  seats?: Readonly<Record<string, number>>;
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
  /** Whose each berry is (its tile to the hiker's id), dealt at the start. */
  owner: Map<number, string>;
  /** Each hiker's goal: the tier's share of their berries, fixed at the start. */
  need: Readonly<Record<string, number>>;
  /** Pass and play: each hiker's player's first hiker, whose the berries are (`teamOf`). */
  team?: Readonly<Record<string, string>>;
  honey: Set<number>;
  lures: Lure[];
  total: number;
  /** Berries each hiker picked, and the ones the bears ate. */
  picked: Readonly<Record<string, number>>;
  bearAte: number;
  /** Bites the bears took (berries and lures), for the NOM sound. */
  noms: number;
  /** Seconds played (not counting hand-offs), and when this hiker's go began. */
  play: number;
  goStart: number;
  /** The party's clock: seconds left (it runs only while someone plays). */
  clock: number;
  /** Hikers who reached their goal, and when the one playing last did (the BASKET FULL! banner). */
  passed: string[];
  passedAt: number;
  caught: string[];
  caughtAt: number;
  /** Hikers filled by someone else's picking, and when (the PASSED! pop over their row). */
  filled: readonly { id: string; at: number }[];
  /** Berries changing color as their hiker left the pool, still blinking or lately. */
  recolors: readonly Recolor[];
  /** Every hiker passed. */
  won: boolean;
  time: number;
  over: boolean;
  rng: RngState;
  /** Online: each player's own, by seat (the same fields above aren't used; see `viewOf`). */
  pickers?: Readonly<Record<number, Picker>>;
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

/** The party's clock at the start: [45–55] s a hiker, times the hikers. */
export const clockFor = (tier: Tier, hikers: number): number =>
  BP.tiers[tier].clockSec * Math.max(1, hikers);

/** "1:24": the clock's seconds, rounded up, as minutes and seconds. */
export function clockText(sec: number): string {
  const t = Math.max(0, Math.ceil(sec - 1e-9));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

/**
 * The berries dealt to the hikers in turn, from a seeded shuffle, so each
 * has an even share (±1) spread over the patch.
 */
function deal(rng: RngState, berries: readonly number[], order: readonly string[]) {
  const owner = new Map<number, string>();
  if (order.length === 0) return owner;
  shuffle(rng, berries).forEach((k, i) => owner.set(k, order[i % order.length]!));
  return owner;
}

/** Pass and play: the berries dealt to each hiker become their player's (the first hiker's key). */
function toTeams(owner: Map<number, string>, team: Readonly<Record<string, string>>) {
  return new Map([...owner].map(([k, id]) => [k, team[id] ?? id] as const));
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
  const guard = int(rng, 0, 3);
  const dealt = deal(rng, maze.berries, order);
  const own: Record<string, number> = {};
  for (const id of dealt.values()) own[id] = (own[id] ?? 0) + 1;
  const goalOf = (id: string) => Math.ceil(BP.tiers[options.tier].need * (own[id] ?? 0) - 1e-9);
  // Pass and play: the players' berries, and each player's goal the sum of their hikers'.
  const owners = options.seats ?? options.coop;
  const team = owners ? teamsOf(order, owners) : undefined;
  const owner = team ? toTeams(dealt, team) : dealt;
  const need: Record<string, number> = {};
  for (const id of order) need[team?.[id] ?? id] = (need[team?.[id] ?? id] ?? 0) + goalOf(id);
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
    guard,
    berries,
    owner,
    need,
    ...(team ? { team } : {}),
    honey: new Set(maze.honey),
    lures: [],
    total: berries.size,
    picked: Object.fromEntries(Object.keys(need).map((id) => [id, 0])),
    bearAte: 0,
    noms: 0,
    play: 0,
    goStart: 0,
    clock: clockFor(options.tier, order.length),
    passed: [],
    passedAt: -9,
    caught: [],
    caughtAt: -9,
    filled: [],
    recolors: [],
    won: false,
    time: 0,
    over: order.length === 0,
    rng,
  };
  const out = options.setup ? setUp(s, options.setup) : s;
  return options.seats ? withPickers(out, options.seats) : out;
}

export { goal, isSpare, leftOf, pickedBy, spareOwners } from './spare';

/** A hiker still in the pool: not passed, caught or out of time. */
export const inPool = (s: BerryPatchState, id: string): boolean =>
  s.turns.order.includes(id) && !(id in s.turns.done);

/** The hikers still in the pool, in line order. */
export const poolOf = (s: BerryPatchState): string[] =>
  s.turns.order.filter((id) => !(id in s.turns.done));

/** How a hiker's part stands: playing, waiting, passed, caught or out of time. */
export type BerryRow = 'now' | 'waiting' | 'passed' | 'caught' | 'outOfTime';

export function rowOf(s: BerryPatchState, id: string): BerryRow {
  if (s.passed.includes(id)) return 'passed';
  if (s.caught.includes(id)) return 'caught';
  if (finished(s, id)) return 'outOfTime';
  return isUp(s, id) ? 'now' : 'waiting';
}

/** The clock ran out. */
export const timeUp = (s: BerryPatchState): boolean => s.over && s.clock <= 0;

/** Where a mover is drawn (tiles, fractional). */
export const posOf = (v: Mover): { x: number; y: number } =>
  v.dir === null
    ? { x: v.x, y: v.y }
    : { x: v.x + DIRS[v.dir][0] * v.k, y: v.y + DIRS[v.dir][1] * v.k };

/** Hidden: standing still in tall grass for [0.5] s. */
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
      // Any berry: it counts for the hiker of its color (58 section 22).
      const id = s.owner.get(tile);
      if (id !== undefined && berries.delete(tile))
        picked = { ...picked, [id]: (picked[id] ?? 0) + 1 };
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

/**
 * A hiker's berries still on the ground change, each to a hiker still in the
 * pool at random (58 section 22, as Rock Climb's holds); with no one left in
 * it, nothing changes.
 */
function handOver(s: BerryPatchState, from: string): BerryPatchState {
  const pool = poolOf(s);
  const key = teamOf(s, from);
  // Pass and play: a player's berries stay theirs while one of their hikers is in the pool.
  if (pool.some((id) => teamOf(s, id) === key)) return s;
  const tiles = [...s.berries].filter((k) => s.owner.get(k) === key).sort((a, b) => a - b);
  if (pool.length === 0 || tiles.length === 0) return s;
  const rng: RngState = [...s.rng];
  const owner = new Map(s.owner);
  for (const k of tiles) owner.set(k, teamOf(s, pool[int(rng, 0, pool.length - 1)]!));
  const recolors = [
    ...s.recolors.filter((r) => s.time - r.at < BP.recolor.blinkSec),
    { at: s.time, from, tiles },
  ];
  return { ...s, owner, recolors, rng };
}

/** A hiker leaves the pool, passed or failed; their berries go to those still in it. */
function leavePool(s: BerryPatchState, id: string, passed: boolean): BerryPatchState {
  const turns = { ...s.turns, done: { ...s.turns.done, [id]: passed } };
  const out = passed
    ? { ...s, turns, passed: [...s.passed, id] }
    : { ...s, turns, caught: [...s.caught, id] };
  return handOver(out, id);
}

/**
 * The next hiker still in the pool starts, after a hand-off, at the start
 * with the bears back in the den. No one left: the end.
 */
function nextGo(s: BerryPatchState, mine?: readonly string[]): BerryPatchState {
  const next = nextOf(s.turns, s.turns.at + 1, mine);
  const turns: Turns = {
    ...s.turns,
    at: next,
    handoff: next < s.turns.order.length ? Q.handoffSec : 0,
  };
  if (allDone(turns) && !s.pickers)
    return { ...s, turns, over: true, won: s.passed.length === turns.order.length };
  const honey = new Set(s.honey);
  // A pot carried goes back where it was.
  if (s.carrying >= 0) honey.add(s.carrying);
  return {
    ...s,
    turns,
    hiker: at(s.maze, s.maze.start),
    facing: 0,
    want: null,
    still: 0,
    carrying: -1,
    honey,
    // (Online the bears stay out, for the others, and this hiker's go starts after the hand-off.)
    bears: s.pickers ? s.bears : freshBears(s.maze, s.kinds, s.play),
    goStart: s.pickers ? s.play + Q.handoffSec : s.play,
  };
}

/** The hiker playing is done: caught (they fail) or their goal reached (they pass). */
function goEnds(s: BerryPatchState, passed: boolean, mine?: readonly string[]): BerryPatchState {
  const id = current(s.turns)!;
  const out = leavePool(s, id, passed);
  return nextGo(passed ? { ...out, passedAt: s.time } : { ...out, caughtAt: s.time }, mine);
}

/** Time's up: everyone still in the pool fails; those who passed pass. */
function outOfTime(s: BerryPatchState): BerryPatchState {
  const done = { ...s.turns.done };
  for (const id of s.turns.order) if (!(id in done)) done[id] = false;
  return {
    ...s,
    clock: 0,
    over: true,
    won: false,
    turns: { ...s.turns, at: s.turns.order.length, done, handoff: 0 },
    ...(s.pickers
      ? {
          pickers: Object.fromEntries(
            Object.entries(s.pickers).map(([seat, p]) => [
              seat,
              { ...p, at: s.turns.order.length, handoff: 0 },
            ]),
          ),
        }
      : {}),
  };
}

/** The bears' step, and the lures eaten up gone. */
function bearsStep(s: BerryPatchState, dt: number): BerryPatchState {
  const lures = s.lures.filter((l) => l.until === null || s.play < l.until).map((l) => ({ ...l }));
  const rng: RngState = [...s.rng];
  const out = { ...s, lures, rng };
  out.bears = s.bears.map((b) => bearStep(out, b, dt, rng));
  return out;
}

/** Hikers waiting whose goal is reached (by someone else's picking) pass and leave the pool. */
function fillWaiting(s: BerryPatchState): BerryPatchState {
  let now = s;
  for (const id of poolOf(s)) {
    if (isUp(s, id) || pickedBy(now, id) < goal(now, id)) continue;
    now = { ...leavePool(now, id, true), filled: [...now.filled, { id, at: now.time }] };
  }
  return now;
}

/** A bear has the hiker who's out. A hidden one can't be caught: the bears walk right past. */
function isCaught(s: BerryPatchState): boolean {
  if (isHidden(s)) return false;
  const h = posOf(s.hiker);
  return s.bears.some((b) => {
    if (!b.out || b.eating === 'lure') return false;
    const p = posOf(b);
    return Math.hypot(p.x - h.x, p.y - h.y) < BP.catchTiles;
  });
}

/** Online: a step with a hiker out for each player. */
function tickTogether(s0: BerryPatchState, dt: number): BerryPatchState {
  const seats = seatsOf(s0);
  let s: BerryPatchState = { ...s0, time: s0.time + dt };
  for (const seat of seats) {
    const v = viewOf(s, seat);
    if (v.turns.handoff > 0) s = putBack(s, seat, { ...v, turns: tickTurns(v.turns, dt) });
  }
  // Between goes for everyone: the clock and the bears wait, as on one device.
  const out = seats.filter((seat) => playing(viewOf(s, seat).turns));
  if (!out.length) return s;
  s = {
    ...s,
    play: s.play + dt,
    clock: s.clock - dt,
    berries: new Set(s.berries),
    honey: new Set(s.honey),
  };
  if (s.clock <= 0) return outOfTime(s);
  for (const seat of out) s = putBack(s, seat, walk(viewOf(s, seat), dt));
  s = fillWaiting(bearsStep(s, dt));
  const ends = (seat: number, passed: boolean) => {
    s = putBack(s, seat, goEnds(viewOf(s, seat), passed, s.pickers![seat]!.mine));
  };
  for (const seat of seats) {
    const who = current(viewOf(s, seat).turns);
    if (who !== undefined && pickedBy(s, who) >= goal(s, who)) ends(seat, true);
  }
  for (const seat of out) {
    const v = viewOf(s, seat);
    if (playing(v.turns) && !isFresh(v) && isCaught(v)) ends(seat, false);
  }
  if (!seats.every((seat) => allDone(viewOf(s, seat).turns))) return s;
  return { ...s, over: true, won: s.passed.length === s.turns.order.length };
}

export function tick(s0: BerryPatchState, dt: number): BerryPatchState {
  if (s0.over) return s0;
  if (s0.pickers) return tickTogether(s0, dt);
  let s: BerryPatchState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  s = {
    ...s,
    play: s.play + dt,
    clock: s.clock - dt,
    berries: new Set(s.berries),
    honey: new Set(s.honey),
  };
  if (s.clock <= 0) return outOfTime(s);
  const now = fillWaiting(bearsStep(walk(s, dt), dt));
  const who = current(now.turns)!;
  if (pickedBy(now, who) >= goal(now, who)) return goEnds(now, true);
  return isCaught(now) ? goEnds(now, false) : now;
}

/** What a player does: hold a way, let go (stop at the next tile), or drop the honey. */
export type BerryMove = Dir | 'stop' | 'drop';

export const BERRY_PATCH_RULES: SharedRules<BerryGame, BerryMove> = {
  sec: 1 / 120,
  step: (s, dt) => (s.over ? s : inForm(s, (live) => tick(live, dt))),
  act: (s, a, seat) =>
    inForm(s, (live) => {
      if (live.pickers && !live.pickers[seat]) return live;
      const v = viewOf(live, seat);
      const out = a === 'drop' ? dropHoney(v) : steer(v, a === 'stop' ? null : a);
      if (out === v) return live;
      return live.pickers ? putBack(live, seat, out) : out;
    }),
  over: (s) => s.over,
};

export const result = (s: BerryPatchState): MinigameResult =>
  quickResult(s.turns.order, (id) => s.passed.includes(id));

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
    // The first hiker dropped it there, picking the berry there (for its hiker).
    const id = s.owner.get(tile);
    if (id !== undefined && berries.delete(tile)) picked = { ...picked, [id]: pickedBy(s, id) + 1 };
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
        // The black bear on a bunch of spare berries, eating (none spare: he stands there).
        const [fx, fy] = SPOTS.black;
        const owners = spareOwners(s);
        const near = [...berries]
          .filter((k) => isSpare(s, k, owners))
          .sort(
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
