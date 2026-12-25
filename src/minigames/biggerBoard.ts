/**
 * Online, a line each on one board (docs/design/88-minigames-online.md,
 * section 2; Camp Cleanup and Line-Off): the board's area grows by a share,
 * keeping its shape. Its cells shrink only if it wouldn't fit its space.
 */
import { BALANCE } from '../config/balance';

export interface Board {
  cols: number;
  rows: number;
  /** A cell's size (scene units), to the nearest half below. */
  cell: number;
}

/** `space`: the most room there is for it (scene units). */
export function biggerBoard(base: Board, space: { w: number; h: number }): Board {
  const area = base.cols * base.rows * (1 + BALANCE.online.minigames.biggerBoard);
  const cols = Math.round(Math.sqrt((area * base.cols) / base.rows));
  const rows = Math.round(area / cols);
  const cell = Math.min(base.cell, Math.floor(Math.min(space.w / cols, space.h / rows) * 2) / 2);
  return { cols, rows, cell };
}
