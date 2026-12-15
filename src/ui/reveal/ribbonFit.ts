/**
 * The card reveal's name ribbon (49-tutorial-gallery-and-rewards.md, section
 * 8.3): a long name shrinks to fit, from 22 px down to the smallest size,
 * before it would cut off. Pure, so it's the same on every screen.
 */
import { BALANCE } from '../../config/balance';

/**
 * Edit Undo's advance widths in em, measured from
 * `public/assets/fonts/edit-undo.ttf`: most glyphs are 0.5 em, M and W are
 * wider, and punctuation is narrow.
 */
const NARROW = new Set(['1', '!', "'", '’', '.', ',', ':', ';', '|']);
const WIDE = new Set(['M', 'W']);
const advance = (c: string): number =>
  NARROW.has(c)
    ? 0.22
    : WIDE.has(c)
      ? 0.58
      : c === '(' || c === ')'
        ? 0.29
        : c === '/'
          ? 0.65
          : 0.5;

/** The ribbon's letter spacing, in em (`.ribbonText`). */
const SPACING = 0.03;

/**
 * The room for the name, in px: the face is 280 wide with a 2 px border, the
 * ribbon reaches 10 px past each side, and keeps 26 px of padding each end.
 * A few px are kept back so a name never touches the notches.
 */
export const RIBBON_ROOM = 280 - 4 + 20 - 52 - 4;

/** How wide a name is in the ribbon's font at this size. */
export function ribbonWidth(text: string, px: number): number {
  return editUndoWidth(text, px, SPACING);
}

/**
 * How wide a line of Edit Undo is at this size, with `spacing` em of letter
 * spacing between its letters (none after the last).
 */
export function editUndoWidth(text: string, px: number, spacing: number): number {
  const chars = [...text];
  const em = chars.reduce((sum, c) => sum + advance(c), 0);
  return (em + spacing * Math.max(0, chars.length - 1)) * px;
}

/** The largest size, down to the smallest, at which the name fits. */
export function ribbonFontPx(text: string, room: number = RIBBON_ROOM): number {
  const { maxFontPx, minFontPx } = BALANCE.ui.ribbon;
  for (let px = maxFontPx; px > minFontPx; px--) {
    if (ribbonWidth(text, px) <= room) return px;
  }
  return minFontPx;
}
