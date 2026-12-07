/**
 * Berry Patch's hedge mazes (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 13): made by hand, picked by seed and sometimes mirrored. Wide
 * paths and loops with no dead ends, the bears' hollow-log den in the
 * middle, tall grass here and there, and a creek with log bridges in some.
 *
 * - `#` a hedge, `.` the dirt path with a berry on it, `g` tall grass.
 * - `H` a honey pot, `S` where each hiker starts.
 * - `D` the den (a hollow log: bears only) and `E` its way out.
 * - `~` the creek (a wall to everyone) and `=` a log bridge over it.
 *
 * 25 × 13 tiles: at 12 units a tile they fit the GPS's 320 × 240 scene
 * under the HUD.
 */
import { BALANCE } from '../../config/balance';
import { int, roll } from '../../engine/rng';
import type { RngState } from '../../engine/types';

const BP = BALANCE.minigames.berryPatch;

export type Ground = 'hedge' | 'path' | 'grass' | 'creek' | 'bridge' | 'den';

export interface Maze {
  /** Which hand-made maze (`MAZES`). */
  id: string;
  mirrored: boolean;
  cols: number;
  rows: number;
  /** Each tile's ground, by key (`y * cols + x`). */
  ground: readonly Ground[];
  /** The tiles with a berry at the start. */
  berries: readonly number[];
  /** The four honey pots. */
  honey: readonly number[];
  /** The den's tiles, the one next to the way out first. */
  den: readonly number[];
  /** The den's way out (a path tile). */
  door: number;
  start: number;
}

export const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

/** The hand-made mazes, in the order `BP.mazes` takes them. */
export const MAZES: readonly { id: string; name: string; rows: readonly string[] }[] = [
  {
    id: 'hedgerows',
    name: 'Hedgerows',
    rows: [
      '#########################',
      '#H.....#.........#.....H#',
      '#.###..#.##.#.##.#..###.#',
      '#.#gg.....#...#.....gg#.#',
      '#.#.##.##.#.#.#.##.##.#.#',
      '#...........#...........#',
      '#.###.#.##EDDD#.#.#.###.#',
      '#...#...#.......#...#...#',
      '###.#.#.#.#####.#.#.#.###',
      '#.....#...gg.gg...#.....#',
      '#.###.###.#.#.#.###.###.#',
      '#H........#.S.#........H#',
      '#########################',
    ],
  },
  {
    id: 'creekWest',
    name: 'Creek West',
    rows: [
      '#####~###################',
      '#H...~.....#.....#.....H#',
      '#.##.~.###.#.###.#.###..#',
      '#.##.=...........#...gg.#',
      '#....~.#.###.###.#.#.##.#',
      '#.##.~.#.....#.....#....#',
      '#g##.~.#.#EDDD.#.###.##.#',
      '#g##.~...#.......#......#',
      '#....~.#.#.##.##.#.#.##.#',
      '#.##.=.#.........#.#.gg.#',
      '#.##.~.###.#.#.#.....##.#',
      '#H...~.....#.S.#.......H#',
      '#####~###################',
    ],
  },
  {
    id: 'meadow',
    name: 'Meadow',
    rows: [
      '#########################',
      '#H..........#..........H#',
      '#.##.###.##.#.##.###.##.#',
      '#.##.###.##...##.###.##.#',
      '#...........#...........#',
      '#.##.#gg.#.....#.gg#.##.#',
      '#.##.#...#EDDD.#...#.##.#',
      '#....###.#.....#.###....#',
      '#.##.....##.##.....##.#.#',
      '#.##.###.......###.##.#.#',
      '#....###.##.##.###......#',
      '#H...........S.........H#',
      '#########################',
    ],
  },
  {
    id: 'creekNorth',
    name: 'Creek North',
    rows: [
      '#########################',
      '#H..#....#.....#....#..H#',
      '#......#....#....#......#',
      '~~~~=~~~~~~~~~~~~~~~=~~~~',
      '#...........#...........#',
      '#.##.#gg.#.....#.#.##.#.#',
      '#.##.#...#EDDD.#.#....#.#',
      '#....#.#.#.....#...##...#',
      '#.##...#...#.#...#.##.#.#',
      '#.##.#.#.#.#.#.#.#....#.#',
      '#....#...#.....#...gg...#',
      '#H...#####..S..#####...H#',
      '#########################',
    ],
  },
  {
    id: 'creekBend',
    name: 'Creek Bend',
    rows: [
      '###################~#####',
      '#H.....#.......#...~...H#',
      '#.###..#.#####.#.#.=.#..#',
      '#.#gg....#...#.....~.#..#',
      '#.#.##.#.#.#.#.###.~....#',
      '#......#...#.....#.~~=~~~',
      '#.##.#.#.#EDDD.#.#......#',
      '#.##.#...#.....#...##.#.#',
      '#....#.###.#.#.###.##.#.#',
      '#.##.......#.#........#.#',
      '#.##.##.#.......#.gg..#.#',
      '#H......#..S..#........H#',
      '#########################',
    ],
  },
  {
    id: 'rings',
    name: 'Rings',
    rows: [
      '#########################',
      '#H.....................H#',
      '#.#######.#####.#######.#',
      '#.#..gg...............#.#',
      '#.#.#####.#####.#####.#.#',
      '#.#.#..........gg...#.#.#',
      '#.....####EDDD#####.....#',
      '#.#.#...............#.#.#',
      '#.#.#####.#####.#####.#.#',
      '#.#..............gg...#.#',
      '#.#######.#####.#######.#',
      '#H..........S..........H#',
      '#########################',
    ],
  },
];

const GROUND: Readonly<Record<string, Ground>> = {
  '#': 'hedge',
  '.': 'path',
  H: 'path',
  S: 'path',
  E: 'path',
  g: 'grass',
  '~': 'creek',
  '=': 'bridge',
  D: 'den',
};

/** A maze from its rows (mirrored left to right when `mirrored`). */
export function parseMaze(id: string, rows: readonly string[], mirrored = false): Maze {
  const lines = mirrored ? rows.map((r) => [...r].reverse().join('')) : rows;
  const cols = lines[0]!.length;
  const ground: Ground[] = [];
  const berries: number[] = [];
  const honey: number[] = [];
  const den: number[] = [];
  let door = -1;
  let start = -1;
  lines.forEach((line, y) => {
    [...line].forEach((ch, x) => {
      const k = y * cols + x;
      ground.push(GROUND[ch] ?? 'hedge');
      if (ch === '.') berries.push(k);
      if (ch === 'H') honey.push(k);
      if (ch === 'D') den.push(k);
      if (ch === 'E') door = k;
      if (ch === 'S') start = k;
    });
  });
  // The den tile next to the way out first: bears leave from it.
  den.sort((a, b) => taxi(cols, a, door) - taxi(cols, b, door));
  return { id, mirrored, cols, rows: lines.length, ground, berries, honey, den, door, start };
}

const taxi = (cols: number, a: number, b: number) =>
  Math.abs((a % cols) - (b % cols)) + Math.abs(Math.floor(a / cols) - Math.floor(b / cols));

/** This run's maze: one of the first [6], mirrored half the time. */
export function pickMaze(rng: RngState, which?: string): Maze {
  const pool = MAZES.slice(0, Math.max(1, Math.min(MAZES.length, BP.mazes)));
  const picked = MAZES.find((m) => m.id === which);
  const k = int(rng, 0, pool.length - 1);
  const m = picked ?? pool[k]!;
  return parseMaze(m.id, m.rows, roll(rng, BP.mirrorChance));
}

export const keyOf = (m: Maze, x: number, y: number): number => y * m.cols + x;
export const xOf = (m: Maze, k: number): number => k % m.cols;
export const yOf = (m: Maze, k: number): number => Math.floor(k / m.cols);

export const groundAt = (m: Maze, x: number, y: number): Ground =>
  x >= 0 && y >= 0 && x < m.cols && y < m.rows ? m.ground[y * m.cols + x]! : 'hedge';

/** Where hikers (and bears out of the den) can walk: the path, tall grass and the bridges. */
export function isPath(m: Maze, x: number, y: number): boolean {
  const g = groundAt(m, x, y);
  return g === 'path' || g === 'grass' || g === 'bridge';
}

/** The next tile from `k` going `d`, or -1 when it isn't walkable (the den counts only when `den`). */
export function step(m: Maze, k: number, d: number, den = false): number {
  const x = xOf(m, k) + DIRS[d]![0];
  const y = yOf(m, k) + DIRS[d]![1];
  if (isPath(m, x, y) || (den && groundAt(m, x, y) === 'den')) return keyOf(m, x, y);
  return -1;
}

/** Steps from `from` to every walkable tile (-1 where it can't be reached), by the shortest way. */
export function distances(m: Maze, from: number, den = false): Int16Array {
  const out = new Int16Array(m.cols * m.rows).fill(-1);
  if (from < 0) return out;
  out[from] = 0;
  const queue = [from];
  for (let i = 0; i < queue.length; i++) {
    const k = queue[i]!;
    for (let d = 0; d < 4; d++) {
      const n = step(m, k, d, den);
      if (n < 0 || out[n]! >= 0) continue;
      out[n] = out[k]! + 1;
      queue.push(n);
    }
  }
  return out;
}

/** The walkable tile nearest a spot (in tiles, as the crow flies), the first found on a tie. */
export function nearestPath(m: Maze, x: number, y: number): number {
  let best = -1;
  let bestD = Infinity;
  for (let k = 0; k < m.ground.length; k++) {
    if (!isPath(m, xOf(m, k), yOf(m, k))) continue;
    const d = Math.hypot(xOf(m, k) - x, yOf(m, k) - y);
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  }
  return best;
}

/** The patch's quarters, by the middle column and row: 0 top left, 1 top right, 2 bottom left, 3 bottom right. */
export function quarterOf(m: Maze, k: number): number {
  const midX = (m.cols - 1) / 2;
  const midY = (m.rows - 1) / 2;
  return (yOf(m, k) > midY ? 2 : 0) + (xOf(m, k) > midX ? 1 : 0);
}

/** A quarter's corner tile (the walkable one nearest the patch's corner). */
export function cornerOf(m: Maze, quarter: number): number {
  const x = quarter % 2 ? m.cols - 2 : 1;
  const y = quarter >= 2 ? m.rows - 2 : 1;
  return nearestPath(m, x, y);
}
