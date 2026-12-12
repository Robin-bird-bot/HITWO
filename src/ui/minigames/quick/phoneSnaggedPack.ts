/**
 * Snagged Pack on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`), and the bigger
 * board (64-touch-reworks.md, section 11):
 *
 * - The board as big as the scene allows, aiming for [40 px] cells (never
 *   smaller than on a computer), centered; the PAIRS box moves out of its
 *   way if they'd meet.
 * - A rope follows the finger, so nothing lifts: the cell under the finger
 *   gets a ring [1.5×] a cell, showing round the fingertip.
 * - A finger just off the board (within [12 px]) takes the nearest edge cell.
 *
 * Plain numbers in scene units. Computers keep today's board.
 */
import { BALANCE } from '../../../config/balance';
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'snaggedPack',
  onGame: [
    { gesture: 'drag', does: 'drag a rope' },
    { gesture: 'tap', does: 'clear a rope' },
  ],
};

const SP = BALANCE.phone.touch.pieces.snaggedPack;

/** The board: its panel's top-left and size, and the room round the grid inside it. */
export interface Board {
  left: number;
  top: number;
  size: number;
  pad: number;
}

/** Today's board (a computer's). */
export const BOARD: Board = { left: 84, top: 28, size: 152, pad: 4 };

/** The PAIRS box's left edge today: the board moves it if they'd meet. */
export const PAIRS_LEFT = 249;

/** The hikers' bar's top (hud.module.css): the board and its lines stay above it. */
const BAR_TOP = 203;

/**
 * The board on a phone: `n` cells across, aiming for [40 px] cells at
 * `unitPx` px a scene unit, as big as the room between the top bar and the
 * line(s) under it allows (two lines when every cell needs a rope), and
 * never smaller than today's. Centered across the scene.
 */
export function phoneBoard(n: number, unitPx: number, fill: boolean): Board {
  const room = BAR_TOP - (fill ? SP.underFill : SP.under) - SP.top;
  const aim = unitPx > 0 ? n * (SP.cellPx / unitPx) + 2 * BOARD.pad : BOARD.size;
  const size = Math.max(BOARD.size, Math.min(room, aim));
  return { left: 160 - size / 2, top: SP.top, size, pad: BOARD.pad };
}

/** The PAIRS box (and HINT under it) move to the left edge when the board would meet them. */
export const pairsMoved = (b: Board): boolean => b.left + b.size + 2 > PAIRS_LEFT;

/**
 * The cell under a point; a point just off the board, within `reach`,
 * takes the nearest edge cell. Null farther off.
 */
export function cellNear(
  b: Board,
  n: number,
  p: { x: number; y: number },
  reach = 0,
): number | null {
  const pitch = (b.size - b.pad * 2) / n;
  const x0 = b.left + b.pad;
  const y0 = b.top + b.pad;
  const span = pitch * n;
  const dx = Math.max(x0 - p.x, 0, p.x - (x0 + span));
  const dy = Math.max(y0 - p.y, 0, p.y - (y0 + span));
  if (dx > reach || dy > reach) return null;
  // The tiny step in keeps a point on the far edge in the last cell.
  const x = Math.min(n - 1, Math.max(0, Math.floor((p.x - x0) / pitch)));
  const y = Math.min(n - 1, Math.max(0, Math.floor((p.y - y0) / pitch)));
  if (reach === 0 && (dx > 0 || dy > 0)) return null;
  return y * n + x;
}
