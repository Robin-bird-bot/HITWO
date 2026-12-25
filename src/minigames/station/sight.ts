/**
 * The station engine's light and sight (47, section 6.6): rays through the
 * cell grid that stop at walls (furniture doesn't block light). The
 * headlamp is a cone toward where the hiker's looking, plus a small ring.
 */
import { BALANCE } from '../../config/balance';
import { isWall, type Plan } from './plan';

const ST = BALANCE.minigames.station;

/** How far a ray goes from (x, y) at an angle before a wall (at most `reach`), stepping cell edge to cell edge. */
export function castRay(p: Plan, x: number, y: number, angle: number, reach: number): number {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let cx = Math.floor(x);
  let cy = Math.floor(y);
  const stepX = dx > 0 ? 1 : -1;
  const stepY = dy > 0 ? 1 : -1;
  const tDeltaX = dx !== 0 ? Math.abs(1 / dx) : Infinity;
  const tDeltaY = dy !== 0 ? Math.abs(1 / dy) : Infinity;
  let tMaxX = dx !== 0 ? (dx > 0 ? cx + 1 - x : x - cx) * tDeltaX : Infinity;
  let tMaxY = dy !== 0 ? (dy > 0 ? cy + 1 - y : y - cy) * tDeltaY : Infinity;
  for (let k = 0; k < 200; k++) {
    let t: number;
    if (tMaxX < tMaxY) {
      t = tMaxX;
      tMaxX += tDeltaX;
      cx += stepX;
    } else {
      t = tMaxY;
      tMaxY += tDeltaY;
      cy += stepY;
    }
    if (t >= reach) return reach;
    if (isWall(p, cx, cy)) return t;
  }
  return reach;
}

/** Whether two points can see each other (no wall between). */
export function clearLine(
  p: Plan,
  a: { x: number; y: number },
  b: { x: number; y: number },
): boolean {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (d < 1e-6) return true;
  return castRay(p, a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x), d) >= d - 1e-6;
}

/** Just either side of a wall's corner (radians): the ray that stops and the one that goes on. */
const CORNER_EPS = 1e-4;

/**
 * The angles to cast between `from` and `to` (radians, `from` ≤ `to`): `rays`
 * evenly, plus one just either side of every wall corner in reach. With the
 * corners in, the straight edge between two neighbouring rays never cuts
 * across a wall, so the light stops at walls exactly (Dec 6, 50 section 3.3:
 * the rangers' beams showed past wall ends, where a short ray sat next to a
 * long one).
 */
function fanAngles(
  p: Plan,
  pos: { x: number; y: number },
  from: number,
  to: number,
  reach: number,
  rays: number,
): number[] {
  const angles: number[] = [];
  for (let k = 0; k <= rays; k++) angles.push(from + (k / rays) * (to - from));
  const x0 = Math.max(0, Math.floor(pos.x - reach));
  const x1 = Math.min(p.cols - 1, Math.floor(pos.x + reach));
  const y0 = Math.max(0, Math.floor(pos.y - reach));
  const y1 = Math.min(p.rows - 1, Math.floor(pos.y + reach));
  const full = Math.PI * 2;
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      if (!isWall(p, cx, cy)) continue;
      for (const [x, y] of [
        [cx, cy],
        [cx + 1, cy],
        [cx, cy + 1],
        [cx + 1, cy + 1],
      ] as const) {
        const d = Math.hypot(x - pos.x, y - pos.y);
        if (d < 1e-9 || d > reach) continue;
        // Into [from, from + 2π), then kept if it's inside the fan.
        const raw = Math.atan2(y - pos.y, x - pos.x);
        const a = from + ((((raw - from) % full) + full) % full);
        for (const e of [-CORNER_EPS, CORNER_EPS]) {
          if (a + e >= from && a + e <= to) angles.push(a + e);
        }
      }
    }
  }
  angles.sort((a, b) => a - b);
  return angles.filter((a, k) => k === 0 || a - angles[k - 1]! > 1e-9);
}

/**
 * The headlamp's lit area: a polygon (cell units) from the hiker, the cone
 * toward `facing`. Another light (a ranger's flashlight) gives its own reach,
 * spread and rays.
 */
export function lampPolygon(
  p: Plan,
  pos: { x: number; y: number },
  facing: number,
  lamp: { reach: number; deg: number; rays: number } = ST.lamp,
): { x: number; y: number }[] {
  const half = ((lamp.deg / 2) * Math.PI) / 180;
  const pts = [{ x: pos.x, y: pos.y }];
  for (const a of fanAngles(p, pos, facing - half, facing + half, lamp.reach, lamp.rays)) {
    const r = castRay(p, pos.x, pos.y, a, lamp.reach);
    pts.push({ x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r });
  }
  return pts;
}

/** The small ring around the hiker, cut by walls too. */
export function ringPolygon(
  p: Plan,
  pos: { x: number; y: number },
  ring: number = ST.ring,
): { x: number; y: number }[] {
  // All the way round: the last even ray (2π) is the first again.
  return fanAngles(p, pos, 0, Math.PI * 2, ring, 24)
    .filter((a) => a < Math.PI * 2 - 1e-9)
    .map((a) => {
      const r = castRay(p, pos.x, pos.y, a, ring);
      return { x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r };
    });
}

/**
 * The hiker's line of sight (53, section 10): everything they could see from
 * where they stand, all the way round, cut by walls. Another light (a
 * ranger's flashlight) shows only inside it, so it never shows through a wall.
 */
export function sightPolygon(p: Plan, pos: { x: number; y: number }): { x: number; y: number }[] {
  // The same place gives the same polygon: kept per plan while the hiker stands still.
  const kept = sightKept.get(p);
  if (kept && kept.x === pos.x && kept.y === pos.y) return kept.poly;
  // Far enough to reach every corner of the station.
  const reach = Math.hypot(p.cols, p.rows);
  const poly = fanAngles(p, pos, 0, Math.PI * 2, reach, ST.lamp.rays)
    .filter((a) => a < Math.PI * 2 - 1e-9)
    .map((a) => {
      const r = castRay(p, pos.x, pos.y, a, reach);
      return { x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r };
    });
  sightKept.set(p, { x: pos.x, y: pos.y, poly });
  return poly;
}
const sightKept = new WeakMap<Plan, { x: number; y: number; poly: { x: number; y: number }[] }>();

/** Whether a point is inside a polygon (even–odd). */
export function inPolygon(poly: readonly { x: number; y: number }[], at: { x: number; y: number }) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!;
    const b = poly[j]!;
    if (a.y > at.y !== b.y > at.y && at.x < ((b.x - a.x) * (at.y - a.y)) / (b.y - a.y) + a.x)
      inside = !inside;
  }
  return inside;
}

/** Whether a point is lit: in the cone (and not behind a wall) or in the ring. */
export function lit(
  p: Plan,
  pos: { x: number; y: number },
  facing: number,
  at: { x: number; y: number },
): boolean {
  const d = Math.hypot(at.x - pos.x, at.y - pos.y);
  if (d <= ST.ring) return clearLine(p, pos, at);
  if (d > ST.lamp.reach) return false;
  const a = Math.atan2(at.y - pos.y, at.x - pos.x);
  const off = Math.abs(((a - facing + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return off <= ((ST.lamp.deg / 2) * Math.PI) / 180 && clearLine(p, pos, at);
}
