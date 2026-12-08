/**
 * The painted water's shapes, shared by the painter (../paint.ts) and the
 * Oregon Coast's sea mask (../../water/coast.ts), so the waves follow exactly
 * the coast the painter draws (55-medium-fixes-caps-and-the-shop.md, section 1).
 *
 * Pure: nothing here draws.
 */
import type { Point } from '../../mapLayout';

/** A pond's (or the ocean's) wobbly outline: 91 points round its ellipse. */
export function lakePoly(p: { cx: number; cy: number; rx: number; ry: number }): Point[] {
  const out: Point[] = [];
  for (let i = 0; i <= 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const r = 1 + 0.17 * Math.sin(3 * a + 1) + 0.08 * Math.sin(7 * a);
    out.push({ x: p.cx + p.rx * r * Math.cos(a), y: p.cy + p.ry * r * Math.sin(a) });
  }
  return out;
}

/** How much wider than its base width the river is at its `i`th of `n` segments (wider downstream, uneven). */
export const riverWidthAt = (i: number, n: number): number =>
  1 + 0.28 * Math.sin(i * 0.11) + 0.12 * Math.sin(i * 0.37 + 1) + 0.25 * (i / n);

/**
 * The painted water's layers, widest first: each layer's river and creek
 * widths in prototype units (a pond's outline is stroked `wide − 12` wide).
 */
export const WATER_LAYERS = {
  sand: { river: 22, creek: 12 },
  shallows: { river: 17, creek: 9 },
  water: { river: 12.5, creek: 6 },
} as const;
