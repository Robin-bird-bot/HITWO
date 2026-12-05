/**
 * Berry Patch's demo bot: heads for the nearest berry by the shortest path
 * that keeps away from the bears, and for honey when a bear is close.
 */
import { playing } from '../quick/turns';
import { DIRS, isPath } from './maze';
import { posOf, type BerryPatchState, type Dir } from './logic';

export function berryPatchBot(s: BerryPatchState): Dir | null {
  if (s.over || !playing(s.turns)) return null;
  const m = s.maze;
  const h =
    s.hiker.dir === null
      ? { x: s.hiker.x, y: s.hiker.y }
      : { x: s.hiker.x + DIRS[s.hiker.dir][0], y: s.hiker.y + DIRS[s.hiker.dir][1] };
  const scared = s.time < s.scaredUntil;
  const danger = new Set<number>();
  if (!scared) {
    for (const b of s.bears) {
      if (s.time < b.denUntil) continue;
      const p = posOf(b);
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++)
          if (Math.abs(dx) + Math.abs(dy) <= 2)
            danger.add((Math.round(p.y) + dy) * m.cols + Math.round(p.x) + dx);
    }
  }
  const near =
    !scared &&
    s.bears.some((b) => s.time >= b.denUntil && Math.hypot(posOf(b).x - h.x, posOf(b).y - h.y) < 4);
  const goal = (k: number) => (near && s.honey.has(k)) || s.berries.has(k) || s.honey.has(k);
  // Breadth-first from where the hiker is heading.
  const first = new Map<number, Dir>();
  const start = h.y * m.cols + h.x;
  const queue: number[] = [start];
  const seen = new Set([start]);
  while (queue.length) {
    const k = queue.shift()!;
    if (k !== start && goal(k) && !danger.has(k)) return first.get(k) ?? null;
    const x = k % m.cols;
    const y = Math.floor(k / m.cols);
    for (let d = 0; d < 4; d++) {
      const nx = x + DIRS[d]![0];
      const ny = y + DIRS[d]![1];
      const nk = ny * m.cols + nx;
      if (!isPath(m, nx, ny) || seen.has(nk) || (danger.has(nk) && nk !== start)) continue;
      seen.add(nk);
      first.set(nk, k === start ? (d as Dir) : first.get(k)!);
      queue.push(nk);
    }
  }
  return null;
}
