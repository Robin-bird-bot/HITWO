/**
 * Pack It Up's held piece on a phone (64-touch-reworks.md, sections 11 and
 * 12), as plain numbers in scene units:
 *
 * - The piece is held by one of its cells (`k`, in its cells' order, which a
 *   turn keeps), and that cell is drawn under the finger, lifted [30] px
 *   above it (`lift`). It lands where it's drawn.
 * - A second finger's swipe turns it a quarter: right or down clockwise, left
 *   or up back. Since the held cell stays under the finger, it turns about
 *   that cell.
 */
import { turned, type Cell } from '../../../minigames/packItUp/logic';
import type { Way } from '../phone/gestures';

/** A second finger's swipe: right or down a quarter clockwise (1), left or up a quarter back (3). */
export function turnBy(way: Way): 1 | 3 | null {
  if (way === 'right' || way === 'down') return 1;
  if (way === 'left' || way === 'up') return 3;
  return null;
}

/** Where the held piece is drawn: its top-left, with cell `k` centered at the finger, `lift` above it. */
export function heldTopLeft(
  cells: readonly Cell[],
  rot: number,
  k: number,
  finger: { x: number; y: number },
  cell: number,
  lift: number,
): { x: number; y: number } {
  const c = turned(cells, rot)[k] ?? { col: 0, row: 0 };
  return { x: finger.x - (c.col + 0.5) * cell, y: finger.y - lift - (c.row + 0.5) * cell };
}

/** The pack's cell the held piece lands on (its turned cells' top-left), from where it's drawn. */
export function landingAt(
  cells: readonly Cell[],
  rot: number,
  k: number,
  finger: { x: number; y: number },
  cell: number,
  lift: number,
  grid: { x: number; y: number },
): Cell {
  const top = heldTopLeft(cells, rot, k, finger, cell, lift);
  return { col: Math.round((top.x - grid.x) / cell), row: Math.round((top.y - grid.y) / cell) };
}
