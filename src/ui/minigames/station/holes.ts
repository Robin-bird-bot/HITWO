/**
 * The station's lights as one clip path (86-phone-lag-fixes.md, section 3).
 */
import { sx, sy } from './coords';

type Pt = { x: number; y: number };

/**
 * Polygons (cells) as one path, each turned the same way round, so the path's
 * nonzero fill (and a clip path's) is their union where they overlap.
 */
export function holes(polys: readonly (readonly Pt[])[]): string {
  return polys
    .filter((ps) => ps.length > 2)
    .map((ps) => {
      let area = 0;
      for (let k = 0; k < ps.length; k++) {
        const a = ps[k]!;
        const b = ps[(k + 1) % ps.length]!;
        area += a.x * b.y - b.x * a.y;
      }
      const round = area < 0 ? [...ps].reverse() : ps;
      return `M${round.map((p) => `${sx(p.x)} ${sy(p.y)}`).join(' L')} Z`;
    })
    .join(' ');
}
