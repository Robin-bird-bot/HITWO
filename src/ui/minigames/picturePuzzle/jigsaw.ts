/**
 * Picture Puzzle's jigsaw pieces, as pixels
 * (94-practice-postcards-and-version.md, section 3.1; the mock-ups'
 * `docs/mockups/dec25/mock94/jigsaw.py`).
 *
 * Everything is cut from one board of 2 pixels a scene unit (240 × 240), so
 * the shapes are chunky like the rest of the LCD. Cells meet on whole pixels
 * whatever the grid (7 across gives 34s and 35s), and a tab is exactly the
 * pixels its neighbour's hole is missing: placed pieces have no seam.
 */
import { BALANCE } from '../../../config/balance';
import type { Shape } from '../../../minigames/picturePuzzle/logic';

const TAB = BALANCE.minigames.picturePuzzle.tab;

/** Pixels a scene unit, and a picture's side in pixels (its photo is 120 × 120, at 2×). */
export const PX = 2;
export const BOARD_PX = 240;

/** Where a column or row starts on the board, in pixels. */
export const edgeAt = (grid: number, i: number): number => Math.round((i * BOARD_PX) / grid);

/** How far past its square a piece's pixels can go. */
export const marginOf = (grid: number): number =>
  Math.ceil((BOARD_PX / grid) * (TAB.knob + TAB.reach)) + 1;

export interface Cut {
  /** 1 where the piece is, over its square and a margin all round. */
  mask: Uint8Array;
  width: number;
  height: number;
  /** The square's top-left in it, on both axes. */
  margin: number;
  /** The square's top-left on the board. */
  x: number;
  y: number;
}

/** A cell's piece: which pixels are its own. */
export function cutPiece(grid: number, cell: number, shape: Shape): Cut {
  const col = cell % grid;
  const row = Math.floor(cell / grid);
  const x = edgeAt(grid, col);
  const y = edgeAt(grid, row);
  const w = edgeAt(grid, col + 1) - x;
  const h = edgeAt(grid, row + 1) - y;
  const margin = marginOf(grid);
  const width = w + 2 * margin;
  const height = h + 2 * margin;
  const size = BOARD_PX / grid;
  const [knob, reach, neck] = [TAB.knob * size, TAB.reach * size, TAB.neck * size];
  /** Whether a pixel is in the bump on a side: `out` past the edge, `along` from the side's middle. */
  const bump = (out: number, along: number) =>
    (out > 0 && out < reach && Math.abs(along) < neck) ||
    (out > 0 && Math.hypot(out - reach, along) < knob);
  const mask = new Uint8Array(width * height);
  for (let py = 0; py < height; py++) {
    for (let px = 0; px < width; px++) {
      // The pixel's middle, from the square's top-left.
      const cx = px - margin + 0.5;
      const cy = py - margin + 0.5;
      // How far past each side it is (negative: inside), and how far along it from the middle.
      const past = [-cy, cx - w, cy - h, -cx];
      const along = [cx - w / 2, cy - h / 2, cx - w / 2, cy - h / 2];
      let on = past.every((d) => d < 0);
      for (let k = 0; k < 4; k++) {
        if (shape[k] === 'tab' && bump(past[k]!, along[k]!)) on = true;
        if (shape[k] === 'hole' && bump(-past[k]!, along[k]!)) on = false;
      }
      if (on) mask[py * width + px] = 1;
    }
  }
  return { mask, width, height, margin, x, y };
}

/** The piece's outline: its own pixels with one that isn't beside them (corners too). */
export function outlineOf(cut: Pick<Cut, 'mask' | 'width' | 'height'>): Uint8Array {
  const { mask, width, height } = cut;
  const out = new Uint8Array(mask.length);
  const at = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!at(x, y)) continue;
      let inside = true;
      for (let dy = -1; dy <= 1 && inside; dy++)
        for (let dx = -1; dx <= 1 && inside; dx++) inside = at(x + dx, y + dy);
      if (!inside) out[y * width + x] = 1;
    }
  }
  return out;
}
