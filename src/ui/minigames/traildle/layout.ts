/**
 * Fitting Traildle on the screen (docs/design/11-minigames-puzzles.md,
 * section 2, "Fitting everything on screen"), in scene units (320 × 240).
 * Nothing may draw outside its board or the screen: the small signs and the
 * rows take their size from each board's space, the board scrolls if rows
 * would get too small, and the big signs shrink so 7 or 8 fit across.
 */
import { BALANCE } from '../../../config/balance';

const F = BALANCE.minigames.traildle.fit;

/** The boards: two side by side, or one using the full width. */
export const BOARD = {
  top: 24,
  height: 110,
  two: [
    { left: 8, width: 148 },
    { left: 164, width: 148 },
  ],
  one: { left: 8, width: 304 },
  /** The hiker's name at the top, the sides, the space under the last row, the gaps. */
  header: 16,
  padX: 6,
  padBottom: 3,
  gapX: 2,
  gapY: 1,
} as const;

export interface BoardLayout {
  /** A small sign's size, and the step from one to the next. */
  cellW: number;
  cellH: number;
  pitchX: number;
  rowH: number;
  /** Where the first sign starts, so the row is centered. */
  x0: number;
  /** The rows don't all fit: the board scrolls, showing this many. */
  scroll: boolean;
  visibleRows: number;
}

/** The small signs and rows for a board this big. */
export function boardLayout(
  signs: number,
  guesses: number,
  width: number,
  height: number = BOARD.height,
): BoardLayout {
  const cellW = Math.min(F.maxSign, (width - 2 * BOARD.padX - (signs - 1) * BOARD.gapX) / signs);
  const space = height - BOARD.header - BOARD.padBottom;
  const fit = space / guesses;
  const scroll = fit < F.minRow;
  const rowH = scroll ? F.minRow : Math.min(F.maxRow, fit);
  const pitchX = cellW + BOARD.gapX;
  return {
    cellW,
    cellH: rowH - BOARD.gapY,
    pitchX,
    rowH,
    x0: (width - (signs * pitchX - BOARD.gapX)) / 2,
    scroll,
    visibleRows: scroll ? Math.floor(space / rowH) : guesses,
  };
}

/**
 * The first row a scrolling board shows: far enough down that the newest
 * guess and the empty row below it are in view.
 */
export function followRow(used: number, total: number, visible: number): number {
  return Math.max(0, Math.min(total - visible, used + 1 - visible));
}

export interface BigSigns {
  scale: number;
  w: number;
  h: number;
  pitch: number;
  left: number;
}

/**
 * The big signs of the guess: their size, step and where the first one
 * starts. `grow`: a phone's bigger signs (63-phone-patch.md, section 13).
 */
export function bigSigns(signs: number, grow = 1): BigSigns {
  const scale = (signs >= F.bigSignsFrom ? F.bigSignScale : 1) * grow;
  const w = 24 * scale;
  const pitch = 28 * scale;
  return { scale, w, h: 20 * scale, pitch, left: (320 - (signs * pitch - (pitch - w))) / 2 };
}

/**
 * The guess and what's under it, top to bottom (scene units): each big
 * sign's slot (▲ 7, a gap of 2, the sign 20, 2, ▼ 7, all times its scale),
 * then the digit strip with ENTER and BACK beside it, and the legend's two
 * lines.
 */
export const GUESS = {
  slotTop: 139,
  slotH: 38,
  /** A sign's own top inside its slot (under ▲ and its gap), and its height. */
  signTop: 9,
  signH: 20,
  stripTop: 190,
  stripH: 16,
  /** ENTER, BACK and the legend's lines, below the strip's top. */
  enter: 1,
  back: 21,
  legend: 24,
  small: 34,
} as const;

export interface GuessPlaces {
  big: BigSigns;
  slotTop: number;
  stripTop: number;
  enterTop: number;
  backTop: number;
  legendTop: number;
  smallTop: number;
}

/**
 * Where the guess goes. On a phone (63-phone-patch.md, section 13) each
 * sign's ▲, ▼ and digit are [1.5×] bigger, which would cover the digit
 * strip, so the strip (with ENTER, BACK and the legend) moves down to just
 * under them: with 3 to 6 signs it starts at 198 and the legend's last line
 * ends by about 236, inside the 240 (the phone layer shows all of it; on an
 * 852 × 393 phone the scene is 496 × 372, so a sign is about 56 × 46 px).
 */
export function guessPlaces(signs: number, phone = false): GuessPlaces {
  const B = BALANCE.phone.bigger;
  const big = bigSigns(signs, phone ? B.traildleSigns : 1);
  const under = GUESS.slotTop + GUESS.slotH * big.scale + B.traildleStripGap;
  const stripTop = phone ? Math.max(GUESS.stripTop, under) : GUESS.stripTop;
  return {
    big,
    slotTop: GUESS.slotTop,
    stripTop,
    enterTop: stripTop + GUESS.enter,
    backTop: stripTop + GUESS.back,
    legendTop: stripTop + GUESS.legend,
    smallTop: stripTop + GUESS.small,
  };
}

/**
 * A tap on a phone's sign (`y` in scene units): its top half counts as ▲
 * (+1), its bottom half as ▼ (−1) (63-phone-patch.md, section 13).
 */
export function signHalf(y: number, places: GuessPlaces): 1 | -1 {
  const middle = places.slotTop + (GUESS.signTop + GUESS.signH / 2) * places.big.scale;
  return y < middle ? 1 : -1;
}
