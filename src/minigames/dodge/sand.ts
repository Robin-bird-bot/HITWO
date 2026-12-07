/**
 * Dodge's sand floor (52-gallery-dodge-biome-games-and-muffin.md, section 2):
 * in the Painted Hills and the High Desert, a few cells of a 6 × 6 grid over
 * the box are sand, and the sprite moves slower on them.
 *
 * - **The grid** is kept as fractions of the box: a cell is a column and a
 *   row, and where it is comes from the box as it is now, so the patches
 *   stretch with the box (the Sword Bear's shrink, the Woods Monster's).
 * - **The sand** is placed at the start, seeded: the tier's count, never a
 *   cell the sprite starts in (the box's middle, where four cells meet, so
 *   all four stay clear), and never three in a row across or down.
 * - **On sand** the sprite's middle decides.
 * - **The demo bot** goes around sand when it can: the cheapest way through
 *   the grid (a sand cell costs several clear ones), cutting corners where
 *   the straight line misses the sand.
 *
 * A cell is a number: row × grid + column. Scene units.
 */
import { BALANCE } from '../../config/balance';
import { shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { edges, type Box } from './geometry';
import type { Point } from './shapes';
import type { Tier } from './types';

const S = BALANCE.minigames.dodge.sand;

/** Cells across (and down). */
export const SAND_GRID: number = S.grid;

const colOf = (cell: number) => cell % SAND_GRID;
const rowOf = (cell: number) => Math.floor(cell / SAND_GRID);
const cellAt = (col: number, row: number) => row * SAND_GRID + col;
const inGrid = (n: number) => n >= 0 && n < SAND_GRID;

/** The columns (or rows) a fraction of the box touches: one, or two on a line between them. */
function linesAt(f: number): number[] {
  const g = f * SAND_GRID;
  const near = Math.round(g);
  const out = Math.abs(g - near) < 1e-9 ? [near - 1, near] : [Math.floor(g)];
  return out.filter(inGrid);
}

/** Every cell a point (as fractions of the box) touches: up to four where cells meet. */
export function cellsTouching(f: Point): number[] {
  return linesAt(f.y).flatMap((row) => linesAt(f.x).map((col) => cellAt(col, row)));
}

/** Whether adding `cell` would make three sand cells in a row, across or down. */
export function makesThree(sand: ReadonlySet<number>, cell: number): boolean {
  const col = colOf(cell);
  const row = rowOf(cell);
  const has = (c: number, r: number) =>
    inGrid(c) && inGrid(r) && (sand.has(cellAt(c, r)) || (c === col && r === row));
  for (let k = -2; k <= 0; k++) {
    if ([0, 1, 2].every((i) => has(col + k + i, row))) return true;
    if ([0, 1, 2].every((i) => has(col, row + k + i))) return true;
  }
  return false;
}

/**
 * The sand at the start: the tier's count, seeded, never a cell the sprite
 * starts in (`start`, as fractions of the box) and never three in a row.
 */
export function placeSand(rng: RngState, tier: Tier, start: Point = { x: 0.5, y: 0.5 }): number[] {
  const want = S.cells[tier];
  const startCells = new Set(cellsTouching(start));
  const sand = new Set<number>();
  const all = Array.from({ length: SAND_GRID * SAND_GRID }, (_, i) => i);
  for (const cell of shuffle(rng, all)) {
    if (sand.size >= want) break;
    if (startCells.has(cell) || makesThree(sand, cell)) continue;
    sand.add(cell);
  }
  return [...sand].sort((a, b) => a - b);
}

/** A cell's rectangle in the box as it is now (top left, width and height). */
export function sandCellRect(
  box: Box,
  cell: number,
): { x: number; y: number; w: number; h: number } {
  const e = edges(box);
  const w = box.w / SAND_GRID;
  const h = box.h / SAND_GRID;
  return { x: e.left + colOf(cell) * w, y: e.top + rowOf(cell) * h, w, h };
}

/** The cell a point is in, in the box as it is now (a point outside goes to the nearest). */
export function cellOf(box: Box, p: Point): number {
  const e = edges(box);
  const line = (at: number, lo: number, size: number) =>
    size > 0 ? Math.min(SAND_GRID - 1, Math.max(0, Math.floor(((at - lo) / size) * SAND_GRID))) : 0;
  return cellAt(line(p.x, e.left, box.w), line(p.y, e.top, box.h));
}

/** Whether a point is on sand. */
export const onSandAt = (box: Box, sand: readonly number[], p: Point): boolean =>
  sand.length > 0 && sand.includes(cellOf(box, p));

/** A cell's middle, in the box as it is now. */
function middle(box: Box, cell: number): Point {
  const r = sandCellRect(box, cell);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

/**
 * The cheapest way from cell `a` to cell `b` through the grid: steps to the
 * 8 cells around, sand costing ×`botPath` as much (more than it slows, so
 * the demo goes around), and no corner cut past sand. The cells in order,
 * `a` and `b` included.
 */
function cheapestPath(box: Box, sand: ReadonlySet<number>, a: number, b: number): number[] {
  const n = SAND_GRID * SAND_GRID;
  const cost = Array.from({ length: n }, () => Infinity);
  const prev = Array.from({ length: n }, () => -1);
  const done = new Set<number>();
  const cw = box.w / SAND_GRID;
  const ch = box.h / SAND_GRID;
  cost[a] = 0;
  while (done.size < n) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done.has(i) && (u < 0 || cost[i]! < cost[u]!)) u = i;
    if (u < 0 || u === b || !Number.isFinite(cost[u]!)) break;
    done.add(u);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = colOf(u) + dc;
        const r = rowOf(u) + dr;
        if ((!dc && !dr) || !inGrid(c) || !inGrid(r)) continue;
        // A diagonal step only where neither cell beside it is sand.
        if (dc && dr && (sand.has(cellAt(c, rowOf(u))) || sand.has(cellAt(colOf(u), r)))) continue;
        const v = cellAt(c, r);
        const step = Math.hypot(dc * cw, dr * ch) * (sand.has(v) ? S.botPath : 1);
        if (cost[u]! + step < cost[v]!) {
          cost[v] = cost[u]! + step;
          prev[v] = u;
        }
      }
    }
  }
  const path = [b];
  while (path[0] !== a && prev[path[0]!]! >= 0) path.unshift(prev[path[0]!]!);
  return path[0] === a ? path : [a, b];
}

/**
 * Where the demo bot heads next on its way from `from` to `to`: straight
 * there if the line misses the sand (the cells it starts and ends in don't
 * count), or else the farthest cell along the cheapest way that it can see
 * in a straight line.
 */
export function sandWaypoint(box: Box, sand: readonly number[], from: Point, to: Point): Point {
  if (!sand.length) return to;
  const set = new Set(sand);
  const a = cellOf(box, from);
  const b = cellOf(box, to);
  const clear = (p: Point, q: Point) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.y - p.y)));
    for (let i = 0; i <= steps; i++) {
      const c = cellOf(box, {
        x: p.x + ((q.x - p.x) * i) / steps,
        y: p.y + ((q.y - p.y) * i) / steps,
      });
      if (c !== a && c !== b && set.has(c)) return false;
    }
    return true;
  };
  if (a === b || clear(from, to)) return to;
  const path = cheapestPath(box, set, a, b);
  for (let i = path.length - 1; i >= 1; i--) {
    const m = middle(box, path[i]!);
    if (clear(from, m)) return m;
  }
  return middle(box, path[1] ?? b);
}
