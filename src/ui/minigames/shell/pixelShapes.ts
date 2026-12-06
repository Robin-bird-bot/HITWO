/**
 * The mock-ups' pixel shapes in code (50-gallery-mode-fixes-and-new-looks.md,
 * section 10): `tools/art/dec6/px.py`'s rounded rects, ellipses, dithering
 * and pixel digits as rows for `PixelSprite`, so a game can draw a box of any
 * size that matches its PNG layers pixel for pixel. Rows use 'f' for the
 * fill and 'o' for the outline ('.' is clear); digits use 'd'. Each shape is
 * cached, so the same shape is the same object and a memoized sprite skips
 * drawing it again.
 *
 * The bare-rows helpers at the end (`rrectRows`, `ellipseRows`, `ringRows`,
 * `lineCells`) are the same shapes for the moving pieces whose size changes
 * (a ring closing, a key bubble as wide as its keys).
 */
import type { PixelArt } from './pixelSprites';

type Inside = (i: number, j: number) => boolean;

const cache = new Map<string, PixelArt>();
function cached(key: string, make: () => readonly string[]): PixelArt {
  let art = cache.get(key);
  if (!art) {
    art = { rows: make(), ox: 0, oy: 0 };
    cache.set(key, art);
  }
  return art;
}

/** px.py's `_shape`: the pixels `inside` says are in, the outline where a 4-neighbour is out. */
function shapeRows(
  inside: Inside,
  w: number,
  h: number,
  fill: boolean,
  outline: boolean,
): string[] {
  const rows: string[] = [];
  for (let j = 0; j < h; j++) {
    let row = '';
    for (let i = 0; i < w; i++) {
      if (!inside(i, j)) {
        row += '.';
        continue;
      }
      const edge = !(inside(i - 1, j) && inside(i + 1, j) && inside(i, j - 1) && inside(i, j + 1));
      row += outline && edge ? 'o' : fill ? 'f' : '.';
    }
    rows.push(row);
  }
  return rows;
}

/** px.py's `rrect(x, y, w, h, fill, outline, r)`: a rounded rect with pixel corners, at (0, 0). */
export function pixelRRect(w: number, h: number, r = 2, fill = true, outline = true): PixelArt {
  return cached(`r${w},${h},${r},${fill},${outline}`, () => {
    const x1 = w - 1;
    const y1 = h - 1;
    const rr = Math.max(0, Math.min(r, Math.floor((w - 1) / 2), Math.floor((h - 1) / 2)));
    const inside: Inside = (i, j) => {
      if (i < 0 || i > x1 || j < 0 || j > y1) return false;
      const cx = Math.min(Math.max(i, rr), x1 - rr);
      const cy = Math.min(Math.max(j, rr), y1 - rr);
      return (i - cx) ** 2 + (j - cy) ** 2 <= rr * rr + rr * 0.8;
    };
    return shapeRows(inside, w, h, fill, outline);
  });
}

/** px.py's `ellipse(x0, y0, x1, y1, fill, outline)` with x1 = x0 + w − 1 and y1 = y0 + h − 1, at (0, 0). */
export function pixelEllipse(w: number, h: number, fill = true, outline = true): PixelArt {
  return cached(`e${w},${h},${fill},${outline}`, () => {
    const cx = (w - 1) / 2;
    const cy = (h - 1) / 2;
    const rx = (w - 1) / 2 + 0.5;
    const ry = (h - 1) / 2 + 0.5;
    const inside: Inside = (i, j) => ((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2 <= 1;
    return shapeRows(inside, w, h, fill, outline);
  });
}

/** px.py's `dither(x, y, w, h, c, phase)`: every other pixel, as 'f'. */
export function pixelDither(w: number, h: number, phase = 0): PixelArt {
  return cached(`d${w},${h},${phase}`, () =>
    Array.from({ length: h }, (_, j) =>
      Array.from({ length: w }, (_, i) => ((i + j + phase) % 2 === 0 ? 'f' : '.')).join(''),
    ),
  );
}

/** The mock-ups' 3 × 5 digits (px.py's `D35`). */
const D35: Readonly<Record<string, readonly string[]>> = {
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '011', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '010', '010', '010'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
};

/** The mock-ups' 5 × 7 digits (px.py's `D57`). */
const D57: Readonly<Record<string, readonly string[]>> = {
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
};

/** px.py's `digits(cv, s, x, y, c, big)`: a number in pixel digits, one apart, as 'd'. */
export function pixelDigits(s: string, big = false): PixelArt {
  return cached(`n${s},${big}`, () => {
    const font = big ? D57 : D35;
    const h = big ? 7 : 5;
    return Array.from({ length: h }, (_, j) =>
      [...s].map((ch) => (font[ch]?.[j] ?? '').replace(/0/g, '.').replace(/1/g, 'd')).join('.'),
    );
  });
}

/** px.py's `digits_w(s, big, scale)`: how wide a number is. */
export const pixelDigitsWidth = (s: string, big = false, scale = 1): number =>
  (s.length * ((big ? 5 : 3) + 1) - 1) * scale;

/** Which parts of a shape to draw: the fill, the outline, or both (the default). */
export interface ShapeStyle {
  fill?: boolean;
  outline?: boolean;
}

/** A `w` × `h` rect with pixel corners of radius `r` (px.py's `rrect`), as bare rows. */
export const rrectRows = (
  w: number,
  h: number,
  r: number,
  { fill = true, outline = true }: ShapeStyle = {},
): readonly string[] => pixelRRect(w, h, r, fill, outline).rows;

/** The ellipse that fills a `w` × `h` box (px.py's `ellipse(0, 0, w - 1, h - 1)`), as bare rows. */
export const ellipseRows = (
  w: number,
  h: number,
  { fill = true, outline = true }: ShapeStyle = {},
): readonly string[] => pixelEllipse(w, h, fill, outline).rows;

/** A circle's outline of radius `r` around its middle pixel (`2r + 1` wide), for rings that close. */
export function ringRows(r: number): readonly string[] {
  const k = Math.max(1, Math.round(r));
  return ellipseRows(2 * k + 1, 2 * k + 1, { fill: false });
}

/** The pixels of a line from (x0, y0) to (x1, y1) (Bresenham, as px.py's `line`). */
export function lineCells(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  let x = Math.round(x0);
  let y = Math.round(y0);
  const ex = Math.round(x1);
  const ey = Math.round(y1);
  const dx = Math.abs(ex - x);
  const dy = -Math.abs(ey - y);
  const sx = x < ex ? 1 : -1;
  const sy = y < ey ? 1 : -1;
  let err = dx + dy;
  const out: [number, number][] = [];
  for (;;) {
    out.push([x, y]);
    if (x === ex && y === ey) return out;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}
