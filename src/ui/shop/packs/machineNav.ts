/**
 * Picking in the vending machine (55-medium-fixes-caps-and-the-shop.md,
 * section 11.3): by click, by typing a slot's code on the keypad (a row's
 * letter, then its number; ◀ clears the letter), or with the arrow keys.
 * And whether BUY can go yet.
 */
import { ROW_LETTERS, type ItemId } from '../../../content/packs';
import { CLEAR_KEY } from './machineWords';

export interface Spot {
  row: number;
  col: number;
}

export type Grid = readonly (readonly ItemId[])[];

/** The item in a spot, if there's one there. */
export const itemAt = (grid: Grid, s: Spot): ItemId | undefined => grid[s.row]?.[s.col];

/** An arrow key moves the pick one slot, staying inside the machine. */
export function arrow(grid: Grid, s: Spot, key: string): Spot {
  const d =
    key === 'ArrowLeft'
      ? [0, -1]
      : key === 'ArrowRight'
        ? [0, 1]
        : key === 'ArrowUp'
          ? [-1, 0]
          : key === 'ArrowDown'
            ? [1, 0]
            : null;
  if (!d) return s;
  const row = Math.min(grid.length - 1, Math.max(0, s.row + d[0]!));
  const cols = grid[row]?.length ?? 1;
  const col = Math.min(cols - 1, Math.max(0, s.col + d[1]!));
  return { row, col };
}

export interface Keypad {
  pick: Spot;
  /** A row letter typed, waiting for its number. */
  letter: number | null;
}

/**
 * A keypad press: a letter waits for a number; a number picks that slot in
 * the waiting letter's row (or the picked one's); ◀ clears the letter.
 */
export function press(grid: Grid, pad: Keypad, key: string): Keypad {
  const k = key.toUpperCase();
  if (k === CLEAR_KEY || k === 'BACKSPACE') return { ...pad, letter: null };
  const row = ROW_LETTERS.indexOf(k as (typeof ROW_LETTERS)[number]);
  if (row >= 0 && row < grid.length) return { ...pad, letter: row };
  const n = Number(k);
  if (Number.isInteger(n) && n >= 1) {
    const r = pad.letter ?? pad.pick.row;
    if (n <= (grid[r]?.length ?? 0)) return { pick: { row: r, col: n - 1 }, letter: null };
  }
  return pad;
}

/** Why BUY can't go yet: sold out. Null when it can (the Choice packs and their pick are gone, 56 §22). */
export const buyBlock = (isSoldOut: boolean): 'soldOut' | null => (isSoldOut ? 'soldOut' : null);
