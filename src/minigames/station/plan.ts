/**
 * The station engine's floor plan (docs/design/47-opportunities-and-new-challenges.md,
 * section 6.6), shared by Abandoned Ranger Station and Creepy Ranger
 * Station: a grid of cells with outer walls, rooms split by inner walls,
 * doors between rooms (every room reachable), an entrance at the bottom
 * left, and furniture along the room walls.
 *
 * Pure and seeded. Cells are (x, y), x across, y down; a position is in
 * cell units, (0.5, 0.5) the middle of cell (0, 0).
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';

const ST = BALANCE.minigames.station;

export type FurnitureKind = 'desk' | 'shelf' | 'crate' | 'cot' | 'locker' | 'barrel' | 'footlocker';

export interface Furniture {
  id: number;
  x: number;
  y: number;
  /** Cells across (shelves and desks take 2). */
  w: number;
  kind: FurnitureKind;
  room: number;
}

export interface Room {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Plan {
  cols: number;
  rows: number;
  /** true: a wall. Index y * cols + x. */
  walls: boolean[];
  rooms: Room[];
  furniture: Furniture[];
  /** Where a hiker starts: just inside the entrance. */
  start: { x: number; y: number };
  entrance: { x: number; y: number };
  /**
   * A locked back door in the top wall (a wall cell; furniture keeps clear of
   * it), when the game asked for one (Abandoned Ranger Station's way out,
   * 48-hikers-games-and-gallery.md, section 6.4).
   */
  backDoor?: { x: number; y: number };
  /**
   * Ways to the station's other areas (55-medium-fixes-caps-and-the-shop.md,
   * section 2.1), when the game asked for them: wall cells in the outer
   * walls, one per side asked for, in that order. Furniture keeps clear.
   */
  ways?: Way[];
}

/** A side of the outer wall. */
export type WaySide = 'left' | 'right' | 'top' | 'bottom';

/** A way to another area: its wall cell and the side it's on. */
export interface Way {
  x: number;
  y: number;
  side: WaySide;
}

/** The cell just inside a way (or any door in an outer wall on that side). */
export function insideOf(w: Way): { x: number; y: number } {
  if (w.side === 'left') return { x: w.x + 1, y: w.y };
  if (w.side === 'right') return { x: w.x - 1, y: w.y };
  if (w.side === 'top') return { x: w.x, y: w.y + 1 };
  return { x: w.x, y: w.y - 1 };
}

/**
 * A station's size: its cells across and down, and the rows of rooms. The
 * default is the one-screen station (38 × 21, two rows of rooms).
 */
export interface Grid {
  cols: number;
  rows: number;
  roomRows: number;
}

export const idx = (p: Pick<Plan, 'cols'>, x: number, y: number) => y * p.cols + x;

export const isWall = (p: Plan, x: number, y: number): boolean =>
  x < 0 || y < 0 || x >= p.cols || y >= p.rows || p.walls[idx(p, x, y)]!;

/** Cells something stands in: walls and furniture. */
export function solidSet(p: Plan): Set<number> {
  const out = new Set<number>();
  p.walls.forEach((w, k) => w && out.add(k));
  for (const f of p.furniture) for (let k = 0; k < f.w; k++) out.add(idx(p, f.x + k, f.y));
  return out;
}

/** The room grid for a number of rooms: columns, rows, and how many pairs to merge. */
function gridFor(n: number, rr: number): { rc: number; rr: number; merge: number } {
  const rc = Math.max(2, Math.ceil(n / rr));
  return { rc, rr, merge: rc * rr - n };
}

/**
 * A grid that fits `rooms` rooms of about `room` cells each (walls
 * included), in `roomRows` rows: a bigger station than one screen.
 */
export function gridForRooms(
  rooms: number,
  roomRows: number,
  room: { w: number; h: number },
): Grid {
  const rc = Math.max(2, Math.ceil(rooms / roomRows));
  return { cols: rc * room.w + 1, rows: roomRows * room.h + 1, roomRows };
}

/**
 * Makes a station with `rooms` rooms. `furniture` (from–to per room) are
 * plain pieces; `extras` are extra kinds placed one each in random rooms
 * (lockers and barrels to hide in, footlockers).
 *
 * `ways` puts a way to another area in the outer wall on each side asked
 * for (55, section 2.1). With `entrance: false` there's no entrance: the
 * hiker comes in by the first way, and starts just inside it.
 */
export function makePlan(
  rng: RngState,
  rooms: number,
  furniture: readonly [number, number],
  extras: readonly FurnitureKind[] = [],
  options: { grid?: Grid; backDoor?: boolean; ways?: readonly WaySide[]; entrance?: boolean } = {},
): Plan {
  const cols = options.grid?.cols ?? ST.cols;
  const rows = options.grid?.rows ?? ST.rows;
  const walls = Array.from({ length: cols * rows }, (_, k) => {
    const x = k % cols;
    const y = Math.floor(k / cols);
    return x === 0 || y === 0 || x === cols - 1 || y === rows - 1;
  });
  const { rc, rr, merge } = gridFor(rooms, options.grid?.roomRows ?? 2);
  const xs = Array.from({ length: rc + 1 }, (_, i) => Math.round((i * (cols - 1)) / rc));
  const ys = Array.from({ length: rr + 1 }, (_, i) => Math.round((i * (rows - 1)) / rr));
  for (const x of xs.slice(1, -1)) for (let y = 0; y < rows; y++) walls[y * cols + x] = true;
  for (const y of ys.slice(1, -1)) for (let x = 0; x < cols; x++) walls[y * cols + x] = true;
  // The rooms, cell by cell of the room grid; some neighbors side by side
  // merged into one long room. `conn` tracks what's connected (merges and doors).
  const cellRoom = (i: number, j: number) => j * rc + i;
  const conn = Array.from({ length: rc * rr }, (_, k) => k);
  const find = (k: number): number => (conn[k] === k ? k : (conn[k] = find(conn[k]!)));
  const mergedWith = new Map<number, number>();
  const pairs: [number, number, 'v' | 'h'][] = [];
  for (let j = 0; j < rr; j++)
    for (let i = 0; i < rc; i++) {
      if (i + 1 < rc) pairs.push([cellRoom(i, j), cellRoom(i + 1, j), 'v']);
      if (j + 1 < rr) pairs.push([cellRoom(i, j), cellRoom(i, j + 1), 'h']);
    }
  const doors = new Set<number>();
  const open = (a: number, kind: 'v' | 'h', whole: boolean) => {
    const ai = a % rc;
    const aj = Math.floor(a / rc);
    if (kind === 'v') {
      const x = xs[ai + 1]!;
      const y0 = ys[aj]! + 1;
      const y1 = ys[aj + 1]! - 1;
      if (whole) for (let y = y0; y <= y1; y++) walls[y * cols + x] = false;
      else {
        const y = int(rng, y0 + 1, y1 - 2);
        walls[y * cols + x] = false;
        walls[(y + 1) * cols + x] = false;
        doors.add(y * cols + x).add((y + 1) * cols + x);
      }
    } else {
      const y = ys[aj + 1]!;
      const x0 = xs[ai]! + 1;
      const x1 = xs[ai + 1]! - 1;
      if (whole) for (let x = x0; x <= x1; x++) walls[y * cols + x] = false;
      else {
        const x = int(rng, x0 + 1, x1 - 2);
        walls[y * cols + x] = false;
        walls[y * cols + x + 1] = false;
        doors.add(y * cols + x).add(y * cols + x + 1);
      }
    }
  };
  // Merges: side by side only, never twice for one room.
  for (const [a, b, kind] of shuffle(rng, pairs)) {
    if (mergedWith.size / 2 >= merge) break;
    if (kind !== 'v' || mergedWith.has(a) || mergedWith.has(b)) continue;
    open(a, kind, true);
    conn[find(a)] = find(b);
    mergedWith.set(a, b).set(b, a);
  }
  // Doors: a random spanning tree over the rooms, and one more.
  let extra = 1;
  for (const [a, b, kind] of shuffle(rng, pairs)) {
    if (mergedWith.get(a) === b) continue;
    if (find(a) !== find(b)) {
      conn[find(a)] = find(b);
      open(a, kind, false);
    } else if (extra > 0) {
      open(a, kind, false);
      extra--;
    }
  }
  // The rooms as rectangles (a merged pair as one).
  const roomList: Room[] = [];
  for (let j = 0; j < rr; j++)
    for (let i = 0; i < rc; i++) {
      const k = cellRoom(i, j);
      const with_ = mergedWith.get(k);
      if (with_ !== undefined && with_ < k) continue;
      const last = with_ !== undefined ? with_ % rc : i;
      roomList.push({ x0: xs[i]! + 1, y0: ys[j]! + 1, x1: xs[last + 1]! - 1, y1: ys[j + 1]! - 1 });
    }
  // The entrance: the bottom wall of the bottom-left room.
  const entrance = options.entrance !== false || !options.ways?.length;
  const ex = entrance ? int(rng, xs[0]! + 2, xs[1]! - 3) : 0;
  if (entrance) {
    walls[(rows - 1) * cols + ex] = false;
    doors.add((rows - 1) * cols + ex);
  }
  // Ways to other areas: the middle of a room's side along that outer wall.
  // They stay walls; furniture keeps clear of them like any door.
  const ways = (options.ways ?? []).map((side): Way => {
    const along = roomList.filter((r) =>
      side === 'left'
        ? r.x0 === 1
        : side === 'right'
          ? r.x1 === cols - 2
          : side === 'top'
            ? r.y0 === 1
            : r.y1 === rows - 2,
    );
    const r = along[int(rng, 0, along.length - 1)]!;
    const w: Way =
      side === 'left' || side === 'right'
        ? { x: side === 'left' ? 0 : cols - 1, y: int(rng, r.y0 + 1, r.y1 - 1), side }
        : { x: int(rng, r.x0 + 1, r.x1 - 1), y: side === 'top' ? 0 : rows - 1, side };
    doors.add(w.y * cols + w.x);
    return w;
  });
  const first = !entrance ? insideOf(ways[0]!) : null;
  const plan: Plan = {
    cols,
    rows,
    walls,
    rooms: roomList,
    furniture: [],
    start: first ? { x: first.x + 0.5, y: first.y + 0.5 } : { x: ex + 0.5, y: rows - 1.5 },
    entrance: first ? { x: ways[0]!.x, y: ways[0]!.y } : { x: ex, y: rows - 1 },
    ...(options.ways ? { ways } : {}),
  };
  // The back door: the top wall of the top room farthest from the entrance
  // (or where the hiker comes in), not a room with a way up.
  // It stays a wall (locked); furniture keeps clear of it like any door.
  if (options.backDoor) {
    const o = { x: plan.start.x - 0.5, y: plan.start.y + 1.5 };
    const upTop = (r: Room) => ways.some((w) => w.side === 'top' && w.x >= r.x0 && w.x <= r.x1);
    const tops = roomList.filter((r) => r.y0 === 1);
    const top = tops.some((r) => !upTop(r)) ? tops.filter((r) => !upTop(r)) : tops;
    const far = top.reduce((a, b) =>
      Math.hypot((b.x0 + b.x1) / 2 - o.x, b.y0 - o.y) >
      Math.hypot((a.x0 + a.x1) / 2 - o.x, a.y0 - o.y)
        ? b
        : a,
    );
    const bx = int(rng, far.x0 + 1, far.x1 - 1);
    plan.backDoor = { x: bx, y: 0 };
    doors.add(bx);
  }
  placeFurniture(plan, rng, furniture, extras, doors);
  return plan;
}

/** Furniture along each room's walls, never in a doorway or right in front of one, never closing off a cell. */
function placeFurniture(
  p: Plan,
  rng: RngState,
  perRoom: readonly [number, number],
  extras: readonly FurnitureKind[],
  doors: ReadonlySet<number>,
) {
  const taken = new Set<number>();
  // Within a step (diagonals too) of a doorway.
  const nearDoor = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) if (doors.has(idx(p, x + dx, y + dy))) return true;
    return false;
  };
  const spots = (r: Room) => {
    const out: { x: number; y: number }[] = [];
    for (let x = r.x0; x <= r.x1; x++)
      for (let y = r.y0; y <= r.y1; y++) {
        const edge = x === r.x0 || x === r.x1 || y === r.y0 || y === r.y1;
        const corner = (x === r.x0 || x === r.x1) && (y === r.y0 || y === r.y1);
        if (!edge || corner) continue;
        if (nearDoor(x, y)) continue;
        if (Math.abs(x + 0.5 - p.start.x) + Math.abs(y + 0.5 - p.start.y) < 3) continue;
        out.push({ x, y });
      }
    return out;
  };
  const kinds: FurnitureKind[] = ['desk', 'shelf', 'crate', 'cot', 'crate'];
  let id = 0;
  const put = (roomIndex: number, kind: FurnitureKind) => {
    const r = p.rooms[roomIndex]!;
    const wide = kind === 'desk' || kind === 'shelf' || kind === 'cot';
    for (const s of shuffle(rng, spots(r))) {
      const w = wide && s.x + 1 <= r.x1 && !nearDoor(s.x + 1, s.y) ? 2 : 1;
      const cells = Array.from({ length: w }, (_, k) => idx(p, s.x + k, s.y));
      if (cells.some((c) => taken.has(c))) continue;
      // Keep a free cell all round (no neighbors touching), so nothing closes off.
      const around = [-1, 0, 1].flatMap((dy) =>
        Array.from({ length: w + 2 }, (_, k) => idx(p, s.x - 1 + k, s.y + dy)),
      );
      if (around.some((c) => taken.has(c))) continue;
      cells.forEach((c) => taken.add(c));
      p.furniture.push({
        id: id++,
        x: s.x,
        y: s.y,
        w,
        kind: w === 1 && wide ? 'crate' : kind,
        room: roomIndex,
      });
      return true;
    }
    return false;
  };
  p.rooms.forEach((_, k) => {
    const n = int(rng, perRoom[0], perRoom[1]);
    for (let i = 0; i < n; i++) put(k, kinds[Math.floor(nextFloat(rng) * kinds.length)]!);
  });
  for (const kind of extras) put(int(rng, 0, p.rooms.length - 1), kind);
}

/** Shortest path of cells from one cell to another through free cells (none: null). */
export function pathTo(
  p: Plan,
  solid: Set<number>,
  from: { x: number; y: number },
  to: { x: number; y: number },
): { x: number; y: number }[] | null {
  const start = idx(p, from.x, from.y);
  const goal = idx(p, to.x, to.y);
  if (solid.has(goal)) return null;
  const prev = new Map<number, number>([[start, -1]]);
  let frontier = [start];
  while (frontier.length && !prev.has(goal)) {
    const next: number[] = [];
    for (const c of frontier) {
      const x = c % p.cols;
      const y = Math.floor(c / p.cols);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= p.cols || ny >= p.rows) continue;
        const n = idx(p, nx, ny);
        if (prev.has(n) || solid.has(n)) continue;
        prev.set(n, c);
        next.push(n);
      }
    }
    frontier = next;
  }
  if (!prev.has(goal)) return null;
  const out: { x: number; y: number }[] = [];
  for (let c = goal; c !== start; c = prev.get(c)!)
    out.unshift({ x: c % p.cols, y: Math.floor(c / p.cols) });
  return out;
}

/** The cell a position is in. */
export const cellOf = (pos: { x: number; y: number }) => ({
  x: Math.floor(pos.x),
  y: Math.floor(pos.y),
});

/** How far a position is from a piece of furniture (cells, to its nearest cell's middle). */
export function distTo(f: Furniture, pos: { x: number; y: number }): number {
  const cx = Math.max(f.x + 0.5, Math.min(f.x + f.w - 0.5, pos.x));
  return Math.hypot(cx - pos.x, f.y + 0.5 - pos.y);
}
