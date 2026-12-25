/**
 * Bountiful Ranger Station (was Abandoned; 47-opportunities-and-new-challenges.md,
 * section 6.6; 48-hikers-games-and-gallery.md, section 6.5): a dark station
 * full of things to search with a headlamp before time runs out. An
 * opportunity.
 *
 * - One hiker at a time, each in a station of their own (the tier's rooms).
 * - **The dark:** only the headlamp's cone (toward where the hiker looks)
 *   and a small ring around them are lit. Walls block the light.
 * - **Moving:** click (or tap) a spot to walk there, or hold WASD / the arrows.
 * - **Searching:** next to a piece of furniture, click it (or press E) to
 *   search it for a moment. A piece clicked from further away is walked to
 *   and searched on arrival (64-touch-reworks.md, section 5: `then`); a click
 *   while searching stops the search and walks there. Fewer finds (53, section 10): [35] % of the
 *   boxes and cabinets hold 1 resource, a few an item (the old odds beside
 *   resources); from Tier II one footlocker holds a tool, clothing item or
 *   blueprint; the rest are empty or haunted.
 * - **Haunted** pieces ([15] %) look like the rest until they've been in the
 *   hiker's light a moment ([0.6] s); then they shake. Opening one costs
 *   [5] s of the clock (BOO!).
 * - **Rangers** patrol with flashlights (station/patrol.ts), wandering the
 *   station as Abandoned's bears do (64-touch-reworks.md, section 2.5).
 *   One that sees the hiker chases them, slower than the hiker walks; caught means kicked
 *   out, keeping what they found. Their beams show only where the hiker
 *   could see (the screen clips them to the hiker's line of sight).
 * - **Ghosts** drift through the walls, seen only in the light. One kept in
 *   the light too long (`ghostSec`, by tier) takes `ghostCost` seconds off
 *   the clock, then drifts back in from far away.
 * - **The timer:** when it runs out, the hiker keeps what they found.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, seedRng } from '../../engine/rng';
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
import { caughtBy, makePatrol, stepPatrol, type Patroller, type Watch } from '../station/patrol';
import {
  cellOf,
  distTo,
  makePlan,
  pathTo,
  solidSet,
  type Furniture,
  type Plan,
} from '../station/plan';
import { lampPolygon, lit } from '../station/sight';
import { follow, nearestFree, slide } from '../station/walk';

const AS = BALANCE.minigames.abandonedStation;
const ST = BALANCE.minigames.station;
/** The rangers wander as the bears do (64, section 2.5). */
export const WANDER = BALANCE.minigames.creepyStation.wander;

type Pt = { x: number; y: number };

/** A ranger's flashlight: as far and as wide as they see. */
export const RANGER_BEAM = {
  reach: AS.ranger.sight,
  deg: AS.ranger.coneDeg,
  rays: AS.ranger.beamRays,
};

/** A ranger's beam (cell units), cut by walls from where they stand. */
export const rangerBeam = (plan: Plan, r: Pick<Patroller, 'pos' | 'facing'>): Pt[] =>
  lampPolygon(plan, r.pos, r.facing, RANGER_BEAM);

/** The middle of a piece of furniture. */
export const middleOf = (f: Furniture): Pt => ({ x: f.x + f.w / 2, y: f.y + 0.5 });

/** A ghost: where it is, where it drifts to, and how long it's been in the light. */
export interface Ghost {
  x: number;
  y: number;
  to: Pt;
  litFor: number;
}

export interface AbandonedState {
  tier: Tier;
  pool: readonly string[];
  /** Rangers and ghosts in each hiker's station. */
  rangerCount: number;
  ghostCount: number;
  /** The share of boxes and cabinets that are haunted (the usual, or the testing tab's). */
  hauntedShare: number;
  turns: Turns;
  plan: Plan;
  solid: Set<number>;
  /** What each piece of furniture holds (by id), and which have been searched. */
  holds: Record<number, Prize>;
  searched: number[];
  /** The haunted pieces; how long each has been in the hiker's light; those that have shaken. */
  haunted: number[];
  litFor: Record<number, number>;
  spotted: number[];
  /** The piece being searched, and since when (turn time). */
  searching: { id: number; at: number } | null;
  pos: { x: number; y: number };
  facing: number;
  /** The pointer aims the headlamp (a mouse); otherwise it points the way they walk. */
  aimed: boolean;
  path: { x: number; y: number }[];
  /**
   * Walking to a piece: search it once the path ends with it in reach
   * (64-touch-reworks.md, section 5). A new walk, a held key, searching or
   * being kicked out clears it.
   */
  then: { act: 'search'; id: number } | null;
  /** Held keys: a direction (or 0, 0). */
  move: { x: number; y: number };
  rangers: Patroller[];
  ghosts: Ghost[];
  /** Kicked out by a ranger: since when (turn time). Who has been. */
  kicked: number | null;
  kickedOut: string[];
  left: number;
  turnTime: number;
  /** The last find, for the screen. */
  found: { at: number; id: number; prize: Prize } | null;
  /** What just happened, for the screen and its sounds (the last 2 s). */
  events: {
    at: number;
    kind: 'seen' | 'kicked' | 'ghost' | 'boo' | 'rattle';
    x: number;
    y: number;
  }[];
  wins: Record<string, Win>;
  time: number;
  over: boolean;
  rng: RngState;
}

/** A spot anywhere inside the outer walls (ghosts go through the inner ones). */
const anywhere = (p: Plan, rng: RngState): Pt => ({
  x: 1 + nextFloat(rng) * (p.cols - 2),
  y: 1 + nextFloat(rng) * (p.rows - 2),
});

/** A ghost at least `ghostFar` cells from the hikers (or as far as it can find). */
function farGhost(p: Plan, rng: RngState, from: readonly Pt[]): Ghost {
  const gap = (c: Pt) => Math.min(...from.map((f) => Math.hypot(c.x - f.x, c.y - f.y)));
  let best = anywhere(p, rng);
  for (let k = 0; k < 30; k++) {
    if (gap(best) >= AS.ghostFar) break;
    const c = anywhere(p, rng);
    if (gap(c) > gap(best)) best = c;
  }
  return { ...best, to: anywhere(p, rng), litFor: 0 };
}

/**
 * What a box or cabinet holds: haunted, 1 resource, an item, or nothing (53,
 * section 10). With more or fewer haunted pieces than usual (the testing
 * tab), the other shares grow or shrink alike, so they always fit.
 */
function rollPiece(rng: RngState, pool: readonly string[], haunted: number): Prize | 'haunted' {
  const rest = AS.hauntedShare < 1 ? (1 - haunted) / (1 - AS.hauntedShare) : 0;
  const resource = AS.resourceShare * rest;
  const item = AS.itemShare * rest;
  const r = nextFloat(rng);
  if (r < haunted) return 'haunted';
  if (r < haunted + resource) return { kind: 'resources', ids: someResources(rng, pool, 1) };
  if (r < haunted + resource + item) return { kind: 'item', item: 'any' };
  return { kind: 'nothing' };
}

/** What a station's made from: the tier, the place's resources, and how many of what. */
export type StationCounts = Pick<
  AbandonedState,
  'tier' | 'pool' | 'rangerCount' | 'ghostCount' | 'hauntedShare'
>;

/** The counts for a tier, or the testing tab's. */
export function stationCounts(options: StationOptions): StationCounts {
  const t = AS.tiers[options.tier];
  return {
    tier: options.tier,
    pool: options.pool,
    rangerCount: Math.max(0, options.rangers ?? t.rangers),
    ghostCount: Math.max(0, options.ghosts ?? t.ghosts),
    hauntedShare: Math.max(0, Math.min(1, options.haunted ?? AS.hauntedShare)),
  };
}

/** `more`: for a station several hikers search at once, its furniture a room and its footlockers. */
export function newStation(
  s: StationCounts,
  rng: RngState,
  more: { furniture: readonly [number, number]; footlockers: number } = {
    furniture: AS.furniture,
    footlockers: AS.tiers[s.tier].footlockers,
  },
) {
  const t = AS.tiers[s.tier];
  const plan = makePlan(
    rng,
    t.rooms,
    more.furniture,
    Array.from({ length: more.footlockers }, () => 'footlocker' as const),
  );
  const solid = solidSet(plan);
  const holds: Record<number, Prize> = {};
  const haunted: number[] = [];
  for (const f of plan.furniture) {
    if (f.kind === 'footlocker') {
      holds[f.id] = { kind: 'item', item: 'gear' };
      continue;
    }
    const got = rollPiece(rng, s.pool, s.hauntedShare);
    if (got === 'haunted') haunted.push(f.id);
    else if (got.kind !== 'nothing') holds[f.id] = got;
  }
  const rangers = makePatrol(
    plan,
    solid,
    rng,
    { count: s.rangerCount, wanderers: 0, turnEverySec: AS.ranger.turnEverySec },
    WANDER,
  );
  const ghosts = Array.from({ length: s.ghostCount }, () => farGhost(plan, rng, [plan.start]));
  return { plan, solid, holds, haunted, rangers, ghosts };
}

function startTurn(s: AbandonedState): AbandonedState {
  const rng: RngState = [...s.rng];
  return {
    ...s,
    ...newStation(s, rng),
    rng,
    searched: [],
    litFor: {},
    spotted: [],
    searching: null,
    pos: { x: 0, y: 0 },
    facing: -Math.PI / 2,
    path: [],
    then: null,
    move: { x: 0, y: 0 },
    kicked: null,
    left: AS.tiers[s.tier].sec,
    turnTime: 0,
    found: null,
    events: [],
  };
}

const placed = (s: AbandonedState): AbandonedState => ({ ...s, pos: { ...s.plan.start } });

export interface StationOptions {
  tier: Tier;
  pool: readonly string[];
  sec?: number;
  rangers?: number;
  ghosts?: number;
  /** The share of boxes and cabinets that are haunted (0–1). */
  haunted?: number;
}

export function newAbandoned(
  options: StationOptions,
  order: readonly string[],
  seed: number,
): AbandonedState {
  const rng = seedRng(seed);
  const t = AS.tiers[options.tier];
  const counts = stationCounts(options);
  const s = {
    ...counts,
    turns: newTurns(order),
    ...newStation(counts, rng),
    searched: [],
    litFor: {},
    spotted: [],
    searching: null,
    pos: { x: 0, y: 0 },
    facing: -Math.PI / 2,
    aimed: false,
    path: [],
    then: null,
    move: { x: 0, y: 0 },
    kicked: null,
    kickedOut: [],
    left: options.sec ?? t.sec,
    turnTime: 0,
    found: null,
    events: [],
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

/** What a player does in the station (on one device, and online: `together.ts`). */
export type StationAct =
  | { walk: Pt }
  | { search: number }
  /** Held keys (or the WALK stick): a direction. */
  | { steer: Pt }
  /** Where the headlamp points (an angle); null: the way they walk again. */
  | { look: number | null };

export function doAct(s: AbandonedState, a: StationAct): AbandonedState {
  if ('walk' in a) return walkTo(s, a.walk);
  if ('search' in a) return search(s, a.search);
  if ('steer' in a) return steer(s, a.steer.x, a.steer.y);
  if (a.look === null) return s.aimed ? { ...s, aimed: false } : s;
  return look(s, a.look);
}

/** The piece of furniture on a cell, if any. */
export const pieceAt = (p: Plan, cell: Pt): Furniture | undefined =>
  p.furniture.find((f) => cell.y === f.y && cell.x >= f.x && cell.x < f.x + f.w);

/**
 * Walk to a cell (click or tap; a wall: the free cell nearest it). A piece
 * of furniture there: in reach, search it at once; else walk next to it and
 * search it on arrival (`then`). While searching, the piece being searched
 * carries on; anywhere else stops the search (the piece stays unsearched)
 * and walks there (64-touch-reworks.md, section 5).
 */
export function walkTo(s: AbandonedState, cell: Pt): AbandonedState {
  if (s.over || !playing(s.turns) || s.kicked !== null) return s;
  const piece = pieceAt(s.plan, cell);
  if (s.searching) {
    if (piece?.id === s.searching.id) return s;
    const out = walkTo({ ...s, searching: null }, cell);
    return out.path.length || out.searching ? out : s;
  }
  if (piece && distTo(piece, s.pos) <= ST.reachCells) return search(s, piece.id);
  // To the free cell itself (a wall: the nearest one), or the free cell nearest the piece.
  const from = cellOf(s.pos);
  const targets = piece
    ? [
        { x: piece.x - 1, y: piece.y },
        { x: piece.x + piece.w, y: piece.y },
        { x: piece.x, y: piece.y - 1 },
        { x: piece.x, y: piece.y + 1 },
      ]
    : [s.solid.has(cell.y * s.plan.cols + cell.x) ? nearestFree(s.plan, s.solid, cell) : cell];
  let best: Pt[] | null = null;
  for (const t of targets) {
    const p = t && pathTo(s.plan, s.solid, from, t);
    if (p && (!best || p.length < best.length)) best = p;
  }
  const then =
    piece && !s.searched.includes(piece.id) ? { act: 'search' as const, id: piece.id } : null;
  return best ? { ...s, path: best, then } : s;
}

/** Held keys: a direction. */
export const steer = (s: AbandonedState, x: number, y: number): AbandonedState =>
  s.over ? s : { ...s, move: { x, y }, ...(x || y ? { path: [], then: null } : {}) };

/** Searches a piece of furniture next to the hiker. */
export function search(s: AbandonedState, id: number): AbandonedState {
  if (s.over || !playing(s.turns) || s.searching || s.kicked !== null || s.searched.includes(id))
    return s;
  const f = s.plan.furniture.find((x) => x.id === id);
  if (!f || distTo(f, s.pos) > ST.reachCells) return s;
  return {
    ...s,
    searching: { id, at: s.turnTime },
    path: [],
    then: null,
    facing: Math.atan2(f.y + 0.5 - s.pos.y, f.x + f.w / 2 - s.pos.x),
  };
}

/** The end of a walk to a piece: search it, if it's in reach (else nothing). */
function arrive(s0: AbandonedState): AbandonedState {
  const then = s0.then;
  const s = { ...s0, then: null };
  const f = then && s.plan.furniture.find((x) => x.id === then.id);
  return f && distTo(f, s.pos) <= ST.reachCells ? search(s, f.id) : s;
}

/** The nearest unsearched piece within reach (for E). */
export const nearest = (s: AbandonedState) =>
  s.plan.furniture
    .filter((f) => !s.searched.includes(f.id) && distTo(f, s.pos) <= ST.reachCells)
    .sort((a, b) => distTo(a, s.pos) - distTo(b, s.pos))[0];

/** The next hiker's turn (each keeps what they found), or the end. */
function nextTurn(s: AbandonedState): AbandonedState {
  const turns = endTurn(s.turns, true);
  if (allDone(turns)) return { ...s, turns, left: Math.max(0, s.left), over: true };
  return placed(startTurn({ ...s, turns }));
}

/** The hiker: searching, or walking. */
export function moveHiker(s: AbandonedState, dt: number): AbandonedState {
  if (s.searching) {
    if (s.turnTime - s.searching.at < ST.searchSec) return s;
    const id = s.searching.id;
    if (s.haunted.includes(id)) {
      // BOO! A haunted piece takes time off the clock.
      const f = s.plan.furniture.find((x) => x.id === id)!;
      return {
        ...s,
        searching: null,
        searched: [...s.searched, id],
        left: s.left - AS.haunt.cost,
        events: [...s.events, { at: s.time, kind: 'boo', ...middleOf(f) }],
      };
    }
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
    const out = {
      ...s,
      pos: f.pos,
      path: f.path,
      ...(f.heading !== null && !s.aimed ? { facing: f.heading } : {}),
    };
    // There: search the piece walked to, if it's in reach (64, section 5).
    return out.then && !out.path.length ? arrive(out) : out;
  }
  return s.then ? arrive(s) : s;
}

/** What the station's ghosts and haunted pieces change. */
type Spooked = Pick<
  AbandonedState,
  | 'tier'
  | 'plan'
  | 'haunted'
  | 'searched'
  | 'litFor'
  | 'spotted'
  | 'ghosts'
  | 'left'
  | 'events'
  | 'time'
  | 'rng'
>;

/** Haunted pieces not opened yet that have been in the light long enough to shake. */
export const shaking = (s: AbandonedState): number[] =>
  s.haunted.filter((id) => !s.searched.includes(id) && (s.litFor[id] ?? 0) >= AS.haunt.revealSec);

/** A headlamp in the station: whose light falls where. */
export type Lamp = Pick<AbandonedState, 'pos' | 'facing'>;
const inLight = (plan: Plan, lamps: readonly Lamp[], at: Pt) =>
  lamps.some((l) => lit(plan, l.pos, l.facing, at));

/** Haunted pieces in a hiker's light count up; one lit long enough shakes (and rattles as it starts). */
export function spook<S extends Spooked>(s: S, dt: number, lamps: readonly Lamp[]): S {
  if (!s.haunted.length) return s;
  const litFor: Record<number, number> = {};
  const events = [...s.events];
  const spotted = [...s.spotted];
  for (const id of s.haunted) {
    if (s.searched.includes(id)) continue;
    const f = s.plan.furniture.find((x) => x.id === id)!;
    if (!inLight(s.plan, lamps, middleOf(f))) continue;
    const was = s.litFor[id] ?? 0;
    const now = was + dt;
    litFor[id] = now;
    if (was < AS.haunt.revealSec && now >= AS.haunt.revealSec) {
      events.push({ at: s.time, kind: 'rattle', ...middleOf(f) });
      if (!spotted.includes(id)) spotted.push(id);
    }
  }
  return { ...s, litFor, events, spotted };
}

/** Whether a ghost is in the hiker's light. */
export const ghostLit = (s: AbandonedState, g: Pt): boolean => lit(s.plan, s.pos, s.facing, g);

/** The ghosts drift; one kept in the light too long takes time off the clock and goes far away. */
export function haunt<S extends Spooked>(s: S, dt: number, lamps: readonly Lamp[]): S {
  if (!s.ghosts.length) return s;
  const rng: RngState = [...s.rng];
  const need = AS.ghostSec[s.tier];
  let left = s.left;
  const events = [...s.events];
  const ghosts = s.ghosts.map((g) => {
    let to = g.to;
    let d = Math.hypot(to.x - g.x, to.y - g.y);
    if (d < 0.3) {
      to = anywhere(s.plan, rng);
      d = Math.hypot(to.x - g.x, to.y - g.y);
    }
    const k = d > 0 ? Math.min(1, (AS.ghostSpeed * dt) / d) : 0;
    const at = { x: g.x + (to.x - g.x) * k, y: g.y + (to.y - g.y) * k };
    const litFor = inLight(s.plan, lamps, at) ? g.litFor + dt : 0;
    if (litFor < need) return { ...at, to, litFor };
    left -= AS.ghostCost;
    events.push({ at: s.time, kind: 'ghost' as const, ...at });
    return farGhost(
      s.plan,
      rng,
      lamps.map((l) => l.pos),
    );
  });
  return { ...s, rng, ghosts, left, events };
}

/** The rangers wander and chase; one that reaches the hiker kicks them out. */
function patrol(s: AbandonedState, dt: number): AbandonedState {
  if (!s.rangers.length) return s;
  const rng: RngState = [...s.rng];
  const w: Watch = {
    plan: s.plan,
    solid: s.solid,
    pos: s.pos,
    hidden: null,
    turnTime: s.turnTime,
  };
  const turnAround = AS.tiers[s.tier].turnAround;
  const rangers = stepPatrol(w, s.rangers, dt, rng, AS.ranger, turnAround, WANDER);
  const events = [...s.events];
  rangers.forEach((r, k) => {
    if (r.mode === 'chase' && s.rangers[k]!.mode !== 'chase')
      events.push({ at: s.time, kind: 'seen', x: r.pos.x, y: r.pos.y });
  });
  if (!caughtBy(w, rangers, AS.ranger)) return { ...s, rng, rangers, events };
  // Kicked out: they keep what they found.
  return {
    ...s,
    rng,
    rangers,
    kicked: s.turnTime,
    kickedOut: [...s.kickedOut, current(s.turns)!],
    searching: null,
    path: [],
    then: null,
    move: { x: 0, y: 0 },
    events: [...events, { at: s.time, kind: 'kicked', x: s.pos.x, y: s.pos.y }],
  };
}

export function tick(s0: AbandonedState, dt: number): AbandonedState {
  if (s0.over) return s0;
  let s: AbandonedState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  s = {
    ...s,
    turnTime: s.turnTime + dt,
    events: s.events.filter((e) => s.time - e.at < 2),
  };
  if (s.kicked !== null) return s.turnTime - s.kicked < AS.kickedSec ? s : nextTurn(s);
  s = { ...s, left: s.left - dt };
  if (s.left <= 0) return nextTurn({ ...s, left: 0 });
  s = moveHiker(s, dt);
  return patrol(haunt(spook(s, dt, [s]), dt, [s]), dt);
}

export const result = (s: AbandonedState): MinigameResult => winsResult(s.turns.order, s.wins);
