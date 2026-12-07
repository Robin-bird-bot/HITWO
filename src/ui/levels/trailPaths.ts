/**
 * How Hard?'s trails as SVG paths (54-difficulty-storm-and-food.md, section
 * 5.3): Easy and Medium as smooth curves through their points (Catmull-Rom),
 * Hard as straight runs with tight round hairpins. Also where the picked
 * trail starts, and the land's picture for each look.
 */
import { asset } from '../../config/assets';
import { DIFFICULTY, type HikeLength } from '../../config/difficulty';
import {
  MAP_TRAILS,
  NORMAL_START,
  SMOOTH,
  type MapPoint,
  type MapTrailId,
} from '../../content/howHardTrails';
import type { TrailMapLook } from '../app/lookSettings';

const IMAGES: Readonly<Record<TrailMapLook, string>> = {
  painted: 'ui/how-hard-map.png',
  bold: 'ui/how-hard-map-neutral.png',
  boldColor: 'ui/how-hard-map-color.png',
};

/** The land's picture for a look. */
export const trailMapImage = (look: TrailMapLook): string => asset(IMAGES[look]);

/** The point the picked trail starts at: Biome 2's entry at normal length, else the trailhead. */
export const startIndex = (id: MapTrailId, length: HikeLength): number =>
  length === 'normal' && DIFFICULTY[id].lengths.includes('normal') ? NORMAL_START[id] : 0;

const f = (n: number) => Number(n.toFixed(1));

/** A smooth curve through every point (Catmull-Rom, as cubic Béziers). */
export function smoothPath(pts: readonly MapPoint[]): string {
  const first = pts[0];
  if (!first) return '';
  let d = `M${first[0]},${first[1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${f(c1[0]!)},${f(c1[1]!)} ${f(c2[0]!)},${f(c2[1]!)} ${p2[0]},${p2[1]}`;
  }
  return d;
}

/** Straight runs with each corner rounded to radius `r` (Hard's hairpins). */
export function roundedPath(pts: readonly MapPoint[], r = 6): string {
  const first = pts[0];
  if (!first) return '';
  let d = `M${first[0]},${first[1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1]!;
    const [cx, cy] = pts[i]!;
    const [nx, ny] = pts[i + 1]!;
    const l1 = Math.hypot(px - cx, py - cy);
    const l2 = Math.hypot(nx - cx, ny - cy);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const ax = cx + ((px - cx) / l1) * rr;
    const ay = cy + ((py - cy) / l1) * rr;
    const bx = cx + ((nx - cx) / l2) * rr;
    const by = cy + ((ny - cy) / l2) * rr;
    d += ` L${f(ax)},${f(ay)} Q${cx},${cy} ${f(bx)},${f(by)}`;
  }
  const last = pts[pts.length - 1]!;
  return pts.length > 1 ? `${d} L${last[0]},${last[1]}` : d;
}

/** A trail's path through these of its points. */
export const pathOf = (id: MapTrailId, pts: readonly MapPoint[] = MAP_TRAILS[id]): string =>
  SMOOTH[id] ? smoothPath(pts) : roundedPath(pts);
