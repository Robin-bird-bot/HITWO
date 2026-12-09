/**
 * The stations' pixel art (57-minigame-changes.md, section 2): which sprite
 * goes where. The sprites are on `public/assets/minigames/station/` (one
 * sheet, and where each sprite is on it), drawn by
 * `docs/mockups/dec8/tools/station_sprites.py`; this only places them.
 *
 * - **1 art pixel = 1 scene unit;** a cell is 8 × 8.
 * - **The floor layer** (baked once a plan by the screen): boards (two
 *   tiles mixed), walls (a wall with floor below shows its face; some faces
 *   carry a window in the top wall, or a map), rugs and runners, and things
 *   lying about. Decals go only on floor with no furniture, never in a
 *   doorway or on the start cell.
 * - **Two looks:** `torn` (Abandoned: the bears tore it up; torn furniture
 *   and rugs, claw marks, broken windows, crooked maps, grime, paw prints and
 *   splinters about) and `dusty` (Bountiful: nothing broken; dust, cobwebs in
 *   rooms' top-left corners, a few papers and books about).
 * - **Furniture** stays a piece each: `${kind}`, or `${kind}.torn` for a
 *   share of Abandoned's, picked by a hash of the piece's cell.
 *
 * Pure: every pick is a hash of the cell and the plan, never `Math.random`,
 * so the same station always looks the same (for every hiker).
 */
import { BALANCE } from '../../config/balance';
import type { Furniture, FurnitureKind, Plan } from './plan';

const A = BALANCE.minigames.station.art;

export type StationLook = 'torn' | 'dusty';

/** The sheet's cell: 8 × 8 art pixels. */
export const CELL_PX = 8;

/** Every furniture kind the plan makes (each has a sprite and a `.torn` one). */
export const FURNITURE_KINDS: readonly FurnitureKind[] = [
  'locker',
  'barrel',
  'crate',
  'footlocker',
  'desk',
  'shelf',
  'cot',
];

/** A sprite on the floor layer, at art pixels from its top-left. */
export interface Draw {
  name: string;
  x: number;
  y: number;
}

/** Something lying on the floor (a rug, a decal, a cobweb): its sprite and the cells it covers. */
export interface Decal {
  name: string;
  cells: { x: number; y: number }[];
}

export interface FloorArt {
  /** The floor layer's sprites, in drawing order. */
  draws: Draw[];
  /** What lies about (rugs and runners too). */
  decals: Decal[];
}

/** Things lying about, by look (a name twice is twice as likely). */
const LYING: Readonly<Record<StationLook, readonly string[]>> = {
  torn: [
    'paws',
    'paws',
    'paws',
    'splinters',
    'splinters',
    'claws',
    'floor.hole',
    'stuffing',
    'books',
    'papers',
    'chair.over',
    'lantern.over',
  ],
  dusty: ['papers', 'papers', 'books', 'chair', 'lantern'],
};

/** What each roll is for (so each pick at a cell is its own). */
const FOR = {
  board: 1,
  grime: 2,
  face: 3,
  rug: 4,
  runner: 5,
  rugAt: 6,
  decal: 7,
  which: 8,
  cobweb: 9,
  torn: 10,
} as const;

/** A steady number in [0, 1) from a few integers. */
function hash(...ns: number[]): number {
  let h = 2166136261;
  for (const n of ns) {
    h = Math.imul(h ^ (n | 0), 16777619);
    h ^= h >>> 13;
  }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const salts = new WeakMap<Plan, number>();

/** The plan's own number, from its shape and furniture: the same plan, the same picks. */
function saltOf(p: Plan): number {
  const hit = salts.get(p);
  if (hit !== undefined) return hit;
  let h = Math.floor(hash(p.cols, p.rows, Math.floor(p.start.x), Math.floor(p.start.y)) * 2 ** 31);
  for (const f of p.furniture)
    h = Math.floor(hash(h, f.x, f.y, f.w, FURNITURE_KINDS.indexOf(f.kind)) * 2 ** 31);
  salts.set(p, h);
  return h;
}

const pickOf = <T>(list: readonly T[], r: number): T => list[Math.floor(r * list.length)]!;

/** A piece's sprite: torn up for a share of Abandoned's (by a hash of its cell), never Bountiful's. */
export function pieceSprite(p: Plan, f: Furniture, look: StationLook): string {
  return look === 'torn' && hash(saltOf(p), f.x, f.y, FOR.torn) < A.torn
    ? `${f.kind}.torn`
    : f.kind;
}

const inRoom = (p: Plan, x: number, y: number) =>
  p.rooms.some((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);

/**
 * Floor cells nothing lies on: doorways (floor between rooms, and the
 * entrance), the cells just inside the back door and the ways to other
 * areas, and the start.
 */
export function keptClear(p: Plan): Set<number> {
  const out = new Set<number>();
  const at = (x: number, y: number) => y * p.cols + x;
  for (let y = 0; y < p.rows; y++)
    for (let x = 0; x < p.cols; x++) if (!p.walls[at(x, y)] && !inRoom(p, x, y)) out.add(at(x, y));
  if (p.backDoor) out.add(at(p.backDoor.x, p.backDoor.y + 1));
  for (const w of p.ways ?? []) {
    const ix = w.side === 'left' ? w.x + 1 : w.side === 'right' ? w.x - 1 : w.x;
    const iy = w.side === 'top' ? w.y + 1 : w.side === 'bottom' ? w.y - 1 : w.y;
    out.add(at(ix, iy));
  }
  out.add(at(Math.floor(p.start.x), Math.floor(p.start.y)));
  return out;
}

/** A wall face's sprite: plain, claw marks, a window (in the top wall only) or a map. */
function faceSprite(r: number, top: boolean, look: StationLook): string {
  const torn = look === 'torn';
  if (r < A.faces.claw) return torn ? 'wall.claw' : 'wall.face';
  if (r < A.faces.claw + A.faces.window)
    return top ? (torn ? 'wall.window.broken' : 'wall.window') : 'wall.face';
  if (r < A.faces.claw + A.faces.window + A.faces.map)
    return torn ? 'wall.map.crooked' : 'wall.map';
  return 'wall.face';
}

/** The floor layer of a station in a look: what to draw where, and what lies about. */
export function floorArt(p: Plan, look: StationLook): FloorArt {
  const salt = saltOf(p);
  const roll = (a: number, b: number, what: number) => hash(salt, a, b, what);
  const at = (x: number, y: number) => y * p.cols + x;
  const wall = (x: number, y: number) =>
    x < 0 || y < 0 || x >= p.cols || y >= p.rows || p.walls[at(x, y)]!;
  const draws: Draw[] = [];
  const decals: Decal[] = [];
  const furniture = new Set<number>();
  for (const f of p.furniture) for (let k = 0; k < f.w; k++) furniture.add(at(f.x + k, f.y));
  const clear = keptClear(p);
  const taken = new Set<number>();
  const free = (x: number, y: number) =>
    !wall(x, y) && !furniture.has(at(x, y)) && !clear.has(at(x, y)) && !taken.has(at(x, y));
  const put = (name: string, x: number, y: number, dy = 0) =>
    draws.push({ name, x: x * CELL_PX, y: y * CELL_PX + dy });

  // The boards and the walls, with grime or dust over some boards.
  for (let y = 0; y < p.rows; y++)
    for (let x = 0; x < p.cols; x++) {
      if (wall(x, y)) {
        put(wall(x, y + 1) ? 'wall' : faceSprite(roll(x, y, FOR.face), y === 0, look), x, y);
        continue;
      }
      put(roll(x, y, FOR.board) < 0.5 ? 'floor.a' : 'floor.b', x, y);
      const r = roll(x, y, FOR.grime);
      if (look === 'torn' && r < A.grime) put('floor.grime', x, y);
      if (look === 'dusty' && r < A.dust) put('floor.dust', x, y);
    }

  // A rug (or a runner) in most rooms, somewhere it fits.
  p.rooms.forEach((rm, k) => {
    if (roll(k, 0, FOR.rug) >= A.rugRooms) return;
    const runner = roll(k, 0, FOR.runner) < A.runners;
    const [w, h] = runner ? [2, 1] : [3, 2];
    const spanX = rm.x1 - rm.x0 + 1 - w;
    const spanY = rm.y1 - rm.y0 + 1 - h;
    if (spanX < 0 || spanY < 0) return;
    // A first spot from the hash, then the rest of the room in turn.
    const first = Math.floor(roll(k, 1, FOR.rugAt) * (spanX + 1) * (spanY + 1));
    for (let n = 0; n < (spanX + 1) * (spanY + 1); n++) {
      const i = (first + n) % ((spanX + 1) * (spanY + 1));
      const x = rm.x0 + (i % (spanX + 1));
      const y = rm.y0 + Math.floor(i / (spanX + 1));
      const cells: { x: number; y: number }[] = [];
      for (let dy = 0; dy < h; dy++)
        for (let dx = 0; dx < w; dx++) cells.push({ x: x + dx, y: y + dy });
      if (!cells.every((c) => free(c.x, c.y))) continue;
      const name = runner ? 'runner' : look === 'torn' ? 'rug.torn' : 'rug';
      put(name, x, y, runner ? 1 : 0);
      for (const c of cells) taken.add(at(c.x, c.y));
      decals.push({ name, cells });
      return;
    }
  });

  // Things lying about, on free floor.
  const share = A.decals[look];
  const list = LYING[look];
  for (let y = 0; y < p.rows; y++)
    for (let x = 0; x < p.cols; x++) {
      if (!free(x, y) || roll(x, y, FOR.decal) >= share) continue;
      const name = pickOf(list, roll(x, y, FOR.which));
      put(name, x, y);
      taken.add(at(x, y));
      decals.push({ name, cells: [{ x, y }] });
    }

  // Cobwebs in the rooms' top-left corners (dusty).
  if (look === 'dusty')
    p.rooms.forEach((rm, k) => {
      const { x0: x, y0: y } = rm;
      if (!free(x, y)) return;
      if (roll(k, 2, FOR.cobweb) >= A.cobwebs) return;
      put('cobweb', x, y);
      decals.push({ name: 'cobweb', cells: [{ x, y }] });
    });

  return { draws, decals };
}
