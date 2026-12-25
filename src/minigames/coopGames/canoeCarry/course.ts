/**
 * Canoe Carry's woods (89-co-op-games.md, section 10): a winding way up to
 * the lake that a canoe carried along it always fits through, with trees and
 * rocks close along both sides. From Tier III rocks roll across it down
 * gullies, and from Tier IV logs lie over it. The lake's shore is at y = 0
 * and the start's at the bottom.
 */
import { BALANCE } from '../../../config/balance';
import { int, nextFloat, roll, seedRng } from '../../../engine/rng';
import type { RngState } from '../../../engine/types';
import type { Tier } from '../../types';
import type { Spot } from '../walk';

const CC = BALANCE.coopGames.canoeCarry;
export const WIDE = 320;

export interface Thing extends Spot {
  r: number;
  kind: 'tree' | 'rock';
}
/** Where rocks roll across. */
export interface Gully {
  y: number;
  /** 1 rolls right, −1 left. */
  way: 1 | -1;
  /** The first one sets off then (s), and one every so often after. */
  first: number;
}
export interface Course {
  /** The start's y; the shore's 0. */
  h: number;
  /** The way through, from the start to the lake. */
  way: readonly Spot[];
  things: readonly Thing[];
  gullies: readonly Gully[];
  /** Logs' y. */
  logs: readonly number[];
}

export const between = (a: Spot, b: Spot, t: number): Spot => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
/** How far along a line (0 to 1) it's nearest to here, and how far that is. */
export function nearest(a: Spot, b: Spot, p: Spot): { t: number; far: number } {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const long = dx * dx + dy * dy;
  const t = long ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / long)) : 0;
  const [ex, ey] = [p.x - a.x - dx * t, p.y - a.y - dy * t];
  return { t, far: Math.sqrt(ex * ex + ey * ey) };
}
const apart = (a: Spot, b: Spot): number => {
  const [dx, dy] = [a.x - b.x, a.y - b.y];
  return Math.sqrt(dx * dx + dy * dy);
};
/** The point this far along the way (before its start: straight down from it). */
export function wayAt(way: readonly Spot[], far: number): Spot {
  if (far <= 0) return { x: way[0]!.x, y: way[0]!.y - far };
  for (let i = 1; i < way.length; i++) {
    const n = apart(way[i - 1]!, way[i]!);
    if (far <= n) return between(way[i - 1]!, way[i]!, far / n);
    far -= n;
  }
  const last = way[way.length - 1]!;
  return { x: last.x, y: last.y - far };
}
export const wayLong = (way: readonly Spot[]): number =>
  way.reduce((n, p, i) => (i ? n + apart(way[i - 1]!, p) : n), 0);

/** The bends, from the shore down: side to side, never past the edges. */
function wayFor(r: RngState, tier: Tier): Spot[] {
  const T = CC.tiers[tier];
  const [least, most] = T.bend;
  const edge = T.gap / 2 + 14;
  const up: Spot[] = [{ x: int(r, 110, 210), y: 0 }];
  let side = roll(r, 0.5) ? 1 : -1;
  let long = 0;
  // Straight into the lake, and straight off the start.
  up.push({ x: up[0]!.x, y: 40 });
  long += 40;
  while (long < T.long - 60) {
    const last = up[up.length - 1]!;
    const over = least + nextFloat(r) * (most - least);
    let x = last.x + side * over;
    if (x < edge || x > WIDE - edge) x = last.x - side * over;
    x = Math.max(edge, Math.min(WIDE - edge, x));
    const p = { x: Math.round(x), y: Math.round(last.y + int(r, 56, 78)) };
    long += apart(last, p);
    up.push(p);
    // Mostly the other way next.
    side = roll(r, 0.75) ? (x > last.x ? -1 : 1) : x > last.x ? 1 : -1;
  }
  const last = up[up.length - 1]!;
  up.push({ x: last.x, y: last.y + 60 });
  return up.reverse();
}

export function makeCourse(tier: Tier, seed: number): Course {
  const T = CC.tiers[tier];
  const r = seedRng(seed >>> 0);
  const way = wayFor(r, tier);
  const h = way[0]!.y;
  const long = wayLong(way);

  // Gullies and logs take turns up the middle of the way, never two together.
  const many = T.gullies + T.logs;
  const kinds: ('gully' | 'log')[] = [];
  for (let i = 0; i < many; i++) {
    const logs = kinds.filter((k) => k === 'log').length;
    const need = (T.logs * (i + 1)) / many;
    kinds.push(logs + 0.5 < need ? 'log' : 'gully');
  }
  const gullies: Gully[] = [];
  const logs: number[] = [];
  kinds.forEach((kind, i) => {
    const y = Math.round(h * (0.8 - (0.68 * (i + 0.5)) / many) + int(r, -8, 8));
    if (kind === 'log') logs.push(y);
    else
      gullies.push({
        y,
        way: roll(r, 0.5) ? 1 : -1,
        first: -nextFloat(r) * CC.rolling.everySec[tier - 1]!,
      });
  });

  // Everywhere the canoe is as it's carried along the way.
  const carried: [Spot, Spot][] = [];
  for (let at = 0; at <= long; at += 5) carried.push([wayAt(way, at - CC.long), wayAt(way, at)]);
  const room = (p: Spot): number => {
    let least = Infinity;
    for (const [a, b] of carried) {
      if (Math.min(a.y, b.y) - p.y > 90 || p.y - Math.max(a.y, b.y) > 90) continue;
      least = Math.min(least, nearest(a, b, p).far);
    }
    return least;
  };

  const things: Thing[] = [];
  const grown = (p: Spot, close: boolean): void => {
    const rock = roll(r, 0.16);
    const size = rock ? int(r, 5, 7) : int(r, 8, 11);
    const far = room(p) - size - T.gap / 2;
    if (far < 0 || (close && far > 12)) return;
    if (things.some((o) => apart(o, p) < o.r + size + T.apart)) return;
    if (gullies.some((g) => Math.abs(g.y - p.y) < CC.rolling.high / 2 + size + 2)) return;
    if (logs.some((y) => Math.abs(y - p.y) < size + 9)) return;
    things.push({ ...p, r: size, kind: rock ? 'rock' : 'tree' });
  };
  const some = (): Spot => ({ x: int(r, -4, WIDE + 4), y: int(r, 12, h + 60) });
  // Close along the way first, then whatever fits behind.
  for (let k = 0; k < h * 1.6; k++) grown(some(), true);
  for (let k = 0; k < h * 0.8; k++) grown(some(), false);
  things.sort((a, b) => a.y - b.y);
  return { h, way, things, gullies, logs };
}
