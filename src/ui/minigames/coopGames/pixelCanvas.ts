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
