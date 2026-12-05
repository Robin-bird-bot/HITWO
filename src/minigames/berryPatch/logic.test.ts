import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { berryPatchBot } from './bot';
import { eaten, newBerryPatch, result, steer, tick } from './logic';
import { DIRS, isPath, makeMaze } from './maze';

const BP = BALANCE.minigames.berryPatch;

describe('Berry Patch', () => {
  it('the maze is mirrored, has no dead ends, and every path cell is reachable', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const m = makeMaze(seedRng(seed), BP.cols, BP.rows);
      const paths: number[] = [];
      for (let y = 0; y < m.rows; y++)
        for (let x = 0; x < m.cols; x++) {
          expect(isPath(m, x, y)).toBe(isPath(m, m.cols - 1 - x, y));
          if (!isPath(m, x, y)) continue;
          paths.push(y * m.cols + x);
          const exits = DIRS.filter(([dx, dy]) => isPath(m, x + dx, y + dy)).length;
          if (!m.den.some(([dx, dy]) => dx === x && dy === y))
            expect(exits).toBeGreaterThanOrEqual(2);
        }
      const seen = new Set([m.start[1] * m.cols + m.start[0]]);
      const q = [...seen];
      while (q.length) {
        const k = q.shift()!;
        for (const [dx, dy] of DIRS) {
          const x = (k % m.cols) + dx;
          const y = Math.floor(k / m.cols) + dy;
          const nk = y * m.cols + x;
          if (isPath(m, x, y) && !seen.has(nk)) {
            seen.add(nk);
            q.push(nk);
          }
        }
      }
      expect(seen.size).toBe(paths.length);
    }
  });

  it('walking eats berries', () => {
    let s = newBerryPatch({ tier: 1 }, ['a'], 1);
    s = { ...s, bears: [] };
    s = steer(s, 0);
    for (let i = 0; i < 60; i++) s = tick(steer(s, (i % 2 ? 1 : 3) as 1 | 3), 1 / 30);
    expect(eaten(s)).toBeGreaterThan(0);
  });

  it('a caught hiker fails and the next takes over; all caught, all fail', () => {
    let s = newBerryPatch({ tier: 1 }, ['a', 'b'], 1);
    for (let i = 0; i < 2; i++) {
      const h = s.hiker;
      s = { ...s, bears: [{ x: h.x, y: h.y, dir: null, k: 0, home: [1, 1], denUntil: 0 }] };
      s = tick(s, 0.01);
      for (let j = 0; j < 100 && !s.over && s.turns.handoff > 0; j++) s = tick(s, 0.05);
    }
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual([]);
  });

  it('the demo bot clears the patch at Tier I', () => {
    let wins = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let s = newBerryPatch({ tier: 1 }, ['a', 'b', 'c'], seed);
      for (let i = 0; i < 30 * 400 && !s.over; i++) {
        const d = berryPatchBot(s);
        if (d !== null) s = steer(s, d);
        s = tick(s, 1 / 30);
      }
      if (s.won) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(4);
  });
});
