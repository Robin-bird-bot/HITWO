/**
 * Abandoned Ranger Station, the challenge (was Creepy Ranger Station;
 * docs/design/47-opportunities-and-new-challenges.md, section 8.4, and
 * 48-hikers-games-and-gallery.md, section 6.4): the station engine as a
 * challenge. Find 3 keys while bears patrol, then get out the back door.
 *
 * - **The station:** a big one (the tier's rooms in three rows) that
 *   scrolls with the hiker; dark, lit only by the headlamp; lockers and
 *   barrels to hide in. **3 keys** are hidden in the furniture, each in a
 *   different room (never the start room while there are others).
 * - **The back door:** locked in the top wall of the far room. The third
 *   key opens it; whoever reaches it gets the party out.
 * - **Resources lie about** on the floor: walking over one picks it up. A
 *   hiker the bear catches loses what they picked up; the rest keep theirs.
 * - **Bears** walk set routes and see in a cone in front of them
 *   (`station/patrol.ts`). One that sees the hiker **chases** them. A chase
 *   ends only by hiding in a locker or barrel where the bear can't see (one
 *   that watches you hide comes and gets you). A bear that reaches the
 *   hiker **catches** them.
 * - **Running** (hold Shift, or double-click) is faster but loud: bears in
 *   earshot come to look. Walking is quiet.
 * - **One hiker at a time:** a caught hiker fails; keys found stay found;
 *   the next hiker starts at the entrance (and the bears go back to their
 *   routes). Out the back door: everyone not caught passes. All caught: all
 *   fail.
 * - **By tier:** more rooms and bears; from Tier III they turn around at
 *   random; at Tier V one wanders instead of patrolling.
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
  stepPatroller,
  type Patroller,
  type Watch,
} from '../station/patrol';
import {
  cellOf,
  distTo,
  gridForRooms,
  makePlan,
  pathTo,
  solidSet,
  type Furniture,
  type Plan,
} from '../station/plan';
import { follow, slide } from '../station/walk';

const CS = BALANCE.minigames.creepyStation;
const ST = BALANCE.minigames.station;
const BEAR = CS.bear;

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

export interface CreepyState {
  tier: Tier;
  /**
   * How long a catch holds the game before the next hiker: longer while the
   * bear jumpscare plays (48-hikers-games-and-gallery.md, section 7).
   */
  caughtSec: number;
  turns: Turns;
  plan: Plan;
  solid: Set<number>;
  keyIn: number[];
  keysFound: number;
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
  /** Hiding in this piece (its id). */
  hidden: number | null;
  stage: 'search' | 'caught' | 'out';
  stageTime: number;
  caught: string[];
  /** Someone got out the back door. */
  escaped: boolean;
  turnTime: number;
  events: {
    at: number;
    kind: 'key' | 'empty' | 'seen' | 'caught' | 'heard' | 'open' | 'pickup';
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

/** The view of the state a bear needs. */
const watch = (s: CreepyState): Watch => ({
  plan: s.plan,
  solid: s.solid,
  pos: s.pos,
  hidden: s.hidden,
  turnTime: s.turnTime,
});

/** The room a cell is in (its index), or -1. */
export function roomAt(p: Plan, c: Pt): number {
  return p.rooms.findIndex((r) => c.x >= r.x0 && c.x <= r.x1 && c.y >= r.y0 && c.y <= r.y1);
}

/** The keys: each in a different room, the start room last of all. */
function hideKeys(p: Plan, rng: RngState): number[] {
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
  const keys = spread.slice(0, CS.keys).map((f) => f.id);
  // Fewer rooms with furniture than keys: the rest anywhere.
  for (const f of searchable) if (keys.length < CS.keys && !keys.includes(f.id)) keys.push(f.id);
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

export function newCreepy(
  options: {
    tier: Tier;
    caughtSec?: number;
    /** The resources lying about come from these (the place's); none: no resources. */
    pool?: readonly string[];
    /** Testing: the rooms, instead of the tier's. */
    rooms?: number;
  },
  order: readonly string[],
  seed: number,
): CreepyState {
  const rng = seedRng(seed);
  const t = CS.tiers[options.tier];
  const rooms = options.rooms ?? t.rooms;
  const hiding = Array.from(
    { length: rooms },
    () => (nextFloat(rng) < 0.5 ? 'locker' : 'barrel') as 'locker' | 'barrel',
  );
  const plan = makePlan(rng, rooms, CS.furniture, hiding, {
    grid: gridForRooms(rooms, CS.roomRows, CS.room),
    backDoor: true,
  });
  const solid = solidSet(plan);
  const keyIn = hideKeys(plan, rng);
  const bears = makePatrol(plan, solid, rng, {
    count: t.bears,
    wanderers: t.wanderers,
    stops: CS.bearStops,
    turnEverySec: BEAR.turnEverySec,
  });
  const pool = options.pool ?? [];
  const loose = pool.length ? scatter(plan, solid, rng, t.loose, pool) : [];
  return {
    tier: options.tier,
    caughtSec: options.caughtSec ?? CS.caughtSec,
    turns: newTurns(order),
    plan,
    solid,
    keyIn,
    keysFound: 0,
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
    hidden: null,
    stage: 'search',
    stageTime: 0,
    caught: [],
    escaped: false,
    turnTime: 0,
    events: [],
    time: 0,
    over: order.length === 0,
    rng,
  };
}

const active = (s: CreepyState) => !s.over && playing(s.turns) && s.stage === 'search';

/** The back door's open: all the keys are found. */
export const exitOpen = (s: CreepyState): boolean => s.keysFound >= CS.keys;

/** The cell just inside the back door (where the hiker walks to get out). */
export const exitCell = (s: CreepyState): Pt | null =>
  s.plan.backDoor ? { x: s.plan.backDoor.x, y: s.plan.backDoor.y + 1 } : null;

/**
 * Which way the arrow beside the hiker points once the door's open: along
 * the way there (a few cells ahead on the path), not through walls. Null
 * while it's locked, or while hiding.
 */
export function exitHeading(s: CreepyState): number | null {
  const goal = exitCell(s);
  if (!goal || !exitOpen(s) || s.hidden !== null || s.over) return null;
  const path = pathTo(s.plan, s.solid, cellOf(s.pos), goal) ?? [];
  const ahead = path[Math.min(2, path.length - 1)] ?? goal;
  const to = path.length ? { x: ahead.x + 0.5, y: ahead.y + 0.5 } : { x: goal.x + 0.5, y: 0 };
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
        ...(x || y ? { path: [] } : {}),
      };

/** Click or tap a cell: walk (or run) there; next to a piece, search it or hide in it. */
export function walkTo(s: CreepyState, cell: Pt, run = false): CreepyState {
  if (!active(s) || s.searching) return s;
  if (s.hidden !== null) return unhide(s);
  const piece = s.plan.furniture.find((f) => cell.y === f.y && cell.x >= f.x && cell.x < f.x + f.w);
  if (piece && distTo(piece, s.pos) <= ST.reachCells)
    return hidingKinds(piece) ? hide(s, piece.id) : search(s, piece.id);
  // The open back door: walk to just inside it.
  const door = s.plan.backDoor;
  const exit = exitCell(s);
  const toDoor = !!door && !!exit && exitOpen(s) && cell.x === door.x && cell.y === door.y;
  const from = cellOf(s.pos);
  const targets = piece
    ? [
        { x: piece.x - 1, y: piece.y },
        { x: piece.x + piece.w, y: piece.y },
        { x: piece.x, y: piece.y - 1 },
        { x: piece.x, y: piece.y + 1 },
      ]
    : [toDoor ? exit! : cell];
  let best: Pt[] | null = null;
  for (const t of targets) {
    const p = pathTo(s.plan, s.solid, from, t);
    if (p && (!best || p.length < best.length)) best = p;
  }
  return best ? { ...s, path: best, running: run } : s;
}

/** Searches a piece of furniture in reach. */
export function search(s: CreepyState, id: number): CreepyState {
  if (!active(s) || s.searching || s.hidden !== null || s.searched.includes(id)) return s;
  const f = s.plan.furniture.find((x) => x.id === id);
  if (!f || hidingKinds(f) || distTo(f, s.pos) > ST.reachCells) return s;
  return { ...s, searching: { id, at: s.turnTime }, path: [], running: false };
}

/** Hides in a locker or barrel in reach. A chasing bear that sees it happen comes to open it. */
export function hide(s: CreepyState, id: number): CreepyState {
  if (!active(s) || s.hidden !== null) return s;
  const f = s.plan.furniture.find((x) => x.id === id);
  if (!f || !hidingKinds(f) || distTo(f, s.pos) > ST.reachCells) return s;
  const w = watch(s);
  const bears = s.bears.map((b) =>
    b.mode === 'chase' && patrolSees(w, b, BEAR)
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
export const sees = (s: CreepyState, b: Bear): boolean => patrolSees(watch(s), b, BEAR);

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

export function tick(s0: CreepyState, dt: number): CreepyState {
  if (s0.over) return s0;
  let s: CreepyState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.stage === 'caught') {
    if (s.stageTime + dt < s.caughtSec) return { ...s, stageTime: s.stageTime + dt };
    const turns = endTurn(s.turns, false);
    if (allDone(turns)) return finishAll({ ...s, turns });
    // The next hiker at the entrance; the bears back on their routes.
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
      hidden: null,
      searching: null,
      bears: s.bearStart,
      turnTime: 0,
    };
  }
  s = { ...s, turnTime: s.turnTime + dt };
  const rng: RngState = [...s.rng];
  const events = s.events.filter((e) => s.time - e.at < 2);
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
    if (key && exitOpen(s) && s.plan.backDoor)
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
  if (exit && exitOpen(s) && near({ x: exit.x + 0.5, y: exit.y + 0.5 }, s.pos, CS.exitCells))
    return finishAll({ ...s, escaped: true, events });
  // Running is loud: bears in earshot come to look.
  const moving = s.move.x !== 0 || s.move.y !== 0 || s.path.length > 0;
  let bears = s.bears;
  const w = watch(s);
  if (s.running && moving) {
    bears = bears.map((b) => {
      if (b.mode === 'chase' || Math.hypot(b.pos.x - s.pos.x, b.pos.y - s.pos.y) > BEAR.hear)
        return b;
      if (
        b.mode === 'look' &&
        b.target &&
        Math.hypot(b.target.x - s.pos.x, b.target.y - s.pos.y) < 2
      )
        return b;
      events.push({ at: s.time, kind: 'heard', x: b.pos.x, y: b.pos.y });
      return { ...goTo(w, b, s.pos), mode: 'look' as const, target: { ...s.pos } };
    });
  }
  const before = bears;
  const turnAround = CS.tiers[s.tier].turnAround;
  bears = bears.map((b) => stepPatroller(w, b, dt, rng, BEAR, turnAround));
  bears.forEach((b, k) => {
    if (b.mode === 'chase' && before[k]!.mode !== 'chase')
      events.push({ at: s.time, kind: 'seen', x: b.pos.x, y: b.pos.y });
  });
  s = { ...s, rng, bears, events };
  if (caughtBy(watch(s), bears, BEAR)) {
    // Caught: they lose what they picked up.
    const picked = { ...s.picked };
    delete picked[who];
    return {
      ...s,
      stage: 'caught',
      stageTime: 0,
      caught: [...s.caught, who],
      picked,
      events: [...events, { at: s.time, kind: 'caught', x: s.pos.x, y: s.pos.y }],
    };
  }
  return s;
}

const near = (a: Pt, b: Pt, r: number) => Math.hypot(a.x - b.x, a.y - b.y) <= r;

/** How many resources a hiker has picked up (and keeps, unless caught). */
export const pickedCount = (s: CreepyState, id: string): number => s.picked[id]?.length ?? 0;

/**
 * Caught hikers fail; once someone's out the back door, the rest pass.
 * Everyone who wasn't caught keeps what they picked up (`found`).
 */
export function result(s: CreepyState): MinigameResult {
  const r = quickResult(s.turns.order, (id) => s.escaped && !s.caught.includes(id));
  const found = Object.fromEntries(
    Object.entries(s.picked).filter(([id, ids]) => ids.length && !s.caught.includes(id)),
  );
  return Object.keys(found).length ? { ...r, found } : r;
}
