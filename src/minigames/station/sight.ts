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
  for (let k = 0; k <= lamp.rays; k++) {
    const a = facing - half + (k / lamp.rays) * half * 2;
    const r = castRay(p, pos.x, pos.y, a, lamp.reach);
    pts.push({ x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r });
  }
  return pts;
}

/** The small ring around the hiker, cut by walls too. */
export function ringPolygon(p: Plan, pos: { x: number; y: number }): { x: number; y: number }[] {
  const n = 24;
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * Math.PI * 2;
    const r = castRay(p, pos.x, pos.y, a, ST.ring);
    return { x: pos.x + Math.cos(a) * r, y: pos.y + Math.sin(a) * r };
  });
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
