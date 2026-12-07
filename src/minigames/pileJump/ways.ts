/**
 * Pile Jump's way down (53-dec-7-fixes-games-and-dodge-weather.md, section
 * 14), worked out on a grid: a row every few units of depth and a column
 * every unit across, where the hiker can be. Each row down, a hiker can
 * move one column either way: steering at `way.share` of their top speed
 * at the course's fall speed. Everything in the way is a block: a branch,
 * or a bird's whole path (so the way is there at every phase of its
 * pattern). Pure: no randomness.
 */
import { BALANCE } from '../../config/balance';

const PJ = BALANCE.minigames.pileJump;

/** Something in the way: what it covers across and down. */
export interface Block {
  from: number;
  to: number;
  top: number;
  bottom: number;
}

/** The grid: the first row's depth, the depth between rows, the rows, and the columns. */
export interface WayGrid {
  y0: number;
  dy: number;
  rows: number;
  /** The first column's x (the hiker's middle), one unit apart. */
  lo: number;
  cols: number;
}

/** The grid for a course: from the ledge's foot to the landing. */
export function wayGrid(course: { depth: number; fall: number }): WayGrid {
  const H = PJ.hiker;
  const lo = PJ.shaft.left + H.halfW;
  const cols = PJ.shaft.right - H.halfW - lo + 1;
  const dy = course.fall / (PJ.way.share * PJ.steer.max);
  const y0 = PJ.ledge.h;
  return { y0, dy, rows: Math.ceil((course.depth - y0) / dy) + 1, lo, cols };
}

/** The row a depth is in (clamped to the grid). */
export function rowAt(g: WayGrid, y: number): number {
  return Math.max(0, Math.min(g.rows - 1, Math.round((y - g.y0) / g.dy)));
}

/** The columns blocked in row `i` (1: blocked), with the blocks grown by `grow` across. */
export function blockedRow(g: WayGrid, i: number, blocks: readonly Block[], grow = 0): Uint8Array {
  const H = PJ.hiker;
  const out = new Uint8Array(g.cols);
  const feet = g.y0 + i * g.dy;
  for (const b of blocks) {
    if (b.bottom < feet - H.h || b.top > feet) continue;
    // The hiker's box touches it from x + halfW ≥ from to x − halfW ≤ to.
    const c0 = Math.max(0, Math.ceil(b.from - grow - H.halfW - g.lo));
    const c1 = Math.min(g.cols - 1, Math.floor(b.to + grow + H.halfW - g.lo));
    for (let c = c0; c <= c1; c++) out[c] = 1;
  }
  return out;
}

/** The next row down from `prev`: each open column next to (or under) one reached. */
export function stepRow(prev: Uint8Array, blocked: Uint8Array): Uint8Array {
  const n = prev.length;
  const out = new Uint8Array(n);
  for (let c = 0; c < n; c++) {
    if (blocked[c]) continue;
    if (prev[c] || (c > 0 && prev[c - 1]) || (c < n - 1 && prev[c + 1])) out[c] = 1;
  }
  return out;
}

/** Where a hiker can be at the top: over the ledge, or just past it. */
export function startRow(g: WayGrid, blocks: readonly Block[], grow = 0): Uint8Array {
  const out = new Uint8Array(g.cols);
  const blocked = blockedRow(g, 0, blocks, grow);
  for (let c = 0; c < g.cols; c++) if (g.lo + c <= PJ.ledge.right && !blocked[c]) out[c] = 1;
  return out;
}

/**
 * From the bottom up, each row's columns from which a hiker can still get
 * down past everything to land in the target (with `grow` round
 * everything, and `grow` in from the target's edges, but at least its
 * middle).
 */
export function finishRows(
  g: WayGrid,
  target: { x: number; w: number },
  blocks: readonly Block[],
  grow = 0,
): Uint8Array[] {
  const rows: Uint8Array[] = new Array<Uint8Array>(g.rows);
  const last = new Uint8Array(g.cols);
  const half = Math.max(0.5, target.w / 2 - grow);
  for (let c = 0; c < g.cols; c++) if (Math.abs(g.lo + c - target.x) <= half) last[c] = 1;
  const lastBlocked = blockedRow(g, g.rows - 1, blocks, grow);
  for (let c = 0; c < g.cols; c++) if (lastBlocked[c]) last[c] = 0;
  rows[g.rows - 1] = last;
  for (let i = g.rows - 2; i >= 0; i--)
    rows[i] = stepRow(rows[i + 1]!, blockedRow(g, i, blocks, grow));
  return rows;
}

/** Whether two rows share a column. */
export function meet(a: Uint8Array, b: Uint8Array): boolean {
  for (let c = 0; c < a.length; c++) if (a[c] && b[c]) return true;
  return false;
}

/** Whether there's a way down past these blocks, from the ledge to the target. */
export function wayDown(
  course: { depth: number; fall: number; targetX: number; target: number },
  blocks: readonly Block[],
): boolean {
  const g = wayGrid(course);
  const fin = finishRows(g, { x: course.targetX, w: course.target }, blocks);
  return meet(startRow(g, blocks), fin[0]!);
}
