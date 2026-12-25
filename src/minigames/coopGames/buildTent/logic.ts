/**
 * Build-a-Tent (89-co-op-games.md, section 4), Wyatt's design, from Fetch
 * Quest in Mario Party. Camp is in the middle of a hedge maze and the tent's
 * pieces are out at its edges. Pure: every device plays the same maze.
 *
 * - A hiker walks tile by tile. Walking onto a piece picks it up, one at a
 *   time, and walking into camp drops it at the tent.
 * - DROP puts the held thing down, or hands it to someone on the same tile.
 * - A gate is open while someone stands on the button of its color.
 * - The flashlight (Tier III on) is held like a piece, and pointed.
 * - The raccoon (Tier V) makes whoever it meets drop their piece.
 */
import { BALANCE } from '../../../config/balance';
import { nextFloat, seedRng } from '../../../engine/rng';
import type { RngState } from '../../../engine/types';
import { numOr, prep } from '../../popups/common';
import type { MinigameSettings, Tier } from '../../types';
import type { CoopRules } from '../frame';
import {
  inCamp,
  isPath,
  makeMaze,
  mazeSec,
  nextTo,
  type Gate,
  type Piece,
  type Spot,
  type TentMap,
} from './maze';

const BT = BALANCE.coopGames.buildTent;

/** 0 up, 1 right, 2 down, 3 left. */
export type Way = 0 | 1 | 2 | 3;
export const STEP: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** Something walking from one tile (`fx`, `fy`) to the next (`x`, `y`); `t` is how far along (1: there). */
export interface Mover extends Spot {
  fx: number;
  fy: number;
  t: number;
}
export interface Walker extends Mover {
  /** The ways held, the newest first: it takes the first that's open. */
  want: readonly Way[];
  face: Way;
  /** What's in their hands: its place in `things`, or null. */
  holds: number | null;
  /** Where they just put something down: nothing's picked up there until they step off. */
  left: Spot | null;
  /** Where the flashlight points, in tiles. */
  aim: Spot | null;
}
export interface TentThing extends Spot {
  kind: Piece | 'flashlight';
  at: 'ground' | 'held' | 'tent';
}
export interface Raccoon extends Mover {
  /** It stands still until then. */
  rest: number;
  /** Where it was, so it doesn't turn straight back. */
  was: Spot;
}
export interface TentState {
  tier: Tier;
  map: TentMap;
  walkers: readonly Walker[];
  /** The pieces in the maze's order, then the flashlights. */
  things: readonly TentThing[];
  raccoon: Raccoon | null;
  rng: RngState;
  /** The last one the raccoon met. */
  robbed: { place: number; at: number } | null;
  time: number;
  /** Time left, of `total` (s). */
  left: number;
  total: number;
  /** How it ended. Out of time, what's still out there shows until `over`. */
  end: { won: boolean; at: number } | null;
  over: boolean;
}

export type TentAct =
  { k: 'go'; ways: readonly Way[] } | { k: 'drop' } | { k: 'aim'; x: number; y: number };

/** Where each player starts, beside the tent. */
const STARTS = [-1, 1, -2, 2];

/** Prepare's seconds and the testing tab's clock go on top of the maze's own. */
const clock = (tier: Tier, map: TentMap, settings: MinigameSettings): number =>
  numOr(settings, 'sec', mazeSec(tier, map)) + prep(settings, 'prep.extraSec');

export function newTent(
  tier: Tier,
  players: number,
  seed: number,
  settings: MinigameSettings = {},
): TentState {
  const map = makeMaze(tier, players, seed);
  const { x, y } = map.camp;
  const lights = !BT.tiers[tier].dark ? 0 : players >= BT.secondFlashlight ? 2 : 1;
  const sec = clock(tier, map, settings);
  return {
    tier,
    map,
    walkers: STARTS.slice(0, players).map((dx) => ({
      x: x + dx,
      y: y + 1,
      fx: x + dx,
      fy: y + 1,
      t: 1,
      want: [],
      face: 2,
      holds: null,
      left: null,
      aim: null,
    })),
    things: [
      ...map.pieces.map((p) => ({ ...p, at: 'ground' as const })),
      // Beside the ways into camp, never in one.
      ...[-1, 1]
        .slice(0, lights)
        .map((dx) => ({ kind: 'flashlight' as const, x: x + dx, y: y + 2, at: 'ground' as const })),
    ],
    raccoon: map.raccoon && {
      ...map.raccoon,
      fx: map.raccoon.x,
      fy: map.raccoon.y,
      t: 1,
      rest: 0,
      was: map.raccoon,
    },
    rng: seedRng(seed ^ 0x7e47),
    robbed: null,
    time: 0,
    left: sec,
    total: sec,
    end: null,
    over: false,
  };
}

export const passed = (s: TentState): boolean => !!s.end?.won;
/** The pieces, without the flashlights. */
export const piecesOf = (s: TentState): TentThing[] =>
  s.things.filter((t) => t.kind !== 'flashlight');
export const isLight = (s: TentState, i: number | null): boolean =>
  i !== null && s.things[i]!.kind === 'flashlight';
/** Where someone is right now, in tiles. */
export const placeNow = (m: Mover): Spot => ({
  x: m.fx + (m.x - m.fx) * m.t,
  y: m.fy + (m.y - m.fy) * m.t,
});

export const gateOpen = (s: Pick<TentState, 'walkers'>, g: Gate): boolean =>
  s.walkers.some((w) => w.x === g.bx && w.y === g.by);
export function canEnter(s: Pick<TentState, 'walkers' | 'map'>, x: number, y: number): boolean {
  if (!isPath(s.map, x, y)) return false;
  const g = s.map.gates.find((o) => o.x === x && o.y === y);
  return !g || gateOpen(s, g);
}

const on = (a: Spot, b: Spot) => a.x === b.x && a.y === b.y;
const setAt = <T>(all: readonly T[], i: number, v: T): T[] => all.map((x, k) => (k === i ? v : x));
const lying = (s: TentState, p: Spot): number =>
  s.things.findIndex((t) => t.at === 'ground' && t.x === p.x && t.y === p.y);

/** A walker sets off the way they hold, if they're standing and it's open. */
function setOff(s: TentState, i: number, along = 0): TentState {
  const w = s.walkers[i]!;
  if (w.t < 1 || !w.want.length) return s;
  const way = w.want.find((d) => canEnter(s, w.x + STEP[d]![0], w.y + STEP[d]![1]));
  if (way === undefined) {
    const face = w.want[0]!;
    return face === w.face ? s : { ...s, walkers: setAt(s.walkers, i, { ...w, face }) };
  }
  const [dx, dy] = STEP[way]!;
  const next = { ...w, face: way, fx: w.x, fy: w.y, x: w.x + dx, y: w.y + dy, t: along };
  return { ...s, walkers: setAt(s.walkers, i, next) };
}

/** They've come to a tile: a held piece goes to the tent in camp, and empty hands pick up. */
function arrive(s: TentState, i: number): TentState {
  let w: Walker = { ...s.walkers[i]!, t: 1 };
  if (w.left && !on(w.left, w)) w = { ...w, left: null };
  let { things } = s;
  if (w.holds !== null && !isLight(s, w.holds) && inCamp(s.map, w.x, w.y)) {
    things = setAt(things, w.holds, { ...things[w.holds]!, at: 'tent' });
    // Whatever lies there stays there: they only came to bring this.
    w = { ...w, holds: null, left: { x: w.x, y: w.y } };
  }
  if (w.holds === null && !w.left) {
    const at = lying({ ...s, things }, w);
    if (at >= 0) {
      things = setAt(things, at, { ...things[at]!, at: 'held' });
      w = { ...w, holds: at };
    }
  }
  const next = { ...s, things, walkers: setAt(s.walkers, i, w) };
  return piecesOf(next).every((t) => t.at === 'tent')
    ? { ...next, end: { won: true, at: s.time }, over: true }
    : next;
}

/** What they hold goes on the ground where they are. */
function putDown(s: TentState, i: number): TentState {
  const w = s.walkers[i]!;
  if (w.holds === null) return s;
  const thing = { ...s.things[w.holds]!, at: 'ground' as const, x: w.x, y: w.y };
  return {
    ...s,
    things: setAt(s.things, w.holds, thing),
    walkers: setAt(s.walkers, i, { ...w, holds: null, left: { x: w.x, y: w.y } }),
  };
}

function act(s: TentState, a: TentAct, place: number): TentState {
  const w = s.walkers[place];
  if (!w || s.end) return s;
  if (a.k === 'go') {
    if (a.ways.join() === w.want.join()) return s;
    // A quick tap still walks a tile: they set off at once.
    return setOff({ ...s, walkers: setAt(s.walkers, place, { ...w, want: [...a.ways] }) }, place);
  }
  if (a.k === 'aim')
    return { ...s, walkers: setAt(s.walkers, place, { ...w, aim: { x: a.x, y: a.y } }) };
  if (w.holds === null) return s;
  const to = s.walkers.findIndex(
    (o, i) => i !== place && o.x === w.x && o.y === w.y && o.holds === null,
  );
  if (to >= 0)
    return {
      ...s,
      walkers: s.walkers.map((o, i) =>
        i === to ? { ...o, holds: w.holds } : i === place ? { ...o, holds: null } : o,
      ),
    };
  // One thing on a tile.
  return lying(s, w) >= 0 ? s : putDown(s, place);
}

function moveRaccoon(s: TentState, dt: number): TentState {
  let rc = s.raccoon;
  if (!rc) return s;
  let { rng } = s;
  if (rc.t < 1) rc = { ...rc, t: Math.min(1, rc.t + dt / BT.raccoon.stepSec) };
  else if (rc.rest > 0) rc = { ...rc, rest: Math.max(0, rc.rest - dt) };
  else {
    const at = rc;
    let could = nextTo(s.map, at.x, at.y).filter(
      (p) => !inCamp(s.map, p.x, p.y) && canEnter(s, p.x, p.y),
    );
    if (could.length > 1) could = could.filter((p) => p.x !== at.was.x || p.y !== at.was.y);
    if (could.length) {
      rng = [...rng];
      const to = could[Math.floor(nextFloat(rng) * could.length)]!;
      const from = { x: at.x, y: at.y };
      rc = { ...at, ...to, fx: from.x, fy: from.y, was: from, t: 0 };
    }
  }
  let next: TentState = { ...s, rng, raccoon: rc };
  if (rc.rest > 0) return next;
  const here = placeNow(rc);
  next.walkers.forEach((w, i) => {
    if (w.holds === null || isLight(s, w.holds)) return;
    const p = placeNow(w);
    if (Math.abs(p.x - here.x) + Math.abs(p.y - here.y) >= 0.6) return;
    next = putDown(next, i);
    next.robbed = { place: i, at: s.time };
    next.raccoon = { ...rc, rest: BT.raccoon.restSec };
  });
  return next;
}

function step(was: TentState, dt: number): TentState {
  if (was.over) return was;
  const time = was.time + dt;
  if (was.end) return { ...was, time, over: time >= was.end.at + BT.answerSec };
  const left = Math.max(0, was.left - dt);
  let s: TentState = { ...was, time, left };
  for (let i = 0; i < s.walkers.length && !s.end; i++) {
    const w = s.walkers[i]!;
    if (w.t < 1) {
      const t = w.t + dt / BT.stepSec;
      if (t < 1) s = { ...s, walkers: setAt(s.walkers, i, { ...w, t }) };
      // Straight on to the next tile, so a long way takes just as long however it's counted.
      else s = setOff(arrive(s, i), i, t - 1);
    } else s = setOff(s, i);
  }
  if (s.end) return s;
  s = moveRaccoon(s, dt);
  return left <= 0 ? { ...s, end: { won: false, at: time } } : s;
}

export const TENT_RULES: CoopRules<TentState, TentAct> = {
  sec: 1 / 60,
  step,
  act,
  over: (s) => s.over,
};
