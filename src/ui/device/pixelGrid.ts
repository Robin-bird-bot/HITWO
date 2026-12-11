/**
 * Pixel icons painted from shapes on a grid (62-posters-covers-and-colors.md,
 * section 3, and 61-play-together-test.md, section 6.2): How are you
 * playing?'s laptop and phone, and Play Together's tent and hiker. Each icon
 * is a grid of characters, one per pixel; `PixelIcon` draws it, a palette
 * entry per character (a space is empty).
 *
 * From the prototypes in docs/mockups/dec11/tools/ (zzPick.tsx, zzConnect.tsx).
 */

export type Grid = string[][];

/** What each character draws in `PixelIcon`: white lines, and see-through fills over the dark. */
export const PIXEL_COLORS: Readonly<Record<string, string>> = {
  '#': '#ffffff',
  w: '#ffffff',
  m: 'rgba(255,255,255,.88)',
  g: 'rgba(255,255,255,.16)',
  o: 'rgba(255,255,255,.07)',
  d: 'rgba(6,12,10,.55)',
};

/** An empty grid, `w` pixels across and `h` down. */
export const grid = (w: number, h: number): Grid =>
  Array.from({ length: h }, () => Array<string>(w).fill(' '));

/** One pixel; off the grid is ignored. */
export const put = (g: Grid, x: number, y: number, c: string): void => {
  const row = g[y];
  if (row && x >= 0 && x < row.length) row[x] = c;
};

/** A filled rectangle, corners included. */
export const fill = (g: Grid, x0: number, y0: number, x1: number, y1: number, c: string): void => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(g, x, y, c);
};

/** A rectangle's edge, `t` thick, its corners cut by `r`. */
export const box = (
  g: Grid,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  t: number,
  c: string,
  r = 0,
): void => {
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const edge = x < x0 + t || x > x1 - t || y < y0 + t || y > y1 - t;
      const cut = Math.min(x - x0, x1 - x) + Math.min(y - y0, y1 - y) < r;
      if (edge && !cut) put(g, x, y, c);
      else if (cut) put(g, x, y, ' ');
    }
};

/** A filled circle. */
export const disc = (g: Grid, cx: number, cy: number, r: number, c: string): void => {
  for (let y = cy - r - 1; y <= cy + r + 1; y++)
    for (let x = cx - r - 1; x <= cx + r + 1; x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * 0.6) put(g, x, y, c);
};

/** A circle's edge, one pixel thick. */
export const ring = (g: Grid, cx: number, cy: number, r: number, c: string): void => {
  for (let y = cy - r - 1; y <= cy + r + 1; y++)
    for (let x = cx - r - 1; x <= cx + r + 1; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d >= r - 0.5 && d < r + 0.5) put(g, x, y, c);
    }
};

/** A straight line, one pixel thick. */
export const line = (g: Grid, x0: number, y0: number, x1: number, y1: number, c: string): void => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  if (n === 0) return put(g, x0, y0, c);
  for (let i = 0; i <= n; i++)
    put(g, Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
};

/** Mountains: each peak slopes one pixel a pixel, filled down to `bottom`. */
export const peaks = (
  g: Grid,
  x0: number,
  x1: number,
  bottom: number,
  tops: readonly (readonly [number, number])[],
  c: string,
): void => {
  for (let x = x0; x <= x1; x++) {
    const top = Math.min(...tops.map(([px, py]) => py + Math.abs(x - px)));
    for (let y = Math.max(top, 0); y <= bottom; y++) put(g, x, y, c);
  }
};

/** The grid as rows of characters, for `PixelIcon`. */
export const rowsOf = (g: Grid): string[] => g.map((r) => r.join(''));
