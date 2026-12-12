/**
 * Patrols in the station (47-opportunities-and-new-challenges.md, section
 * 8.4; 48-hikers-games-and-gallery.md, section 6.5; 64-touch-reworks.md,
 * section 2): Abandoned Ranger Station's bears and Bountiful Ranger
 * Station's rangers. Each wanders the rooms of its own area (never the start
 * room) and sees in a cone in front of it.
 *
 * - **Wandering** (64, 2.1): each time it reaches its stop it picks its next
 *   room by weights (`nextRoom`): farther rooms likelier, not one of its last
 *   rooms, not another patrol's, away from the start in the first seconds of
 *   a turn and from a hiding hiker. It stops at a free cell away from the
 *   doors. Where it can, it walks round the start's rooms early in a turn and
 *   round a hiding spot, and stops out of reach of one (Claude's calls, so
 *   2.6's checks hold in every seed).
 * - One that sees the hiker **chases** them. Losing sight a moment, it goes
 *   where it last saw them and looks around, then picks a new room, moving on
 *   from that one (64, 2.2).
 * - A hiding hiker is always safe (55-medium-fixes-caps-and-the-shop.md,
 *   section 2.3): one it watched hide, it walks to the hiding spot, sniffs
 *   about a moment, then gives up and moves on the same way. Getting out
 *   right beside it is still dangerous: it can see the hiker again. One that
 *   has spent a while near the hiding spot heads for the farthest room
 *   (64, 2.3).
 * - **No standing guard** (64, 2.2): from the tiers that say so, it turns
 *   around now and then, but only away from doorways; one that has stayed
 *   round one spot too long picks a new room at once.
 * - **Starting away** (64, 2.4): each starts a few rooms from the start room,
 *   no two in one room.
 *
 * Pure and seeded.
 */
import { int, nextFloat, shuffle, weightedPick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { cellOf, distTo, doorCellsOf, linksOf, pathTo, roomAt, roomSteps, type Plan } from './plan';
import { clearLine } from './sight';
import { follow } from './walk';

type Pt = { x: number; y: number };

/** How a patrol moves and sees (cells, cells a second, degrees, seconds). */
export interface PatrolNumbers {
  walk: number;
  chase: number;
  sight: number;
  coneDeg: number;
  searchSec: number;
  catchCells: number;
  turnEverySec: number;
  /** How long one sniffs at a hiding spot it watched the hiker get into (none: `searchSec`). */
  sniffSec?: number;
}

/** How patrols wander (64, section 2): `BALANCE.minigames.creepyStation.wander`. */
export interface WanderNumbers {
  recent: number;
  recentWeight: number;
  otherBear: number;
  startSec: number;
  startNear: number;
  hidingRoom: number;
  besideHiding: number;
  doorCells: number;
  lostBeside: number;
  turnDoorCells: number;
  stayCells: number;
  staySec: number;
  leaveSec: number;
  leaveCells: number;
  startRooms: number;
  deepCells: number;
}

export interface Patroller {
  pos: Pt;
  facing: number;
  mode: 'patrol' | 'chase' | 'look' | 'search' | 'sniff' | 'return';
  /** The rooms it has been in, newest last (a few; 64, section 2.1). */
  recent: number[];
  /** Where it's heading: a room, and the free cell there it stops at. */
  goal: { room: number; cell: Pt } | null;
  path: Pt[];
  /** Where it last saw (or heard) the hiker. */
  target: Pt | null;
  /** When it last saw the hiker, when its search ends, when it next turns around. */
  sawAt: number;
  until: number;
  turnAt: number;
  /** It watched the hiker hide: it's going to that hiding spot (`target`) to sniff about. */
  sawHide: boolean;
  wanders: boolean;
  /** The safety net (64, 2.2): where its stay round one spot began, and when (turn time). */
  stay: { x: number; y: number; at: number };
  /**
   * Leaving a hiding hiker alone (64, 2.3): the hiding spot (its id), and the
   * seconds it has spent near it since the hiker hid.
   */
  nearHide: { spot: number; sec: number } | null;
}

/** What a patrol needs to know about the station and the hiker. */
export interface Watch {
  plan: Plan;
  solid: Set<number>;
  pos: Pt;
  /** The hiding spot the hiker is in (its furniture id), or none. */
  hidden: number | null;
  /** Seconds into this hiker's turn. */
  turnTime: number;
}

/** How many of its rooms a patrol remembers (more than `wander.recent` needs). */
const KEEP = 6;

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

const middle = (c: Pt): Pt => ({ x: c.x + 0.5, y: c.y + 0.5 });

/** The room a patrol is in: its cell's; in a doorway, a room beside it; else where it's heading. */
export function roomOfPatroller(p: Plan, b: Pick<Patroller, 'pos' | 'goal' | 'recent'>): number {
  const c = cellOf(b.pos);
  const r = roomAt(p, c);
  if (r >= 0) return r;
  for (const [dx, dy] of DIRS) {
    const n = roomAt(p, { x: c.x + dx, y: c.y + dy });
    if (n >= 0) return n;
  }
  return b.goal?.room ?? b.recent.at(-1) ?? -1;
}

/** How far (cells) a position is from the nearest door (a doorway's cell or an exit). */
export function fromDoors(p: Plan, pos: Pt): number {
  let best = Infinity;
  for (const d of doorCellsOf(p))
    best = Math.min(best, Math.hypot(d.x + 0.5 - pos.x, d.y + 0.5 - pos.y));
  return best;
}

/**
 * Where a patrol stops in a room (64, 2.1): a free cell at least
 * `doorCells` from the doors, so never a doorway; the middle (the free cell
 * nearest it) if the room's too small. Coming in at `entry`, one at least
 * `deepCells` from there when the room has one (Claude's call: so a visit
 * goes well into the room instead of turning back by the door).
 */
export function stopIn(
  p: Plan,
  solid: Set<number>,
  room: number,
  rng: RngState,
  wn: Pick<WanderNumbers, 'doorCells' | 'deepCells'>,
  entry?: Pt,
  shun?: (c: Pt) => boolean,
): Pt {
  const r = p.rooms[room]!;
  const all: Pt[] = [];
  const open: Pt[] = [];
  for (let y = r.y0; y <= r.y1; y++)
    for (let x = r.x0; x <= r.x1; x++) {
      if (solid.has(y * p.cols + x)) continue;
      open.push({ x, y });
      if (fromDoors(p, middle({ x, y })) >= wn.doorCells) all.push({ x, y });
    }
  // Cells to keep away from (near a hiding hiker), when there are others.
  const kept = shun ? all.filter((c) => !shun(c)) : all;
  const ok = kept.length ? kept : all;
  const deep = entry
    ? ok.filter((c) => Math.hypot(c.x - entry.x, c.y - entry.y) >= wn.deepCells)
    : [];
  if (deep.length) return deep[int(rng, 0, deep.length - 1)]!;
  if (ok.length) return ok[int(rng, 0, ok.length - 1)]!;
  const m = { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 };
  const near = open.sort(
    (a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y),
  )[0];
  return near ?? { x: Math.floor(m.x), y: Math.floor(m.y) };
}

/** Why a patrol picks a new room, besides reaching its stop. */
export interface PickWhy {
  /** It lost the hiker or sniffed in this room (64, 2.2): moving on from it. */
  left?: number;
  /** It has stayed near this hiding spot a while (64, 2.3): the farthest room from it. */
  away?: Pt;
}

/**
 * Picks a patrol's next room and sets off for it (64, sections 2.1–2.3).
 * The candidates are the rooms in its own area but the start room and its
 * own. Each weighs the rooms between here and there by the doors (at least
 * 1), times the weights for its last rooms, another patrol's room, the start
 * room's neighbors early in a turn, and a hiding hiker's room and the rooms
 * beside it (not while chasing, looking or sniffing). With `away`, it heads
 * for the farthest room from there instead. No room to go to: it stays.
 */
export function nextRoom(
  w: Watch,
  b0: Patroller,
  others: readonly Patroller[],
  rng: RngState,
  wn: WanderNumbers,
  why: PickWhy = {},
): Patroller {
  const p = w.plan;
  const here = roomOfPatroller(p, b0);
  const recent =
    why.left !== undefined && why.left >= 0 && b0.recent.at(-1) !== why.left
      ? [...b0.recent, why.left].slice(-KEEP)
      : b0.recent;
  const steps = roomSteps(p, here);
  const starts = new Set(p.startRooms);
  const rooms = p.rooms
    .map((_, r) => r)
    .filter((r) => r !== here && steps[r]! > 0 && !starts.has(r));
  if (!rooms.length) return { ...b0, recent, goal: null, path: [] };
  const links = linksOf(p);
  const hid =
    w.hidden !== null && !(b0.mode === 'chase' || b0.mode === 'look' || b0.mode === 'sniff')
      ? p.furniture.find((f) => f.id === w.hidden)
      : undefined;
  const early =
    w.turnTime < wn.startSec
      ? new Set([...p.startRooms, ...p.startRooms.flatMap((r) => links[r] ?? [])])
      : null;
  // Claude's call: where it can, it walks round the start room and its
  // neighbors early in a turn, and round a hiding spot (or the spot it's
  // leaving), so the weights aren't undone on the way.
  const spot = hid ? middle(hid) : why.away;
  const nearSpot = (c: Pt) =>
    hid
      ? distTo(hid, middle(c)) <= wn.leaveCells
      : !!spot && Math.hypot(c.x + 0.5 - spot.x, c.y + 0.5 - spot.y) <= wn.leaveCells;
  const nearEarly = (c: Pt) => !!early && early.has(roomAt(p, c));
  const off = new Set(w.solid);
  if (spot)
    for (let y = Math.floor(spot.y - wn.leaveCells) - 1; y <= spot.y + wn.leaveCells + 1; y++)
      for (let x = Math.floor(spot.x - wn.leaveCells) - 1; x <= spot.x + wn.leaveCells + 1; x++)
        if (x >= 0 && y >= 0 && x < p.cols && y < p.rows && nearSpot({ x, y }))
          off.add(y * p.cols + x);
  for (const r of early ?? [])
    for (let y = p.rooms[r]!.y0; y <= p.rooms[r]!.y1; y++)
      for (let x = p.rooms[r]!.x0; x <= p.rooms[r]!.x1; x++) off.add(y * p.cols + x);
  const at = cellOf(b0.pos);
  const walk = off.has(at.y * p.cols + at.x) ? w.solid : off;
  // The way to each room (to its middle), worked out when a weight needs it.
  const ways = new Map<number, Pt[]>();
  const way = (r: number) => {
    if (!ways.has(r)) ways.set(r, pathInto(w, b0, r, walk) ?? pathInto(w, b0, r) ?? []);
    return ways.get(r)!;
  };
  let room: number;
  if (why.away) {
    // The farthest room from the hiding spot: by the doors, then as the crow
    // flies; one it can reach without passing the spot again, if there is one.
    const away = why.away;
    const from = roomSteps(p, roomAt(p, cellOf(away)));
    const far = (r: number) => {
      const m = p.rooms[r]!;
      return Math.hypot((m.x0 + m.x1 + 1) / 2 - away.x, (m.y0 + m.y1 + 1) / 2 - away.y);
    };
    const order = [...rooms].sort((a, c) => from[c]! - from[a]! || far(c) - far(a));
    room = order.find((r) => !passes(way(r), nearSpot)) ?? order[0]!;
  } else {
    // Its last rooms: the newest few it was in, besides this one.
    const last: number[] = [];
    for (let k = recent.length - 1; k >= 0 && last.length < wn.recent; k--) {
      const r = recent[k]!;
      if (r !== here && !last.includes(r)) last.push(r);
    }
    const taken = new Set(others.flatMap((o) => [roomOfPatroller(p, o), o.goal?.room ?? -1]));
    // Claude's call: the start's weight alone still lets a bear near the start
    // now and then (2.6 checks every turn of every seed), so early in a turn a
    // bear leaves out the start room's neighbors and the rooms it can only
    // reach through them, when it has anywhere else to go; the weights pick
    // among the rest. A room it can only reach past the hiding spot counts as
    // the hiker's room (× its weight), so it still crosses now and then.
    const nearStart = (r: number) => !!early && (early.has(r) || passes(way(r), nearEarly));
    const pastHid = (r: number) => !!hid && passes(way(r), nearSpot);
    const pool = rooms.filter((r) => !nearStart(r));
    const besideHid = hid ? (links[hid.room] ?? []) : [];
    const besideLeft = why.left !== undefined && why.left >= 0 ? (links[why.left] ?? []) : [];
    // Every way out goes by the start that early: a new stop in its own room
    // for now (Claude's call).
    const stayPut = !pool.length && !!early && here >= 0 && !starts.has(here);
    room = stayPut
      ? here
      : weightedPick(
          rng,
          (pool.length ? pool : rooms).map((r) => {
            let weight = Math.max(1, steps[r]! - 1);
            if (last.includes(r)) weight *= wn.recentWeight;
            if (taken.has(r)) weight *= wn.otherBear;
            if (early?.has(r)) weight *= wn.startNear;
            if (hid && (r === hid.room || pastHid(r))) weight *= wn.hidingRoom;
            if (besideHid.includes(r)) weight *= wn.besideHiding;
            if (besideLeft.includes(r)) weight *= wn.lostBeside;
            return { item: r, weight };
          }),
        );
  }
  // Claude's call: while the hiker hides, a stop isn't within reach of the
  // spot (through a wall too), if the room has anywhere else.
  const cell = stopIn(
    p,
    w.solid,
    room,
    rng,
    wn,
    way(room).find((c) => roomAt(p, c) === room),
    hid && nearSpot,
  );
  const there = goTo({ ...w, solid: walk }, { ...b0, recent }, cell);
  return {
    ...(there.path.length ? there : goTo(w, { ...b0, recent }, cell)),
    goal: { room, cell },
  };
}

/**
 * Whether a way passes cells that are `near`, not counting the cells it starts
 * on (a patrol that's already there has to get out somehow).
 */
function passes(way: readonly Pt[], near: (c: Pt) => boolean): boolean {
  let k = 0;
  while (k < way.length && near(way[k]!)) k++;
  for (; k < way.length; k++) if (near(way[k]!)) return true;
  return false;
}

/** The way a patrol would walk to a room's middle (its nearest free cell). */
function pathInto(w: Watch, b: Patroller, room: number, solid = w.solid): Pt[] | null {
  const r = w.plan.rooms[room]!;
  const m = { x: Math.floor((r.x0 + r.x1) / 2), y: Math.floor((r.y0 + r.y1) / 2) };
  let goal: Pt | null = null;
  for (let d = 0; d <= Math.max(r.x1 - r.x0, r.y1 - r.y0) && !goal; d++)
    for (let y = m.y - d; y <= m.y + d && !goal; y++)
      for (let x = m.x - d; x <= m.x + d && !goal; x++)
        if (roomAt(w.plan, { x, y }) === room && !solid.has(y * w.plan.cols + x)) goal = { x, y };
  return goal && pathTo(w.plan, solid, cellOf(b.pos), goal);
}

/**
 * `count` patrols, each starting in its own room at least `startRooms` rooms
 * (by the doors) from the start room, or as far as there is (64, 2.4).
 */
export function makePatrol(
  p: Plan,
  solid: Set<number>,
  rng: RngState,
  n: { count: number; wanderers: number; turnEverySec: number },
  wn: WanderNumbers,
): Patroller[] {
  const startRoom = p.startRooms[0] ?? roomAt(p, cellOf(p.start));
  const steps = roomSteps(p, startRoom);
  const rooms = p.rooms.map((_, r) => r).filter((r) => steps[r]! > 0);
  const most = Math.max(0, ...rooms.map((r) => steps[r]!));
  const far = rooms.filter((r) => steps[r]! >= Math.min(wn.startRooms, most));
  // The far rooms in a random order, then the rest, farthest first.
  const order = [
    ...shuffle(rng, far),
    ...rooms.filter((r) => !far.includes(r)).sort((a, b) => steps[b]! - steps[a]! || a - b),
  ];
  return Array.from({ length: n.count }, (_, k) => {
    const room = order.length ? order[k % order.length]! : -1;
    const cell = room >= 0 ? stopIn(p, solid, room, rng, wn) : cellOf(p.start);
    const pos = middle(cell);
    return {
      pos,
      facing: nextFloat(rng) * Math.PI * 2,
      mode: 'patrol',
      recent: room >= 0 ? [room] : [],
      goal: null,
      path: [],
      target: null,
      sawAt: -9,
      until: 0,
      turnAt: n.turnEverySec * (0.5 + nextFloat(rng)),
      sawHide: false,
      wanders: k < n.wanderers,
      stay: { ...pos, at: 0 },
      nearHide: null,
    } satisfies Patroller;
  });
}

/** Whether a patrol sees the hiker now: in its cone and in sight, close enough, not hidden (right beside it, always). */
export function sees(w: Watch, b: Patroller, n: PatrolNumbers): boolean {
  if (w.hidden !== null) return false;
  const d = Math.hypot(w.pos.x - b.pos.x, w.pos.y - b.pos.y);
  if (d < 1.5) return true;
  if (d > n.sight) return false;
  const a = Math.atan2(w.pos.y - b.pos.y, w.pos.x - b.pos.x);
  const off = Math.abs(((a - b.facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return off <= ((n.coneDeg / 2) * Math.PI) / 180 && clearLine(w.plan, b.pos, w.pos);
}

/** A path to a spot, or (when the spot's a piece of furniture) to the free cell beside it nearest the patrol. */
export function goTo(w: Watch, b: Patroller, to: Pt): Patroller {
  const from = cellOf(b.pos);
  const c = cellOf(to);
  const goals = w.solid.has(c.y * w.plan.cols + c.x)
    ? [
        { x: c.x - 1, y: c.y },
        { x: c.x + 1, y: c.y },
        { x: c.x, y: c.y - 1 },
        { x: c.x, y: c.y + 1 },
      ]
    : [c];
  let best: Pt[] | null = null;
  for (const g of goals) {
    const p = pathTo(w.plan, w.solid, from, g);
    if (p && (!best || p.length < best.length)) best = p;
  }
  return { ...b, path: best ?? [] };
}

/** Within `cells` of its stop. */
const nearStop = (b: Patroller, cells: number) =>
  !!b.goal && Math.hypot(b.goal.cell.x + 0.5 - b.pos.x, b.goal.cell.y + 0.5 - b.pos.y) <= cells;

/** On its way to a stop farther than `cells` from where its stay began. */
const leaving = (b: Patroller, cells: number) =>
  b.path.length > 0 &&
  !!b.goal &&
  Math.hypot(b.goal.cell.x + 0.5 - b.stay.x, b.goal.cell.y + 0.5 - b.stay.y) > cells;

/** Chasing, looking, looking around or sniffing: busy with the hiker, so not standing guard. */
const busy = (b: Patroller) =>
  b.mode === 'chase' || b.mode === 'look' || b.mode === 'search' || b.mode === 'sniff';

/**
 * One step of a patrol: seeing, chasing, looking around, sniffing, moving on,
 * turning around, and not staying put (64, 2.2–2.3). `others` are the other
 * patrols (for 2.1's weights).
 */
export function stepPatroller(
  w: Watch,
  b0: Patroller,
  dt: number,
  rng: RngState,
  n: PatrolNumbers,
  turnAround: boolean,
  wn: WanderNumbers,
  others: readonly Patroller[] = [],
): Patroller {
  let b = { ...b0 };
  // Seeing the hiker (never while they hide): a chase, even from sniffing beside them.
  if (sees(w, b, n)) {
    if (b.mode !== 'chase' || b.sawHide) b = { ...b, mode: 'chase', path: [], sawHide: false };
    b.sawAt = w.turnTime;
    b.target = { ...w.pos };
  }
  switch (b.mode) {
    case 'chase': {
      // Lost sight a moment ago: go where it last saw the hiker, then look around.
      if (!b.sawHide && w.turnTime - b.sawAt > 0.6) {
        b = { ...goTo(w, b, b.target ?? b.pos), mode: 'look' };
        break;
      }
      if (b.sawHide) {
        if (!b.path.length) b = goTo(w, b, b.target ?? w.pos);
        // Beside the spot (or it can't get there): it sniffs about.
        if (!b.path.length)
          b = {
            ...b,
            mode: 'sniff',
            sawHide: false,
            until: w.turnTime + (n.sniffSec ?? n.searchSec),
          };
      } else if (!b.path.length || Math.floor(w.turnTime * 4) !== Math.floor((w.turnTime - dt) * 4))
        b = goTo(w, b, w.pos);
      break;
    }
    case 'look':
      if (!b.path.length) b = { ...b, mode: 'search', until: w.turnTime + n.searchSec };
      break;
    case 'sniff': {
      // Nose to the spot, head going side to side; then it gives up and moves on.
      const at = b.target ?? b.pos;
      const to = Math.atan2(at.y - b.pos.y, at.x - b.pos.x);
      b.facing = (at === b.pos ? b.facing : to) + Math.sin(w.turnTime * 5) * 0.5;
      if (w.turnTime >= b.until) {
        const left = roomAt(w.plan, cellOf(at));
        b = nextRoom(w, { ...b, mode: 'return', target: null }, others, rng, wn, { left });
      }
      break;
    }
    case 'search':
      // Looking around where it lost the hiker; then it moves on from that room.
      b.facing += dt * 2.2;
      if (w.turnTime >= b.until) {
        const left = roomOfPatroller(w.plan, b);
        b = nextRoom(w, { ...b, mode: 'return' }, others, rng, wn, { left });
      }
      break;
    case 'return':
    case 'patrol': {
      // At its stop (or back from looking): on to the next room. Turning back
      // there counts as its turn around, so the next one waits (Claude's call:
      // no standing still right where it just turned).
      if (!b.path.length) {
        const turnAt = Math.max(b.turnAt, w.turnTime + n.turnEverySec * 0.5);
        b = nextRoom(w, { ...b, mode: 'patrol', turnAt }, others, rng, wn);
      }
      // Turning around now and then, never near a doorway: there it waits until
      // it's further in. Nor near its stop, where it turns back anyway (Claude's call).
      if (
        turnAround &&
        b.mode === 'patrol' &&
        w.turnTime >= b.turnAt &&
        fromDoors(w.plan, b.pos) >= wn.turnDoorCells &&
        !nearStop(b, wn.stayCells)
      ) {
        b = {
          ...b,
          facing: b.facing + Math.PI,
          turnAt: w.turnTime + n.turnEverySec * (0.5 + nextFloat(rng)),
          until: w.turnTime + 1,
        };
      }
      break;
    }
  }
  // Moving along its path (standing still while it turns around).
  const paused = b.mode === 'patrol' && w.turnTime < b.until;
  if (b.path.length && !paused && b.mode !== 'search' && b.mode !== 'sniff') {
    const speed = b.mode === 'chase' ? n.chase : n.walk;
    const f = follow(w.plan, w.solid, b.pos, b.path, speed * dt);
    b = { ...b, pos: f.pos, path: f.path, ...(f.heading !== null ? { facing: f.heading } : {}) };
  }
  // The rooms it has been in.
  const room = roomAt(w.plan, cellOf(b.pos));
  if (room >= 0 && b.recent.at(-1) !== room) b = { ...b, recent: [...b.recent, room].slice(-KEEP) };
  // The safety net: round one spot too long (not busy with the hiker), a new
  // room at once; not when it's already on its way somewhere farther (Claude's
  // call: a new room then would only turn it back).
  if (busy(b) || Math.hypot(b.pos.x - b.stay.x, b.pos.y - b.stay.y) > wn.stayCells)
    b = { ...b, stay: { ...b.pos, at: w.turnTime } };
  else if (w.turnTime - b.stay.at >= wn.staySec && !leaving(b, wn.stayCells)) {
    b = nextRoom(w, { ...b, mode: 'patrol', until: 0 }, others, rng, wn);
    b = { ...b, stay: { ...b.pos, at: w.turnTime } };
  }
  return leaveHider(w, b, dt, rng, wn, others);
}

/**
 * Leaving a hiding hiker alone (64, 2.3): a patrol (not chasing or sniffing)
 * that has spent `leaveSec` in all within `leaveCells` of the hiding spot
 * since the hiker hid heads for the farthest room in its area.
 */
function leaveHider(
  w: Watch,
  b: Patroller,
  dt: number,
  rng: RngState,
  wn: WanderNumbers,
  others: readonly Patroller[],
): Patroller {
  if (w.hidden === null) return b.nearHide ? { ...b, nearHide: null } : b;
  const spot = w.plan.furniture.find((f) => f.id === w.hidden);
  let near = b.nearHide?.spot === w.hidden ? b.nearHide : { spot: w.hidden, sec: 0 };
  const counting = !!spot && b.mode !== 'chase' && b.mode !== 'sniff';
  if (counting && distTo(spot, b.pos) <= wn.leaveCells) near = { ...near, sec: near.sec + dt };
  if (counting && near.sec >= wn.leaveSec) {
    const mode = b.mode === 'patrol' ? 'patrol' : 'return';
    const away = { x: spot.x + spot.w / 2, y: spot.y + 0.5 };
    b = nextRoom(w, { ...b, mode, until: 0 }, others, rng, wn, { away });
    near = { ...near, sec: 0 };
  }
  return { ...b, nearHide: near };
}

/** Every patrol's step, one after another (each knows where the others are and are heading). */
export function stepPatrol(
  w: Watch,
  all: readonly Patroller[],
  dt: number,
  rng: RngState,
  n: PatrolNumbers,
  turnAround: boolean,
  wn: WanderNumbers,
): Patroller[] {
  const out = [...all];
  for (let k = 0; k < out.length; k++)
    out[k] = stepPatroller(
      w,
      out[k]!,
      dt,
      rng,
      n,
      turnAround,
      wn,
      out.filter((_, i) => i !== k),
    );
  return out;
}

/** Whether a patrol has the hiker: touching them. A hiding hiker is never caught (55, section 2.3). */
export function caughtBy(w: Watch, patrol: readonly Patroller[], n: PatrolNumbers): boolean {
  if (w.hidden !== null) return false;
  return patrol.some((b) => Math.hypot(b.pos.x - w.pos.x, b.pos.y - w.pos.y) <= n.catchCells);
}
