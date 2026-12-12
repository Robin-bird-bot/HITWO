/**
 * Walking in the station (47, section 6.6): a position in cell units that
 * slides along walls and furniture, toward a held direction or along a
 * path of cells (click to walk).
 */
import type { Plan } from './plan';
import { idx } from './plan';

const R = 0.3;

/** Whether a body at (x, y) would overlap a solid cell. */
export function blocked(p: Plan, solid: Set<number>, x: number, y: number): boolean {
  for (const [ox, oy] of [
    [-R, -R],
    [R, -R],
    [-R, R],
    [R, R],
  ] as const) {
    const cx = Math.floor(x + ox);
    const cy = Math.floor(y + oy);
    if (cx < 0 || cy < 0 || cx >= p.cols || cy >= p.rows) return true;
    if (solid.has(idx(p, cx, cy))) return true;
  }
  return false;
}

/** Moves by (dx, dy), each axis on its own so it slides along walls. */
export function slide(
  p: Plan,
  solid: Set<number>,
  pos: { x: number; y: number },
  dx: number,
  dy: number,
) {
  let { x, y } = pos;
  if (!blocked(p, solid, x + dx, y)) x += dx;
  if (!blocked(p, solid, x, y + dy)) y += dy;
  return { x, y };
}

/** One step along a path of cells: toward the next cell's middle; the path shortens as cells are reached. */
export function follow(
  p: Plan,
  solid: Set<number>,
  pos: { x: number; y: number },
  path: { x: number; y: number }[],
  dist: number,
): { pos: { x: number; y: number }; path: { x: number; y: number }[]; heading: number | null } {
  let rest = path;
  let here = pos;
  let heading: number | null = null;
  let left = dist;
  while (rest.length && left > 0) {
    const t = { x: rest[0]!.x + 0.5, y: rest[0]!.y + 0.5 };
    const d = Math.hypot(t.x - here.x, t.y - here.y);
    heading = Math.atan2(t.y - here.y, t.x - here.x);
    if (d <= left) {
      here = slide(p, solid, here, t.x - here.x, t.y - here.y);
      left -= d;
      rest = rest.slice(1);
    } else {
      here = slide(p, solid, here, ((t.x - here.x) / d) * left, ((t.y - here.y) / d) * left);
      left = 0;
    }
  }
  return { pos: here, path: rest, heading };
}

/** A box of cells, inclusive (a whole plan, or one area of it). */
export interface CellBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * The free cell nearest a cell, by their middles, within `box` (the whole
 * plan by default), or null if there's none: where a tap on a wall walks
 * to (64-touch-reworks.md, section 5). A free cell is itself.
 */
export function nearestFree(
  p: Plan,
  solid: Set<number>,
  cell: { x: number; y: number },
  box: CellBox = { x0: 0, y0: 0, x1: p.cols - 1, y1: p.rows - 1 },
): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let gap = Infinity;
  for (let y = Math.max(0, box.y0); y <= Math.min(p.rows - 1, box.y1); y++)
    for (let x = Math.max(0, box.x0); x <= Math.min(p.cols - 1, box.x1); x++) {
      if (solid.has(idx(p, x, y))) continue;
      const d = Math.hypot(x - cell.x, y - cell.y);
      if (d < gap) {
        best = { x, y };
        gap = d;
      }
    }
  return best;
}
