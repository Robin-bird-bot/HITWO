/**
 * Berry Patch's hedge maze: a left half carved like a maze and mirrored,
 * then "braided" (no dead ends, as in Pac-Man), with a den in the middle.
 * Cells are walls (true) or paths (false).
 */
import { int, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';

export interface Maze {
  cols: number;
  rows: number;
  wall: boolean[];
  den: readonly [number, number][];
  start: readonly [number, number];
  corners: readonly [number, number][];
}

export const DIRS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

export function makeMaze(rng: RngState, cols: number, rows: number): Maze {
  const wall = new Array<boolean>(cols * rows).fill(true);
  const at = (x: number, y: number) => y * cols + x;
  const half = Math.floor(cols / 2);
  // Carve the left half (rooms on odd cells), mirrored as we go.
  const open = (x: number, y: number) => {
    wall[at(x, y)] = false;
    wall[at(cols - 1 - x, y)] = false;
  };
  const seen = new Set<number>();
  const stack: [number, number][] = [[1, 1]];
  seen.add(at(1, 1));
  open(1, 1);
  while (stack.length) {
    const [x, y] = stack[stack.length - 1]!;
    const next = shuffle(rng, DIRS).filter(([dx, dy]) => {
      const nx = x + dx * 2;
      const ny = y + dy * 2;
      return nx >= 1 && nx <= half && ny >= 1 && ny <= rows - 2 && !seen.has(at(nx, ny));
    });
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [dx, dy] = next[0]!;
    open(x + dx, y + dy);
    open(x + dx * 2, y + dy * 2);
    seen.add(at(x + dx * 2, y + dy * 2));
    stack.push([x + dx * 2, y + dy * 2]);
  }
  // The middle column joins the halves on every odd row.
  for (let y = 1; y < rows - 1; y += 2)
    if (int(rng, 0, 2) > 0 || y === 1 || y === rows - 2) open(half, y);
  // Braid: open a wall next to every dead end until none are left.
  const pathAt = (x: number, y: number) =>
    x > 0 && y > 0 && x < cols - 1 && y < rows - 1 && !wall[at(x, y)];
  for (let pass = 0; pass < 4; pass++) {
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x <= half; x++) {
        if (wall[at(x, y)]) continue;
        const exits = DIRS.filter(([dx, dy]) => pathAt(x + dx, y + dy));
        if (exits.length > 1) continue;
        const walls = shuffle(rng, DIRS).filter(([dx, dy]) => {
          const nx = x + dx;
          const ny = y + dy;
          return (
            nx > 0 &&
            ny > 0 &&
            nx < cols - 1 &&
            ny < rows - 1 &&
            wall[at(nx, ny)] &&
            pathAt(x + dx * 2, y + dy * 2)
          );
        });
        const w = walls[0];
        if (w) open(x + w[0], y + w[1]);
      }
    }
  }
  // The den in the middle, and the way in and out of it.
  const mid = Math.floor(rows / 2);
  const den: [number, number][] = [
    [half - 1, mid],
    [half, mid],
    [half + 1, mid],
  ];
  for (const [x, y] of den) open(x, y);
  open(half, mid - 1);
  if (wall[at(half, mid - 2)]) open(half, mid - 2);
  const start: [number, number] = [half, rows - 2];
  open(half, rows - 2);
  const corners: [number, number][] = [
    [1, 1],
    [cols - 2, 1],
    [1, rows - 2],
    [cols - 2, rows - 2],
  ];
  return { cols, rows, wall, den, start, corners };
}

export const isPath = (m: Maze, x: number, y: number): boolean =>
  x >= 0 && y >= 0 && x < m.cols && y < m.rows && !m.wall[y * m.cols + x];
