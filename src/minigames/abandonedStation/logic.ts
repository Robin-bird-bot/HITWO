/**
 * Abandoned Ranger Station (docs/design/47-opportunities-and-new-challenges.md,
 * section 6.6): a dark, empty station to search with a headlamp before time
 * runs out. An opportunity.
 *
 * - One hiker at a time, each in a station of their own (the tier's rooms).
 * - **The dark:** only the headlamp's cone (toward where the hiker looks)
 *   and a small ring around them are lit. Walls block the light.
 * - **Moving:** click (or tap) a spot to walk there, or hold WASD / the arrows.
 * - **Searching:** next to a piece of furniture, click it (or press E) to
 *   search it for a moment. Some hold 1–2 resources; from Tier II one
 *   footlocker holds a tool, clothing item or blueprint; the rest are empty.
 * - **The timer:** when it runs out, the hiker keeps what they found.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { addPrize, someResources, winsResult, type Prize } from '../prizes/prizes';
import {
  allDone,
  current,
  endTurn,
  newTurns,
  playing,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier, Win } from '../types';
import { cellOf, distTo, makePlan, pathTo, solidSet, type Plan } from '../station/plan';
import { follow, slide } from '../station/walk';

const AS = BALANCE.minigames.abandonedStation;
const ST = BALANCE.minigames.station;

export interface AbandonedState {
  tier: Tier;
  pool: readonly string[];
  turns: Turns;
  plan: Plan;
  solid: Set<number>;
  /** What each piece of furniture holds (by id), and which have been searched. */
  holds: Record<number, Prize>;
  searched: number[];
  /** The piece being searched, and since when (turn time). */
  searching: { id: number; at: number } | null;
  pos: { x: number; y: number };
  facing: number;
  /** The pointer aims the headlamp (a mouse); otherwise it points the way they walk. */
  aimed: boolean;
  path: { x: number; y: number }[];
  /** Held keys: a direction (or 0, 0). */
  move: { x: number; y: number };
  left: number;
  turnTime: number;
  /** The last find, for the screen. */
  found: { at: number; id: number; prize: Prize } | null;
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  rng: RngState;
}

function newStation(s: Pick<AbandonedState, 'tier' | 'pool'>, rng: RngState) {
  const t = AS.tiers[s.tier];
  const plan = makePlan(
    rng,
    t.rooms,
    AS.furniture,
    Array.from({ length: t.footlockers }, () => 'footlocker' as const),
  );
  const holds: Record<number, Prize> = {};
  const plain = plan.furniture.filter((f) => f.kind !== 'footlocker');
  for (const f of shuffle(rng, plain).slice(0, t.finds))
    holds[f.id] = { kind: 'resources', ids: someResources(rng, s.pool, int(rng, 1, 2)) };
  for (const f of plan.furniture.filter((x) => x.kind === 'footlocker'))
    holds[f.id] = { kind: 'item', item: 'gear' };
  return { plan, solid: solidSet(plan), holds };
}

function startTurn(s: AbandonedState): AbandonedState {
  const rng: RngState = [...s.rng];
  return {
    ...s,
    ...newStation(s, rng),
    rng,
    searched: [],
    searching: null,
    pos: { x: 0, y: 0 },
    facing: -Math.PI / 2,
    path: [],
    move: { x: 0, y: 0 },
    left: AS.tiers[s.tier].sec,
    turnTime: 0,
    found: null,
  };
}

const placed = (s: AbandonedState): AbandonedState => ({ ...s, pos: { ...s.plan.start } });

export function newAbandoned(
  options: { tier: Tier; pool: readonly string[]; sec?: number },
  order: readonly string[],
  seed: number,
): AbandonedState {
  const rng = seedRng(seed);
  const s = {
    tier: options.tier,
    pool: options.pool,
    turns: newTurns(order),
    ...newStation({ tier: options.tier, pool: options.pool }, rng),
    searched: [],
    searching: null,
    pos: { x: 0, y: 0 },
    facing: -Math.PI / 2,
    aimed: false,
    path: [],
    move: { x: 0, y: 0 },
    left: options.sec ?? AS.tiers[options.tier].sec,
    turnTime: 0,
    found: null,
    wins: {},
    time: 0,
    over: order.length === 0,
    rng,
  } satisfies AbandonedState;
  return placed(s);
}

/** Where the hiker looks (an angle): the pointer. */
export const look = (s: AbandonedState, angle: number): AbandonedState =>
  s.over ? s : { ...s, facing: angle, aimed: true };

/** Walk to a cell (click or tap); a piece of furniture there: walk next to it and search it. */
export function walkTo(s: AbandonedState, cell: { x: number; y: number }): AbandonedState {
  if (s.over || !playing(s.turns) || s.searching) return s;
  const piece = s.plan.furniture.find((f) => cell.y === f.y && cell.x >= f.x && cell.x < f.x + f.w);
  if (piece && distTo(piece, s.pos) <= ST.reachCells) return search(s, piece.id);
  // To the free cell itself, or the free cell nearest the piece.
  const from = cellOf(s.pos);
  const targets = piece
    ? [
        { x: piece.x - 1, y: piece.y },
        { x: piece.x + piece.w, y: piece.y },
        { x: piece.x, y: piece.y - 1 },
        { x: piece.x, y: piece.y + 1 },
      ]
    : [cell];
  let best: { x: number; y: number }[] | null = null;
  for (const t of targets) {
    const p = pathTo(s.plan, s.solid, from, t);
    if (p && (!best || p.length < best.length)) best = p;
  }
  return best ? { ...s, path: best } : s;
}

/** Held keys: a direction. */
export const steer = (s: AbandonedState, x: number, y: number): AbandonedState =>
  s.over ? s : { ...s, move: { x, y }, ...(x || y ? { path: [] } : {}) };

/** Searches a piece of furniture next to the hiker. */
export function search(s: AbandonedState, id: number): AbandonedState {
  if (s.over || !playing(s.turns) || s.searching || s.searched.includes(id)) return s;
  const f = s.plan.furniture.find((x) => x.id === id);
  if (!f || distTo(f, s.pos) > ST.reachCells) return s;
  return {
    ...s,
    searching: { id, at: s.turnTime },
    path: [],
    facing: Math.atan2(f.y + 0.5 - s.pos.y, f.x + f.w / 2 - s.pos.x),
  };
}

/** The nearest unsearched piece within reach (for E). */
export const nearest = (s: AbandonedState) =>
  s.plan.furniture
    .filter((f) => !s.searched.includes(f.id) && distTo(f, s.pos) <= ST.reachCells)
    .sort((a, b) => distTo(a, s.pos) - distTo(b, s.pos))[0];

export function tick(s0: AbandonedState, dt: number): AbandonedState {
  if (s0.over) return s0;
  let s: AbandonedState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  s = { ...s, turnTime: s.turnTime + dt, left: s.left - dt };
  if (s.left <= 0) {
    const turns = endTurn(s.turns, true);
    if (allDone(turns)) return { ...s, turns, left: 0, over: true };
    return placed(startTurn({ ...s, turns }));
  }
  if (s.searching) {
    if (s.turnTime - s.searching.at < ST.searchSec) return s;
    const id = s.searching.id;
    const prize = s.holds[id] ?? { kind: 'nothing' as const };
    const who = current(s.turns)!;
    return {
      ...s,
      searching: null,
      searched: [...s.searched, id],
      found: { at: s.time, id, prize },
      wins: { ...s.wins, [who]: addPrize(s.wins[who] ?? {}, prize) },
    };
  }
  const step = ST.walk * dt;
  if (s.move.x || s.move.y) {
    const len = Math.hypot(s.move.x, s.move.y);
    const pos = slide(s.plan, s.solid, s.pos, (s.move.x / len) * step, (s.move.y / len) * step);
    return { ...s, pos, ...(s.aimed ? {} : { facing: Math.atan2(s.move.y, s.move.x) }) };
  }
  if (s.path.length) {
    const f = follow(s.plan, s.solid, s.pos, s.path, step);
    return {
      ...s,
      pos: f.pos,
      path: f.path,
      ...(f.heading !== null && !s.aimed ? { facing: f.heading } : {}),
    };
  }
  return s;
}

export const result = (s: AbandonedState): MinigameResult => winsResult(s.turns.order, s.wins);
