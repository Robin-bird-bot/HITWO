/**
 * Pixel art on a canvas, one pixel a scene unit: for the co-op games whose
 * whole picture moves (a maze that scrolls, a trail in the dark), which would
 * be thousands of shapes in an SVG.
 */
import { pixelRuns, type PixelColors, type PixelRun } from '../shell/pixelSprites';

export type Paint = CanvasRenderingContext2D;

/** A filled block. */
export function px(c: Paint, x: number, y: number, w: number, h: number, fill: string): void {
  c.fillStyle = fill;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

/** A sprite, its top left at (x, y). */
export function paintArt(
  c: Paint,
  rows: readonly string[],
  colors: PixelColors,
  x: number,
  y: number,
): void {
  for (const r of runsOf(rows)) {
    const fill = colors[r.ch];
    if (fill) px(c, x + r.x, y + r.y, r.w, 1, fill);
  }
}

/** A sprite's runs, worked out once (`.` is clear). */
const known = new WeakMap<readonly string[], PixelRun[]>();
function runsOf(rows: readonly string[]): PixelRun[] {
  let runs = known.get(rows);
  if (!runs) {
    const all = Object.fromEntries([...new Set(rows.join(''))].map((ch) => [ch, ch]));
    known.set(rows, (runs = pixelRuns(rows, { ...all, '.': undefined })));
  }
  return runs;
}

/** A canvas that's never on the page (a layer drawn once, the dark). */
export function layer(w: number, h: number): Paint {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return el.getContext('2d')!;
}

/** A round pixel shape: its outline, its fill, a shaded lower right and a lit upper left. */
export function blob(
  c: Paint,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  fill: { o: string; f: string; s?: string; h?: string },
): void {
  const ins = (x: number, y: number) => (x * x) / (rx + 0.5) ** 2 + (y * y) / (ry + 0.5) ** 2 <= 1;
  for (let y = -ry; y <= ry; y++)
    for (let x = -rx; x <= rx; x++) {
      if (!ins(x, y)) continue;
      const edge = !ins(x + 1, y) || !ins(x - 1, y) || !ins(x, y + 1) || !ins(x, y - 1);
      const lean = x / rx + y / ry;
      const col = edge
        ? fill.o
        : lean > 0.55
          ? (fill.s ?? fill.f)
          : lean < -0.75
            ? (fill.h ?? fill.f)
            : fill.f;
      px(c, cx + x, cy + y, 1, 1, col);
    }
}

/** A line of blocks `w` wide. */
export function line(
  c: Paint,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  fill: string,
  w = 1,
): void {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let k = 0; k <= n; k++)
    px(c, x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n, w, w, fill);
}

/** A picture that's drawn often: made once, then copied. */
const made = new Map<string, Paint>();
export function stamp(
  c: Paint,
  key: string,
  w: number,
  h: number,
  x: number,
  y: number,
  draw: (c: Paint) => void,
): void {
  let pic = made.get(key);
  if (!pic) {
    pic = layer(w, h);
    draw(pic);
    made.set(key, pic);
  }
  c.drawImage(pic.canvas, Math.round(x), Math.round(y));
}

/**
 * A pixel shape in a box: the pixels where `inside(u, v)` holds (−1 to 1
 * across and down), with an outline round them.
 */
export function shape(
  c: Paint,
  x: number,
  y: number,
  w: number,
  h: number,
  inside: (u: number, v: number) => boolean,
  fill: string,
  outline?: string,
): void {
  const at = (i: number, j: number) =>
    i >= 0 && i < w && j >= 0 && j < h && inside(((i + 0.5) / w) * 2 - 1, ((j + 0.5) / h) * 2 - 1);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      if (!at(i, j)) continue;
      const edge = outline && (!at(i - 1, j) || !at(i + 1, j) || !at(i, j - 1) || !at(i, j + 1));
      px(c, x + i, y + j, 1, 1, edge ? outline : fill);
    }
}
