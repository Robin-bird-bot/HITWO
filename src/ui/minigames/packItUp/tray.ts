/**
 * Pack It Up's tray on a phone (64-touch-reworks.md, section 11; mock-up
 * phone-pack-turn.png): the pieces still to pack at [¾] of the pack's cell
 * (a whole number of units, so the pixel art stays crisp), packed by shape
 * in rows: each piece in its turned shape, left to right in the game's
 * order, [6] units apart, a new row when the next one doesn't fit across.
 * The title sits on top. If they can't all fit, the cell shrinks a unit at
 * a time (never under `smallest`), so they stay inside the tray at every
 * tier. Plain numbers in scene units; computers keep today's slots.
 */
import { BALANCE } from '../../../config/balance';
import type { Box } from '../phone/layout';

const T = BALANCE.phone.touch.pieces.packItUp;

/** The pack's cell: as big as fits on the left (at most 18 units). */
export const packCell = (cols: number, rows: number): number =>
  Math.min(18, Math.floor(118 / cols), Math.floor(130 / rows));

/** The tray on the right of the scene (a computer's and a phone's). */
export const PACK_TRAY: Box = { x: 172, y: 30, w: 140, h: 158 };

/** A piece in the tray: its turned shape's size in cells. */
export interface TrayShape {
  id: number;
  cols: number;
  rows: number;
}

export interface TrayLayout {
  /** A cell's size in the tray (scene units). */
  size: number;
  /** Each piece's top-left (scene units). */
  at: ReadonlyMap<number, { x: number; y: number }>;
  /** Whether everything fit at that size (false only past `smallest`). */
  fits: boolean;
}

/** The room the pieces have: under the title, inside the tray's edges. */
export function trayRoom(tray: Box, bottom = tray.y + tray.h - T.inset): Box {
  return {
    x: tray.x + T.inset,
    y: tray.y + T.titleRoom,
    w: tray.w - 2 * T.inset,
    h: bottom - (tray.y + T.titleRoom),
  };
}

/** The tray's cell: ¾ of the pack's, rounded down to a whole unit. */
export const trayCellOf = (packCell: number): number =>
  Math.max(T.smallest, Math.floor(packCell * T.cell));

/**
 * Rows at one cell size: each piece's top-left, and whether they all fit in
 * `room`. In the game's order, each piece goes on the first row with room
 * across for it (a new row when none has); with `tallFirst`, the tallest go
 * first, which packs tighter.
 */
function rowsAt(
  shapes: readonly TrayShape[],
  size: number,
  room: Box,
  gap: number,
  tallFirst: boolean,
) {
  const order = tallFirst ? [...shapes].sort((a, b) => b.rows - a.rows || a.id - b.id) : shapes;
  const rows: { y: number; h: number; x: number }[] = [];
  const at = new Map<number, { x: number; y: number }>();
  let fits = true;
  for (const s of order) {
    const w = s.cols * size;
    const h = s.rows * size;
    let row = rows.find(
      (r) => r.x + w <= room.x + room.w && (tallFirst || r.h >= h || r === rows.at(-1)),
    );
    if (!row) {
      const last = rows.at(-1);
      row = { y: last ? last.y + last.h + gap : room.y, h: 0, x: room.x };
      rows.push(row);
    }
    at.set(s.id, { x: row.x, y: row.y });
    row.x += w + gap;
    row.h = Math.max(row.h, h);
    if (row.x - gap > room.x + room.w) fits = false;
  }
  // A row taller than first thought pushes the ones under it down.
  let y = room.y;
  for (const r of rows) {
    const shift = y - r.y;
    if (shift !== 0)
      for (const [id, p] of at) if (p.y === r.y) at.set(id, { x: p.x, y: p.y + shift });
    r.y = y;
    y += r.h + gap;
  }
  if (rows.length && y - gap > room.y + room.h) fits = false;
  return { at, fits };
}

/** The tray's layout: at ¾ of the pack's cell, smaller only if it has to be. */
export function trayLayout(
  shapes: readonly TrayShape[],
  packCell: number,
  room: Box,
  gap: number = T.gap,
): TrayLayout {
  for (let size = trayCellOf(packCell); size >= T.smallest; size--) {
    for (const tallFirst of [false, true]) {
      const r = rowsAt(shapes, size, room, gap, tallFirst);
      if (r.fits) return { size, at: r.at, fits: true };
    }
  }
  // Past the smallest (a custom pack too big for the tray): as close as it gets.
  return { size: T.smallest, ...rowsAt(shapes, T.smallest, room, gap, true) };
}
