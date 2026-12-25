/**
 * A maze on tiles, for the co-op games that have one (Build-a-Tent, Lost in
 * the Maze; 89-co-op-games.md). A cell is an odd tile, and the tiles between
 * cells are hedge until something cuts through. Pure.
 */
import { shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { STEP, type Spot } from './walk';

export interface Grid {
  w: number;
  h: number;
  /** Rows of '#' (hedge) and '.' (path). */
  rows: readonly string[];
}

export const isPath = (m: Pick<Grid, 'rows'>, x: number, y: number): boolean =>
  m.rows[y]?.[x] === '.';
export const nextTo = (m: Pick<Grid, 'rows'>, x: number, y: number): Spot[] =>
  STEP.map(([dx, dy]) => ({ x: x + dx, y: y + dy })).filter((p) => isPath(m, p.x, p.y));

/** Steps from the nearest of `from` to every tile (-1: no way there). */
export function distances(
  m: Grid,
  from: readonly Spot[],
  shut: (x: number, y: number) => boolean = () => false,
): number[][] {
  const dist = Array.from({ length: m.h }, () => Array<number>(m.w).fill(-1));
  const queue = [...from];
  for (const p of queue) dist[p.y]![p.x] = 0;
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i]!;
    for (const n of nextTo(m, p.x, p.y)) {
      if (dist[n.y]![n.x]! >= 0 || shut(n.x, n.y)) continue;
      dist[n.y]![n.x] = dist[p.y]![p.x]! + 1;
      queue.push(n);
    }
  }
  return dist;
}

/** A maze grown out from one cell: every hedge is cut once, so there's one way anywhere. True is path. */
export function growMaze(r: RngState, cols: number, rows: number, from: Spot): boolean[][] {
  const open = Array.from({ length: 2 * rows + 1 }, () => Array<boolean>(2 * cols + 1).fill(false));
  const stack: Spot[] = [from];
  open[2 * from.y + 1]![2 * from.x + 1] = true;
  while (stack.length) {
    const { x, y } = stack[stack.length - 1]!;
    const way = shuffle(r, STEP).find(([dx, dy]) => {
      const [nx, ny] = [x + dx, y + dy];
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !open[2 * ny + 1]![2 * nx + 1];
    });
    if (!way) {
      stack.pop();
      continue;
    }
    const [dx, dy] = way;
    open[2 * y + 1 + dy]![2 * x + 1 + dx] = true;
    open[2 * (y + dy) + 1]![2 * (x + dx) + 1] = true;
    stack.push({ x: x + dx, y: y + dy });
  }
  return open;
}
export const asRows = (open: readonly (readonly boolean[])[]): string[] =>
  open.map((row) => row.map((o) => (o ? '.' : '#')).join(''));
