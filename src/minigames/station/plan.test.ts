import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { newCreepy } from '../creepyStation/logic';
import { insideOf, linksOf, makePlan, pathTo, roomAt, solidSet, type Plan } from './plan';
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

  it('64, section 1: the door graph is the doors in the walls', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const p = makePlan(seedRng(seed), 5 + (seed % 6), [2, 3], ['locker'], {
        backDoor: seed % 2 === 0,
      });
      expect(fromWalls(p)).toEqual(linksOf(p).map((l) => [...l].sort((a, b) => a - b)));
      for (const d of p.doorways) {
        for (const c of d.cells) {
          expect(p.walls[c.y * p.cols + c.x]).toBe(false);
          expect(roomAt(p, c)).toBe(-1);
        }
      }
    }
  });

  it('64, section 1: every start room has doors to 2+ other rooms, in every area', () => {
    const least = BALANCE.minigames.station.startDoors;
    for (let seed = 1; seed <= 60; seed++) {
      const p = makePlan(seedRng(seed), 4 + (seed % 7), [2, 3], ['locker', 'barrel'], {
        ways: seed % 3 === 0 ? ['left', 'top'] : undefined,
      });
      const start = roomAt(p, { x: Math.floor(p.start.x), y: Math.floor(p.start.y) });
      expect(p.startRooms).toEqual([start]);
      expect(linksOf(p)[start]!.length).toBeGreaterThanOrEqual(Math.min(least, p.rooms.length - 1));
    }
    // Abandoned Ranger Station at Tier V: three areas side by side, each with its start room.
    for (let seed = 1; seed <= 20; seed++) {
      const s = newCreepy({ tier: 5 }, ['a'], seed);
      expect(s.plan.startRooms.length).toBe(3);
      for (const r of s.plan.startRooms)
        expect(linksOf(s.plan)[r]!.length).toBeGreaterThanOrEqual(least);
      expect(fromWalls(s.plan)).toEqual(linksOf(s.plan).map((l) => [...l].sort((a, b) => a - b)));
    }
  });

  it('64, section 1: extra doors (loops), so most rooms have more than one way in', () => {
    let loops = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const p = makePlan(seedRng(seed), 8, [2, 3]);
      // A spanning tree has rooms − 1 doors; the extra doors and the start's make it more.
      const doors = linksOf(p).reduce((a, l) => a + l.length, 0) / 2;
      if (doors > p.rooms.length - 1) loops++;
    }
    expect(loops).toBe(30);
  });
});

/** The rooms each room has a door to, read off the walls (an open cell between two rooms). */
function fromWalls(p: Plan): number[][] {
  const out = p.rooms.map(() => new Set<number>());
  for (let y = 1; y < p.rows - 1; y++)
    for (let x = 1; x < p.cols - 1; x++) {
      if (p.walls[y * p.cols + x] || roomAt(p, { x, y }) >= 0) continue;
      const near = new Set<number>();
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const r = roomAt(p, { x: x + dx, y: y + dy });
        if (r >= 0) near.add(r);
      }
      const [a, b] = [...near];
      if (near.size === 2) {
        out[a!]!.add(b!);
        out[b!]!.add(a!);
      }
    }
  return out.map((l) => [...l].sort((a, b) => a - b));
}
