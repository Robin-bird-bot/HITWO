/**
 * Abandoned Ranger Station, the challenge (was Creepy Ranger Station;
 * docs/design/47-opportunities-and-new-challenges.md, section 8.4;
 * 48-hikers-games-and-gallery.md, section 6.4; and
 * 55-medium-fixes-caps-and-the-shop.md, section 2): the station engine as
 * a challenge. Find the keys while bears patrol, then get out the back door.
 *
 * - **The station:** each **area** fits one screen (no scrolling): dark, lit
 *   only by the headlamp, with lockers and barrels to hide in. Tiers I–III
 *   have one area; Tier IV two, joined by a door; Tier V three, joined by a
 *   door and a staircase. The areas sit side by side in one plan, walled
 *   off from each other: walking into a door or stairs fades to the next
 *   area, and the hiker comes in at the matching door.
 * - **Keys** are hidden in the furniture, each in a different room (never
 *   the start room while there are others): more than needed at the low
 *   tiers, at least one in each area at Tiers IV–V. Once enough are found
 *   the back door (in the top wall of the last area) opens; whoever reaches
 *   it gets the party out. Extra keys do nothing.
 * - **Resources lie about** on the floor: walking over one picks it up. A
 *   hiker the bear catches loses what they picked up; the rest keep theirs.
 * - **Bears** wander the rooms of their own area and see in a cone in front
 *   of them (`station/patrol.ts`; 64-touch-reworks.md, section 2: they move
 *   on instead of standing guard, start away from the hiker and leave a
 *   hiding hiker alone). One that sees the hiker **chases** them. A chase
 *   ends by hiding in a locker or barrel: **hiding is always safe** (55,
 *   2.3). A bear that watched the hiker hide walks to the spot, sniffs about,
 *   then moves on. A bear that reaches the hiker **catches** them.
 * - **The wanderer** (Tier V): one of the first area's bears follows the
 *   hiker through every door, coming in a few seconds after them, and
 *   wanders whatever area it's in.
 * - **Running** (hold Shift, or double-click) is faster but loud: bears in
 *   earshot (in the same area) come to look. Walking is quiet.
 * - **Walking to a piece** (a click or a tap) hides in it or searches it on
 *   arrival (64-touch-reworks.md, section 5: `then`); a click or tap while
 *   searching stops the search and walks there.
 * - **One hiker at a time:** a caught hiker fails; keys found stay found;
 *   the next hiker starts at the entrance (and the bears go back to where
 *   they started). Out the back door: everyone not caught passes. All caught: all
 *   fail.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick, seedRng, shuffle } from '../../engine/rng';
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
import {
  caughtBy,
  goTo,
  makePatrol,
  sees as patrolSees,
  stepPatrol,
  type PatrolNumbers,
  type Patroller,
  type Watch,
} from '../station/patrol';
import {
  cellOf,
  distTo,
  insideOf,
  makePlan,
  pathTo,
  roomAt,
  solidSet,
  type Doorway,
  type Furniture,
  type Plan,
  type Room,
  type Way,
  type WaySide,
} from '../station/plan';
import { follow, nearestFree, slide } from '../station/walk';
import { areaAtX, areaOf, doorToward } from './areas';
import { hearStep, type Heard } from './hearing';

export { areaOf, doorToward, roomAt };

const CS = BALANCE.minigames.creepyStation;
const ST = BALANCE.minigames.station;
const BEAR = CS.bear;

/**
 * A bear's numbers at a tier: `bear`'s, with the tier's walk, charge and
 * sight (57-minigame-changes.md, section 1.2: a little easier at Tiers I–II).
 */
export function bearFor(tier: Tier): PatrolNumbers {
  const t = CS.tiers[tier];
  return { ...BEAR, walk: t.walk, chase: t.chase, sight: t.sight };
}

type Pt = { x: number; y: number };

/** A bear: a patrol (station/patrol.ts) with the bear's numbers. */
export type Bear = Patroller;

/** A resource lying on the floor. */
export interface Loose {
  id: number;
  x: number;
  y: number;
  resource: string;
}

/** A door or stairs between two areas (55, section 2.1). */
export interface AreaDoor {
  /** The area it's in, and its wall cell. */
  area: number;
  x: number;
  y: number;
  /** The cell just inside it, and the step from there into the wall. */
  inside: Pt;
  out: Pt;
  kind: 'door' | 'stairs';
  /** The door on the other side (its index), where the hiker comes in. */
  to: number;
}

/**
 * A bear's step (57-minigame-changes.md, section 1.1): which bear, when, its
 * count in the game, and how the hiker hears it (null: too far to hear).
 */
export interface BearStep {
  n: number;
  at: number;
  bear: number;
  heard: Heard | null;
}

export interface CreepyState {
  tier: Tier;
  /**
   * How long a catch holds the game before the next hiker: longer while the
   * bear jumpscare plays (48-hikers-games-and-gallery.md, section 7).
   */
  caughtSec: number;
  turns: Turns;
  /** Every area side by side, walled off from each other (one screen each). */
  plan: Plan;
  solid: Set<number>;
  areas: number;
  /** The doors and stairs between areas, in pairs. */
  doors: AreaDoor[];
  keyIn: number[];
  keysFound: number;
  /** The keys that open the back door. */
  keysNeeded: number;
  searched: number[];
  searching: { id: number; at: number } | null;
  /** Resources still on the floor, and what each hiker has picked up (kept unless caught). */
  loose: Loose[];
  picked: Record<string, string[]>;
  bears: Bear[];
  /** The bears as they start (for each new hiker). */
  bearStart: Bear[];
  pos: Pt;
  facing: number;
  aimed: boolean;
  path: Pt[];
  move: Pt;
  running: boolean;
  /** Walking to this door (its index) to go through it. */
  toDoor: number | null;
  /**
   * Walking to a piece: what to do once the path ends with it in reach
   * (64-touch-reworks.md, section 5). A new walk, a held key, hiding,
   * searching or getting caught clears it.
   */
  then: { act: 'search' | 'hide'; id: number } | null;
  /** Hiding in this piece (its id). */
  hidden: number | null;
  /** `door`: going through a door (`through`), the screen fading. */
  stage: 'search' | 'door' | 'caught' | 'out';
  stageTime: number;
  through: number | null;
  /** The wanderer comes in at this door (its index) at this time in the turn. */
  follow: { at: number; door: number } | null;
  caught: string[];
  /** Someone got out the back door. */
  escaped: boolean;
  /**
   * The bears' footsteps (57, section 1.1): how far each bear has gone since
   * its last step (cells), and the steps of the last second (newest last).
   */
  strides: number[];
  steps: BearStep[];
  stepCount: number;
  turnTime: number;
  events: {
    at: number;
    kind:
      | 'key'
      | 'empty'
      | 'seen'
      | 'caught'
      | 'heard'
      | 'open'
      | 'pickup'
      | 'through'
      | 'follow'
      | 'sniff';
    x: number;
    y: number;
    /** A pickup's resource. */
    resource?: string;
  }[];
  time: number;
  over: boolean;
  rng: RngState;
}

const hidingKinds = (f: Furniture) => f.kind === 'locker' || f.kind === 'barrel';
const middle = (c: Pt): Pt => ({ x: c.x + 0.5, y: c.y + 0.5 });

/**
 * How areas join (55, 2.1): the first by a door (right wall to left wall),
 * the next by stairs (top wall up to the bottom wall), and so on.
 */
const LINKS: readonly { on: WaySide; in: WaySide; kind: AreaDoor['kind'] }[] = [
  { on: 'right', in: 'left', kind: 'door' },
  { on: 'top', in: 'bottom', kind: 'stairs' },
];

/** The view of the state a bear needs. */
export const watch = (s: CreepyState): Watch => ({
  plan: s.plan,
  solid: s.solid,
  pos: s.pos,
  hidden: s.hidden,
  turnTime: s.turnTime,
});

/**
 * The keys: each in a different room, the start room last of all; with
 * more than one area, one in each area first (55, 2.2).
 */
function hideKeys(p: Plan, rng: RngState, n: number, areas: number): number[] {
  const startRoom = roomAt(p, cellOf(p.start));
  const searchable = shuffle(
    rng,
    p.furniture.filter((f) => !hidingKinds(f)),
  );
  const byRoom = new Map<number, Furniture>();
  for (const f of searchable) if (!byRoom.has(f.room)) byRoom.set(f.room, f);
  const spread = [...byRoom.values()].sort(
    (a, b) => Number(a.room === startRoom) - Number(b.room === startRoom),
  );
  const keys: number[] = [];
  if (areas > 1)
    for (let a = 0; a < areas && keys.length < n; a++) {
      const f = [...spread, ...searchable].find((x) => areaAtX(x.x) === a);
      if (f) keys.push(f.id);
    }
  for (const f of spread) if (keys.length < n && !keys.includes(f.id)) keys.push(f.id);
  // Fewer rooms with furniture than keys: the rest anywhere.
  for (const f of searchable) if (keys.length < n && !keys.includes(f.id)) keys.push(f.id);
  return keys;
}

/** Resources on free floor cells, away from the entrance, the doors and each other. */
function scatter(
  p: Plan,
  solid: Set<number>,
  rng: RngState,
  n: number,
  pool: readonly string[],
): Loose[] {
  const out: Loose[] = [];
  const startRoom = roomAt(p, cellOf(p.start));
  const free: Pt[] = [];
  p.rooms.forEach((r, k) => {
    if (k === startRoom && p.rooms.length > 1) return;
    for (let x = r.x0; x <= r.x1; x++)
      for (let y = r.y0; y <= r.y1; y++) if (!solid.has(y * p.cols + x)) free.push({ x, y });
  });
  for (const c of shuffle(rng, free)) {
    if (out.length >= n) break;
    if (out.some((o) => Math.abs(o.x - c.x - 0.5) + Math.abs(o.y - c.y - 0.5) < 6)) continue;
    out.push({ id: out.length, x: c.x + 0.5, y: c.y + 0.5, resource: pick(rng, pool) });
  }
  return out;
}

/** One area's plan, and its bears. */
interface Part {
  plan: Plan;
  bears: Bear[];
}

/** A door between areas, moved over to its area's place in the whole plan. */
function areaDoor(w: Way, area: number, kind: AreaDoor['kind'], to: number): AreaDoor {
  const dx = area * ST.cols;
  const i = insideOf(w);
  return {
    area,
    x: w.x + dx,
    y: w.y,
    inside: { x: i.x + dx, y: i.y },
    out: { x: w.x - i.x, y: w.y - i.y },
    kind,
    to,
  };
}

/** The areas side by side in one plan (each keeps its own walls), their bears, and the doors between them. */
function join(parts: readonly Part[]): { plan: Plan; bears: Bear[]; doors: AreaDoor[] } {
  if (parts.length === 1) return { plan: parts[0]!.plan, bears: parts[0]!.bears, doors: [] };
  const w = ST.cols;
  const rows = parts[0]!.plan.rows;
  const cols = w * parts.length;
  const walls = Array.from({ length: cols * rows }, (_, k) => {
    const x = k % cols;
    const a = Math.floor(x / w);
    return parts[a]!.plan.walls[Math.floor(k / cols) * w + (x - a * w)]!;
  });
  const rooms: Room[] = [];
  const doorways: Doorway[] = [];
  const exits: Pt[] = [];
  const startRooms: number[] = [];
  const furniture: Furniture[] = [];
  const bears: Bear[] = [];
  const shift = (p: Pt, dx: number) => ({ x: p.x + dx, y: p.y });
  let id = 0;
  parts.forEach(({ plan, bears: own }, a) => {
    const dx = a * w;
    const base = rooms.length;
    rooms.push(...plan.rooms.map((r) => ({ ...r, x0: r.x0 + dx, x1: r.x1 + dx })));
    doorways.push(
      ...plan.doorways.map((d) => ({
        a: d.a + base,
        b: d.b + base,
        cells: d.cells.map((c) => shift(c, dx)),
      })),
    );
    exits.push(...plan.exits.map((c) => shift(c, dx)));
    startRooms.push(...plan.startRooms.map((r) => r + base));
    for (const f of plan.furniture)
      furniture.push({ ...f, id: id++, x: f.x + dx, room: f.room + base });
    for (const b of own)
      bears.push({
        ...b,
        pos: shift(b.pos, dx),
        recent: b.recent.map((r) => r + base),
        goal: b.goal && { room: b.goal.room + base, cell: shift(b.goal.cell, dx) },
        path: b.path.map((c) => shift(c, dx)),
        target: b.target && shift(b.target, dx),
        stay: { ...shift(b.stay, dx), at: b.stay.at },
      });
  });
  const doors: AreaDoor[] = [];
  for (let k = 0; k + 1 < parts.length; k++) {
    const link = LINKS[k % LINKS.length]!;
    const i = doors.length;
    doors.push(
      areaDoor(parts[k]!.plan.ways!.at(-1)!, k, link.kind, i + 1),
      areaDoor(parts[k + 1]!.plan.ways![0]!, k + 1, link.kind, i),
    );
  }
  const first = parts[0]!.plan;
  const last = parts.at(-1)!.plan;
  const dx = (parts.length - 1) * w;
  return {
    plan: {
      cols,
      rows,
      walls,
      rooms,
      doorways,
      exits,
      startRooms,
      furniture,
      start: first.start,
      entrance: first.entrance,
      ...(last.backDoor ? { backDoor: shift(last.backDoor, dx) } : {}),
    },
    bears,
    doors,
  };
}

export function newCreepy(
  options: {
    tier: Tier;
    caughtSec?: number;
    /** The resources lying about come from these (the place's); none: no resources. */
    pool?: readonly string[];
    /** Testing: the rooms in each area, instead of the tier's. */
    rooms?: number;
    /** Testing: the areas, instead of the tier's. */
    areas?: number;
  },
  order: readonly string[],
  seed: number,
): CreepyState {
  const rng = seedRng(seed);
  const t = CS.tiers[options.tier];
  const rooms = options.rooms ?? t.rooms;
  const areas = Math.max(1, options.areas ?? t.areas);
  const parts = Array.from({ length: areas }, (_, k): Part => {
    const hiding = Array.from(
      { length: rooms },
      () => (nextFloat(rng) < 0.5 ? 'locker' : 'barrel') as 'locker' | 'barrel',
    );
    // The way in from the area before (first, where the hiker comes in), then the way on.
    const ways: WaySide[] = [
      ...(k > 0 ? [LINKS[(k - 1) % LINKS.length]!.in] : []),
      ...(k < areas - 1 ? [LINKS[k % LINKS.length]!.on] : []),
    ];
    const plan = makePlan(rng, rooms, CS.furniture, hiding, {
      backDoor: k === areas - 1,
      ...(ways.length ? { ways, entrance: k === 0 } : {}),
    });
    // Each area's own bears, starting away from the room the hiker comes in by
    // (64, 2.4); one of the first area's may wander (and follows the hiker through doors).
    const bears = makePatrol(
      plan,
      solidSet(plan),
      rng,
      { count: t.bears, wanderers: k === 0 ? t.wanderers : 0, turnEverySec: BEAR.turnEverySec },
      CS.wander,
    );
    return { plan, bears };
  });
  const { plan, bears, doors } = join(parts);
  const solid = solidSet(plan);
  const keyIn = hideKeys(plan, rng, t.keysHidden, areas);
  const pool = options.pool ?? [];
  const loose = pool.length ? scatter(plan, solid, rng, t.loose, pool) : [];
  return {
    tier: options.tier,
    caughtSec: options.caughtSec ?? CS.caughtSec,
    turns: newTurns(order),
    plan,
    solid,
    areas,
    doors,
    keyIn,
    keysFound: 0,
    keysNeeded: Math.min(t.keysNeeded, keyIn.length),
    searched: [],
    searching: null,
    loose,
    picked: {},
    bears,
    bearStart: bears,
    pos: { ...plan.start },
    facing: -Math.PI / 2,
    aimed: false,
    path: [],
    move: { x: 0, y: 0 },
    running: false,
    toDoor: null,
    then: null,
    hidden: null,
    stage: 'search',
    stageTime: 0,
    through: null,
    follow: null,
    caught: [],
    escaped: false,
    strides: bears.map(() => 0),
    steps: [],
    stepCount: 0,
    turnTime: 0,
    events: [],
    time: 0,
    over: order.length === 0,
    rng,
  };
}

const active = (s: CreepyState) => !s.over && playing(s.turns) && s.stage === 'search';

/** The back door's open: enough keys are found. */
export const exitOpen = (s: Pick<CreepyState, 'keysFound' | 'keysNeeded'>): boolean =>
  s.keysFound >= s.keysNeeded;

/** The cell just inside the back door (where the hiker walks to get out). */
export const exitCell = (s: CreepyState): Pt | null =>
  s.plan.backDoor ? { x: s.plan.backDoor.x, y: s.plan.backDoor.y + 1 } : null;

/** The keys found in each area (for the strip at the top). */
export function keysByArea(s: CreepyState): number[] {
  const out = Array.from({ length: s.areas }, () => 0);
  for (const id of s.searched) {
    if (!s.keyIn.includes(id)) continue;
    const f = s.plan.furniture.find((x) => x.id === id);
    if (f) out[areaOf(s, f)]! += 1;
  }
  return out;
}

/**
 * Which way the arrow beside the hiker points once the door's open: along
 * the way there (a few cells ahead on the path), not through walls; to the
 * right door or stairs while the back door is in another area. Null while
 * it's locked, or while hiding.
 */
export function exitHeading(s: CreepyState): number | null {
  const exit = exitCell(s);
  if (!exit || !exitOpen(s) || s.hidden !== null || s.over) return null;
  const way = doorToward(s, areaOf(s, s.pos), areaOf(s, exit));
  const goal = way ? way.inside : exit;
  const path = pathTo(s.plan, s.solid, cellOf(s.pos), goal) ?? [];
  const ahead = path[Math.min(2, path.length - 1)] ?? goal;
  const to = path.length
    ? middle(ahead)
    : way
      ? { x: way.x + 0.5, y: way.y + 0.5 }
      : { x: goal.x + 0.5, y: 0 };
  return Math.atan2(to.y - s.pos.y, to.x - s.pos.x);
}

/** Where the hiker looks: the pointer (a mouse). */
export const look = (s: CreepyState, angle: number): CreepyState =>
  s.over ? s : { ...s, facing: angle, aimed: true };

/** Held keys: a direction; Shift runs. */
export const steer = (s: CreepyState, x: number, y: number, run: boolean): CreepyState =>
  s.over
    ? s
    : {
        ...s,
        move: { x, y },
        running: run && (x !== 0 || y !== 0),
        ...(x || y ? { path: [], toDoor: null, then: null } : {}),
      };

/** What a player does in the station (on one device, and online: `together.ts`). */
export type CreepyAct =
  | { walk: Pt; run?: boolean }
  | { search: number }
  | { hide: number }
  | 'unhide'
  /** E: get out, search or hide, whichever fits here. */
  | 'press'
  /** Held keys (or the WALK stick): a direction; `run` with Shift. */
  | { steer: Pt; run?: boolean }
  /** Where the headlamp points (an angle); null: the way they walk again. */
  | { look: number | null };

export function doAct(s: CreepyState, a: CreepyAct): CreepyState {
  if (a === 'unhide') return unhide(s);
  if (a === 'press') return pressE(s);
  if ('walk' in a) return walkTo(s, a.walk, a.run);
  if ('search' in a) return search(s, a.search);
  if ('hide' in a) return hide(s, a.hide);
  if ('steer' in a) return steer(s, a.steer.x, a.steer.y, !!a.run);
  if (a.look === null) return s.aimed ? { ...s, aimed: false } : s;
  return look(s, a.look);
}

/** The piece of furniture on a cell, if any. */
export const pieceAt = (p: Plan, cell: Pt): Furniture | undefined =>
  p.furniture.find((f) => cell.y === f.y && cell.x >= f.x && cell.x < f.x + f.w);

/** An area's cells, its outer walls included. */
const areaBox = (area: number) => ({
  x0: area * ST.cols,
  y0: 0,
  x1: (area + 1) * ST.cols - 1,
  y1: ST.rows - 1,
});

/**
 * Click or tap a cell: walk (or run) there (a wall: the free cell nearest
 * it in that area); a piece in reach: search it or hide in it at once; out
 * of reach, walk beside it and do that on arrival (`then`); a door, go
 * through it. While hiding: get out (the next one walks). While searching:
 * the piece being searched carries on; anywhere else stops the search (the
 * piece stays unsearched) and walks there (64-touch-reworks.md, section 5).
 */
export function walkTo(s: CreepyState, cell: Pt, run = false): CreepyState {
  if (!active(s)) return s;
  if (s.hidden !== null) return unhide(s);
  const piece = pieceAt(s.plan, cell);
  if (s.searching) {
    if (piece?.id === s.searching.id) return s;
    const out = walkTo({ ...s, searching: null }, cell, run);
    return out.path.length || out.searching || out.hidden !== null ? out : s;
  }
  if (piece && distTo(piece, s.pos) <= ST.reachCells)
    return hidingKinds(piece) ? hide(s, piece.id) : search(s, piece.id);
  // The open back door: walk to just inside it. A door or stairs: walk to it, then through.
  const door = s.plan.backDoor;
  const exit = exitCell(s);
  const toDoor = !!door && !!exit && exitOpen(s) && cell.x === door.x && cell.y === door.y;
  const way = s.doors.findIndex((d) => d.x === cell.x && d.y === cell.y);
  const from = cellOf(s.pos);
  const floor = s.solid.has(cell.y * s.plan.cols + cell.x)
    ? nearestFree(s.plan, s.solid, cell, areaBox(areaAtX(cell.x)))
    : cell;
  const targets = piece
    ? [
        { x: piece.x - 1, y: piece.y },
        { x: piece.x + piece.w, y: piece.y },
        { x: piece.x, y: piece.y - 1 },
        { x: piece.x, y: piece.y + 1 },
      ]
    : [way >= 0 ? s.doors[way]!.inside : toDoor ? exit! : floor];
  let best: Pt[] | null = null;
  for (const t of targets) {
    const p = t && pathTo(s.plan, s.solid, from, t);
    if (p && (!best || p.length < best.length)) best = p;
  }
  // What to do there: hide, or search what's not searched yet.
  const then =
    piece && (hidingKinds(piece) || !s.searched.includes(piece.id))
      ? { act: hidingKinds(piece) ? ('hide' as const) : ('search' as const), id: piece.id }
      : null;
  return best ? { ...s, path: best, running: run, toDoor: way >= 0 ? way : null, then } : s;
}

/** Searches a piece of furniture in reach. */
export function search(s: CreepyState, id: number): CreepyState {
  if (!active(s) || s.searching || s.hidden !== null || s.searched.includes(id)) return s;
  const f = s.plan.furniture.find((x) => x.id === id);
  if (!f || hidingKinds(f) || distTo(f, s.pos) > ST.reachCells) return s;
  return { ...s, searching: { id, at: s.turnTime }, path: [], running: false, then: null };
}

/**
 * Hides in a locker or barrel in reach: always safe (55, 2.3). A chasing
 * bear that sees it happen goes to the spot to sniff about.
 */
export function hide(s: CreepyState, id: number): CreepyState {
  if (!active(s) || s.hidden !== null) return s;
  const f = s.plan.furniture.find((x) => x.id === id);
  if (!f || !hidingKinds(f) || distTo(f, s.pos) > ST.reachCells) return s;
  const w = watch(s);
  const bears = s.bears.map((b) =>
    b.mode === 'chase' && patrolSees(w, b, bearFor(s.tier))
      ? { ...b, sawHide: true, target: { x: f.x + 0.5, y: f.y + 0.5 } }
      : b,
  );
  return {
    ...s,
    hidden: id,
    searching: null,
    path: [],
    move: { x: 0, y: 0 },
    running: false,
    toDoor: null,
    then: null,
    bears,
  };
}

export const unhide = (s: CreepyState): CreepyState =>
  s.hidden === null ? s : { ...s, hidden: null };

/** E: get out of hiding; search what's in reach; or hide in what's in reach. */
export function pressE(s: CreepyState): CreepyState {
  if (s.hidden !== null) return unhide(s);
  const near = s.plan.furniture
    .filter(
      (f) => distTo(f, s.pos) <= ST.reachCells && (hidingKinds(f) || !s.searched.includes(f.id)),
    )
    .sort((a, b) => distTo(a, s.pos) - distTo(b, s.pos))[0];
  if (!near) return s;
  return hidingKinds(near) ? hide(s, near.id) : search(s, near.id);
}

/** Whether a bear sees the hiker now: in its cone and in sight, close enough, not hidden (right beside it, always). */
export const sees = (s: CreepyState, b: Bear): boolean => patrolSees(watch(s), b, bearFor(s.tier));

/** Out the back door: everyone not caught passes. All caught: everyone fails. */
function finishAll(s: CreepyState): CreepyState {
  const done = Object.fromEntries(
    s.turns.order.map((id) => [id, s.escaped && !s.caught.includes(id)]),
  );
  return {
    ...s,
    stage: 'out',
    over: true,
    turns: { ...s.turns, done, at: s.turns.order.length, handoff: 0 },
  };
}

/**
 * The door the hiker is walking into, if any: they walked to it (a click),
 * or they're pressing into it with the keys.
 */
function walkingInto(s: CreepyState): number | null {
  if (s.hidden !== null || s.searching) return null;
  const c = cellOf(s.pos);
  const i = s.doors.findIndex((d) => d.inside.x === c.x && d.inside.y === c.y);
  const d = s.doors[i];
  if (!d) return null;
  if (s.toDoor === i && !s.path.length) return i;
  const face = { x: d.inside.x + 0.5 + d.out.x / 2, y: d.inside.y + 0.5 + d.out.y / 2 };
  const gap = (face.x - s.pos.x) * d.out.x + (face.y - s.pos.y) * d.out.y;
  const pressing = s.move.x * d.out.x + s.move.y * d.out.y > 0;
  return pressing && gap <= CS.doorPressCells ? i : null;
}

/**
 * Through a door (the middle of the fade): the hiker comes in at the
 * matching door, a step inside it; the wanderer will follow.
 */
function comeThrough(s: CreepyState, i: number): CreepyState {
  const to = s.doors[s.doors[i]!.to]!;
  const step = { x: to.inside.x - to.out.x, y: to.inside.y - to.out.y };
  const pos = middle(s.solid.has(step.y * s.plan.cols + step.x) ? to.inside : step);
  const wanderer = s.bears.some((b) => b.wanders);
  return {
    ...s,
    pos,
    ...(s.aimed ? {} : { facing: Math.atan2(-to.out.y, -to.out.x) }),
    path: [],
    toDoor: null,
    follow: wanderer ? { at: s.turnTime + CS.followSec, door: s.doors[i]!.to } : null,
  };
}

/**
 * The wanderer reaches the door and comes in; it looks around, then wanders
 * this area, picking its rooms as every bear does (64, 2.1).
 */
function comeIn(s: Pick<CreepyState, 'turnTime'>, bears: Bear[], door: AreaDoor): Bear[] {
  const k = bears.findIndex((b) => b.wanders);
  if (k < 0) return bears;
  const out = [...bears];
  const pos = middle(door.inside);
  out[k] = {
    ...bears[k]!,
    pos,
    facing: Math.atan2(-door.out.y, -door.out.x),
    mode: 'search',
    until: s.turnTime + BEAR.searchSec,
    recent: [],
    goal: null,
    path: [],
    target: null,
    sawHide: false,
    stay: { ...pos, at: s.turnTime },
    nearHide: null,
  };
  return out;
}

export function tick(s0: CreepyState, dt: number): CreepyState {
  if (s0.over) return s0;
  let s: CreepyState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.stage === 'caught') {
    if (s.stageTime + dt < s.caughtSec) return { ...s, stageTime: s.stageTime + dt };
    const turns = endTurn(s.turns, false);
    if (allDone(turns)) return finishAll({ ...s, turns });
    // The next hiker at the entrance; the bears back where they started.
    return {
      ...s,
      turns,
      stage: 'search',
      stageTime: 0,
      pos: { ...s.plan.start },
      facing: -Math.PI / 2,
      path: [],
      move: { x: 0, y: 0 },
      running: false,
      toDoor: null,
      then: null,
      hidden: null,
      searching: null,
      through: null,
      follow: null,
      bears: s.bearStart,
      strides: s.bearStart.map(() => 0),
      turnTime: 0,
    };
  }
  if (s.stage === 'door') return doorStep(s, dt);
  s = { ...s, turnTime: s.turnTime + dt, events: s.events.filter((e) => s.time - e.at < 2) };
  s = hikerStep(s, dt);
  if (s.over || s.stage !== 'search') return s;
  return bearsStep(comeAfter(noise(s)), dt);
}

/** Going through a door: the hiker moves over at the darkest moment of the fade. */
export function doorStep(s0: CreepyState, dt: number): CreepyState {
  let s = s0;
  const half = CS.fadeSec / 2;
  const t = s.stageTime + dt;
  if (s.stageTime < half && t >= half && s.through !== null) s = comeThrough(s, s.through);
  if (t < CS.fadeSec) return { ...s, stageTime: t };
  return { ...s, stage: 'search', stageTime: 0, through: null };
}

/**
 * The hiker's own part of a step: searching, moving, picking things up, and
 * going out the back door (`over`) or into another one (`stage`).
 */
export function hikerStep(s0: CreepyState, dt: number): CreepyState {
  let s = s0;
  const events = [...s.events];
  // Searching.
  if (s.searching && s.turnTime - s.searching.at >= ST.searchSec) {
    const id = s.searching.id;
    const f = s.plan.furniture.find((x) => x.id === id)!;
    const key = s.keyIn.includes(id);
    s = {
      ...s,
      searching: null,
      searched: [...s.searched, id],
      keysFound: s.keysFound + (key ? 1 : 0),
    };
    events.push({ at: s.time, kind: key ? 'key' : 'empty', x: f.x + f.w / 2, y: f.y });
    // The key that opens the back door (extra keys after it do nothing).
    if (key && s.keysFound === s.keysNeeded && s.plan.backDoor)
      events.push({ at: s.time, kind: 'open', x: s.plan.backDoor.x + 0.5, y: 0.5 });
    // No back door to reach (never, but safe): the last key gets everyone out.
    if (exitOpen(s) && !s.plan.backDoor) return finishAll({ ...s, escaped: true, events });
  }
  // Moving.
  if (!s.searching && s.hidden === null) {
    const speed = (s.running ? ST.run : ST.walk) * dt;
    if (s.move.x || s.move.y) {
      const len = Math.hypot(s.move.x, s.move.y);
      const pos = slide(s.plan, s.solid, s.pos, (s.move.x / len) * speed, (s.move.y / len) * speed);
      s = { ...s, pos, ...(s.aimed ? {} : { facing: Math.atan2(s.move.y, s.move.x) }) };
    } else if (s.path.length) {
      const f = follow(s.plan, s.solid, s.pos, s.path, speed);
      s = {
        ...s,
        pos: f.pos,
        path: f.path,
        ...(f.heading !== null && !s.aimed ? { facing: f.heading } : {}),
      };
      if (!f.path.length) s = { ...s, running: false };
    }
    // There: hide in or search the piece walked to, if it's in reach (64, section 5).
    if (s.then && !s.path.length) s = arrive(s);
  }
  // Picking up what lies about.
  const who = current(s.turns)!;
  const grab = s.hidden === null ? s.loose.filter((l) => near(l, s.pos, CS.pickupCells)) : [];
  if (grab.length) {
    s = {
      ...s,
      loose: s.loose.filter((l) => !grab.includes(l)),
      picked: { ...s.picked, [who]: [...(s.picked[who] ?? []), ...grab.map((l) => l.resource)] },
    };
    for (const l of grab)
      events.push({ at: s.time, kind: 'pickup', x: l.x, y: l.y, resource: l.resource });
  }
  // Out the back door.
  const exit = exitCell(s);
  if (exit && exitOpen(s) && near(middle(exit), s.pos, CS.exitCells))
    return finishAll({ ...s, escaped: true, events });
  // Into a door or stairs: the fade to the next area.
  const into = walkingInto(s);
  if (into !== null) {
    const d = s.doors[into]!;
    // A clicked path ends here; held keys (and Shift) carry on through.
    const held = s.move.x !== 0 || s.move.y !== 0;
    return {
      ...s,
      stage: 'door',
      stageTime: 0,
      through: into,
      path: [],
      running: held && s.running,
      toDoor: null,
      events: [...events, { at: s.time, kind: 'through', x: d.x + 0.5, y: d.y + 0.5 }],
    };
  }
  return { ...s, events };
}

/** Running is loud: bears in earshot (in this area) come to look. */
export function noise(s: CreepyState): CreepyState {
  const here = areaOf(s, s.pos);
  const moving = s.move.x !== 0 || s.move.y !== 0 || s.path.length > 0;
  if (!s.running || !moving) return s;
  const w = watch(s);
  const events = [...s.events];
  return {
    ...s,
    events,
    bears: s.bears.map((b) => {
      if (
        b.mode === 'chase' ||
        areaOf(s, b.pos) !== here ||
        Math.hypot(b.pos.x - s.pos.x, b.pos.y - s.pos.y) > BEAR.hear
      )
        return b;
      if (
        b.mode === 'look' &&
        b.target &&
        Math.hypot(b.target.x - s.pos.x, b.target.y - s.pos.y) < 2
      )
        return b;
      events.push({ at: s.time, kind: 'heard', x: b.pos.x, y: b.pos.y });
      return { ...goTo(w, b, s.pos), mode: 'look' as const, target: { ...s.pos } };
    }),
  };
}

/** The wanderer comes in after the hiker, once it's reached the door. */
export function comeAfter<
  S extends Pick<CreepyState, 'follow' | 'turnTime' | 'doors' | 'bears' | 'events' | 'time'>,
>(s: S): S {
  if (!s.follow || s.turnTime < s.follow.at) return s;
  const door = s.doors[s.follow.door]!;
  return {
    ...s,
    bears: comeIn(s, s.bears, door),
    events: [...s.events, { at: s.time, kind: 'follow', x: door.x + 0.5, y: door.y + 0.5 }],
    follow: null,
  };
}

/** What the bears did that's heard: one starting a chase, or sniffing about. */
export const bearEvents = (
  before: readonly Bear[],
  bears: readonly Bear[],
  at: number,
): CreepyState['events'] =>
  bears.flatMap((b, k) => {
    const kind =
      b.mode === before[k]!.mode
        ? null
        : b.mode === 'chase'
          ? ('seen' as const)
          : b.mode === 'sniff'
            ? ('sniff' as const)
            : null;
    return kind ? [{ at, kind, x: b.pos.x, y: b.pos.y }] : [];
  });

/** The bears' part of a step; one that reaches the hiker catches them. */
function bearsStep(s0: CreepyState, dt: number): CreepyState {
  let s = s0;
  const rng: RngState = [...s.rng];
  const before = s.bears;
  const turnAround = CS.tiers[s.tier].turnAround;
  const numbers = bearFor(s.tier);
  const bears = stepPatrol(watch(s), before, dt, rng, numbers, turnAround, CS.wander);
  s = { ...s, rng, bears, events: [...s.events, ...bearEvents(before, bears, s.time)] };
  s = { ...s, ...footsteps(s, before, dt, (k) => hearStep(s, k)) };
  return caughtBy(watch(s), bears, numbers) ? getCaught(s) : s;
}

/** Caught: they lose what they picked up. */
export function getCaught(s: CreepyState): CreepyState {
  const who = current(s.turns)!;
  const picked = { ...s.picked };
  delete picked[who];
  return {
    ...s,
    stage: 'caught',
    stageTime: 0,
    path: [],
    then: null,
    caught: [...s.caught, who],
    picked,
    events: [...s.events, { at: s.time, kind: 'caught', x: s.pos.x, y: s.pos.y }],
  };
}

const near = (a: Pt, b: Pt, r: number) => Math.hypot(a.x - b.x, a.y - b.y) <= r;

/** The end of a walk to a piece: hide in it or search it, if it's in reach (else nothing). */
function arrive(s0: CreepyState): CreepyState {
  const then = s0.then;
  const s = { ...s0, then: null };
  if (!then) return s;
  const f = s.plan.furniture.find((x) => x.id === then.id);
  if (!f || distTo(f, s.pos) > ST.reachCells) return s;
  return then.act === 'hide' ? hide(s, then.id) : search(s, then.id);
}

/**
 * The bears' footsteps (57, section 1.1): a step each `stepCells` a bear goes,
 * so at its own pace (walking or charging), heard from where the hiker is
 * now. The wanderer following the hiker through a door steps at its walk the
 * whole way, though it's still in the other area.
 */
export function footsteps<H>(
  s: Pick<CreepyState, 'bears' | 'strides' | 'stepCount' | 'time' | 'follow' | 'tier'> & {
    steps: readonly (Omit<BearStep, 'heard'> & { heard: H })[];
  },
  before: readonly Bear[],
  dt: number,
  /** How a bear's step is heard now. */
  hear: (bear: number) => H,
) {
  const each = CS.steps.stepCells;
  const steps = s.steps.filter((p) => s.time - p.at < 1);
  let count = s.stepCount;
  const strides = s.bears.map((b, k) => {
    const was = before[k] ?? b;
    const moved =
      s.follow && b.wanders
        ? bearFor(s.tier).walk * dt
        : Math.hypot(b.pos.x - was.pos.x, b.pos.y - was.pos.y);
    let stride = (s.strides[k] ?? 0) + moved;
    while (stride >= each) {
      stride -= each;
      steps.push({ n: ++count, at: s.time, bear: k, heard: hear(k) });
    }
    return stride;
  });
  return { strides, steps, stepCount: count };
}

/** How many resources a hiker has picked up (and keeps, unless caught). */
export const pickedCount = (s: CreepyState, id: string): number => s.picked[id]?.length ?? 0;

/**
 * Caught hikers fail; once someone's out the back door, the rest pass.
 * Everyone who wasn't caught keeps what they picked up (`found`).
 */
export function result(
  s: Pick<CreepyState, 'escaped' | 'caught' | 'picked'> & { turns: Pick<Turns, 'order'> },
): MinigameResult {
  const r = quickResult(s.turns.order, (id) => s.escaped && !s.caught.includes(id));
  const found = Object.fromEntries(
    Object.entries(s.picked).filter(([id, ids]) => ids.length && !s.caught.includes(id)),
  );
  return Object.keys(found).length ? { ...r, found } : r;
}
