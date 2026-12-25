/**
 * Corral's new look (50-gallery-mode-fixes-and-new-looks.md, section 10;
 * mock-up `docs/mockups/dec6/corral/roping.png`): the layers
 * `tools/art/dec6/layers_games2.py` draws, fitted to the meadow's box here,
 * and the pieces that change as pixels: the trampled grass of the roped-off
 * ground, the rope being laid and its stakes, the elk and the fox.
 */
import { asset } from '../../../config/assets';
import { COLS, FENCE, OPEN, ROPE, ROWS, type Cells } from '../../../minigames/corral/logic';
import { g } from '../../../minigames/greens';
import type { Px } from '../shell/pixelPlacement';
import type { PixelColors } from '../shell/pixelSprites';

/** The meadow's box: COLS × ROWS cells of CELL units, centered across, from Y0 (x 32 to 288, y 30 to 190). */
export const CELL = 4;
export const X0 = 160 - (COLS * CELL) / 2;
export const Y0 = 30;

export const CORRAL_ART = {
  /** The woods round the meadow, and its grass, filling the box above. */
  background: asset('minigames/corral/background.png'),
  /** The fence round the meadow, over the trampled grass. */
  fence: asset('minigames/corral/fence.png'),
} as const;

/** The hiker at half the mock-ups' size, standing on their cell. */
export const ROPER_SCALE = 0.5;

/** The mock-ups' elk (17 × 15) and fox (12 × 8), facing left. */
export const ELK: readonly string[] = [
  'a.a..........a.a.',
  'aaa...........aaa',
  '.a.a.........a.a.',
  '..aa.........aa..',
  '...aaa.....aaa...',
  '.....aa...aa.....',
  '......abbba......',
  '......abebba.....',
  '......abbbbaaa...',
  '.......abbbbbbbaa',
  '........abbbbbbba',
  '........abbbbbbba',
  '........aab..aab.',
  '........a.a..a.a.',
  '........a.a..a.a.',
];
export const ELK_COLORS: PixelColors = { a: g(1), b: g(3), e: g(9) };
export const FOX: readonly string[] = [
  '..a.a.......',
  '.abab.......',
  'abbbba......',
  'abebbaaaaaa.',
  '.abbbbbbbbba',
  '..abbbbbbbba',
  '..a.a...a.a.',
  '..a.a...a.a.',
];
export const FOX_COLORS: PixelColors = { a: g(1), b: g(4), e: g(9) };

const at = (x: number, y: number) => y * COLS + x;
const inGrid = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
const edgeCell = (x: number, y: number) => x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;

/**
 * The roped-off ground, trampled: every roped-off cell inside the fence, and
 * the fence's own cells beside them, so it runs right up to the fence as in
 * the mock-up. 1 where trampled.
 */
export function trampled(cells: Cells): Uint8Array {
  const out = new Uint8Array(COLS * ROWS);
  const claimed = (x: number, y: number) => !edgeCell(x, y) && cells[at(x, y)] === FENCE;
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (!edgeCell(x, y)) {
        if (claimed(x, y)) out[at(x, y)] = 1;
        continue;
      }
      // A fence cell: trampled when the cell inside it is.
      const ix = Math.min(COLS - 2, Math.max(1, x));
      const iy = Math.min(ROWS - 2, Math.max(1, y));
      if (claimed(ix, iy)) out[at(x, y)] = 1;
    }
  return out;
}

/** The trampled cells as runs along each row (scene units). */
export function trampledRects(t: Uint8Array): Px[] {
  const out: Px[] = [];
  for (let y = 0; y < ROWS; y++) {
    let x = 0;
    while (x < COLS) {
      if (!t[at(x, y)]) {
        x++;
        continue;
      }
      const from = x;
      while (x < COLS && t[at(x, y)]) x++;
      out.push({ x: X0 + from * CELL, y: Y0 + y * CELL, w: (x - from) * CELL, h: CELL });
    }
  }
  return out;
}

/**
 * The old rope line round the roped-off ground: a dark pixel line along the
 * trampled side of every edge it shares with open meadow (or rope being laid).
 */
export function claimedEdge(cells: Cells, t: Uint8Array): Px[] {
  const out: Px[] = [];
  const open = (x: number, y: number) =>
    inGrid(x, y) && !t[at(x, y)] && (cells[at(x, y)] === OPEN || cells[at(x, y)] === ROPE);
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      if (!t[at(x, y)]) continue;
      const cx = X0 + x * CELL;
      const cy = Y0 + y * CELL;
      if (open(x, y - 1)) out.push({ x: cx, y: cy, w: CELL });
      if (open(x, y + 1)) out.push({ x: cx, y: cy + CELL - 1, w: CELL });
      if (open(x - 1, y)) out.push({ x: cx, y: cy, h: CELL });
      if (open(x + 1, y)) out.push({ x: cx + CELL - 1, y: cy, h: CELL });
    }
  return out;
}

/** A cell's middle (scene units). */
export const cellMiddle = (k: number): { x: number; y: number } => ({
  x: X0 + (k % COLS) * CELL + CELL / 2,
  y: Y0 + Math.floor(k / COLS) * CELL + CELL / 2,
});

/**
 * The rope being laid, as the mock-up draws it: from the fence, through each
 * cell's middle, dark with a light pixel every third and a shadow beside it,
 * and a stake wherever it turns.
 */
export function ropeLine(from: { x: number; y: number } | null, rope: readonly number[]) {
  const dark: Px[] = [];
  const light: Px[] = [];
  const shade: Px[] = [];
  const stakes: Px[] = [];
  if (!from || !rope.length) return { dark, light, shade, stakes };
  const pts = [cellMiddle(at(from.x, from.y)), ...rope.map(cellMiddle)];
  let n = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const steps = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
    const across = a.y === b.y;
    for (let k = 0; k < steps; k++, n++) {
      const x = a.x + ((b.x - a.x) * k) / steps;
      const y = a.y + ((b.y - a.y) * k) / steps;
      (n % 3 ? dark : light).push({ x, y });
      shade.push(across ? { x, y: y + 1 } : { x: x + 1, y });
    }
    const c = pts[i + 1];
    const turns = c && (c.x - b.x) * (b.y - a.y) !== (c.y - b.y) * (b.x - a.x);
    if (turns) stakes.push({ x: b.x - 1, y: b.y - 3, w: 3, h: 5 });
  }
  const end = pts[pts.length - 1]!;
  dark.push(end);
  return { dark, light, shade, stakes };
}

/** The rope's colors. */
export const ROPE_COLORS = { dark: g(2), light: g(4), shade: g(3), stake: g(1) } as const;
