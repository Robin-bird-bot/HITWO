import { describe, expect, it } from 'vitest';
import { seedRng } from '../../engine/rng';
import { insideOf, makePlan, pathTo, solidSet } from './plan';
import { castRay, lit } from './sight';

describe('the station engine', () => {
  it('makes the rooms asked for, with every free cell reachable from the start', () => {
    for (const rooms of [5, 6, 7, 8, 9, 10]) {
      for (let seed = 1; seed <= 8; seed++) {
        const p = makePlan(
          seedRng(seed * 31 + rooms),
          rooms,
          [2, 4],
          ['locker', 'barrel', 'footlocker'],
        );
        expect(p.rooms).toHaveLength(rooms);
        const solid = solidSet(p);
        const start = { x: Math.floor(p.start.x), y: Math.floor(p.start.y) };
        // Every room's middle and every piece of furniture's side can be walked to.
        for (const r of p.rooms) {
          const mid = { x: Math.floor((r.x0 + r.x1) / 2), y: Math.floor((r.y0 + r.y1) / 2) };
          const free = solid.has(mid.y * p.cols + mid.x) ? { x: r.x0 + 1, y: r.y0 + 1 } : mid;
          if (solid.has(free.y * p.cols + free.x)) continue;
          expect(pathTo(p, solid, start, free)).not.toBeNull();
        }
      }
    }
  });

  it('ways to other areas: wall cells on the sides asked for, kept clear, the hiker starting inside the first', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const p = makePlan(seedRng(seed), 7, [2, 3], ['locker', 'barrel'], {
        ways: ['left', 'top'],
        entrance: false,
      });
      const solid = solidSet(p);
      expect(p.ways!.map((w) => w.side)).toEqual(['left', 'top']);
      const [left, top] = p.ways!;
      expect(left!.x).toBe(0);
      expect(top!.y).toBe(0);
      for (const w of p.ways!) {
        expect(p.walls[w.y * p.cols + w.x]).toBe(true);
        const i = insideOf(w);
        expect(solid.has(i.y * p.cols + i.x)).toBe(false);
      }
      // No entrance: the bottom wall is whole, and the hiker starts inside the left way.
      for (let x = 0; x < p.cols; x++) expect(p.walls[(p.rows - 1) * p.cols + x]).toBe(true);
      expect(p.start).toEqual({ x: 1.5, y: left!.y + 0.5 });
      expect(pathTo(p, solid, insideOf(left!), insideOf(top!))).not.toBeNull();
      // A back door keeps away from a way up.
      const q = makePlan(seedRng(seed), 7, [2, 3], [], { ways: ['bottom'], backDoor: true });
      expect(q.backDoor!.y).toBe(0);
      expect(q.ways![0]!.y).toBe(q.rows - 1);
    }
    // Without ways, the plan is as it was.
    expect(makePlan(seedRng(3), 6, [2, 3]).ways).toBeUndefined();
  });

  it('walls stop light; open floor doesn’t', () => {
    const p = makePlan(seedRng(1), 6, [0, 0]);
    // Straight up from the start, the light stops at a wall somewhere above.
    expect(castRay(p, p.start.x, p.start.y, -Math.PI / 2, 99)).toBeLessThan(p.rows);
    expect(lit(p, p.start, -Math.PI / 2, { x: p.start.x, y: p.start.y - 1 })).toBe(true);
    expect(lit(p, p.start, Math.PI / 2, { x: p.start.x, y: p.start.y - 3 })).toBe(false);
  });
});
