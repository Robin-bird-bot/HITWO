import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import {
  DIRS,
  MAZES,
  distances,
  isPath,
  parseMaze,
  pickMaze,
  step,
  xOf,
  yOf,
  type Maze,
} from './mazes';

const BP = BALANCE.minigames.berryPatch;

/** Every maze, and its mirror. */
const ALL: Maze[] = MAZES.flatMap((m) => [parseMaze(m.id, m.rows), parseMaze(m.id, m.rows, true)]);
const label = (m: Maze) => `${m.id}${m.mirrored ? ' (mirrored)' : ''}`;

const walkable = (m: Maze): number[] =>
  m.ground.flatMap((_, k) => (isPath(m, xOf(m, k), yOf(m, k)) ? [k] : []));

describe('Berry Patch’s mazes', () => {
  it(`there are [${BP.mazes}], made by hand, each 25 × 13 with 4 honey pots, a start, and a 3-tile den with its way out`, () => {
    expect(MAZES.length).toBe(BP.mazes);
    for (const m of ALL) {
      expect([m.cols, m.rows], label(m)).toEqual([25, 13]);
      for (const r of MAZES.find((x) => x.id === m.id)!.rows) expect(r.length).toBe(25);
      expect(m.honey.length).toBe(4);
      expect(m.den.length).toBe(3);
      expect(m.start).toBeGreaterThanOrEqual(0);
      expect(m.door).toBeGreaterThanOrEqual(0);
      // The den's first tile is the one next to the way out.
      expect(
        Math.abs(xOf(m, m.den[0]!) - xOf(m, m.door)) + Math.abs(yOf(m, m.den[0]!) - yOf(m, m.door)),
      ).toBe(1);
      // The den is in the middle of the patch.
      expect(yOf(m, m.den[1]!)).toBe(6);
      expect(xOf(m, m.den[1]!)).toBe(12);
    }
  });

  it.each(ALL.map((m) => [label(m), m] as const))(
    '%s: connected, no dead ends, the start and the den’s way out reachable',
    (_, m) => {
      const paths = walkable(m);
      for (const k of paths) {
        const exits = [0, 1, 2, 3].filter((d) => step(m, k, d) >= 0).length;
        expect(exits, `${xOf(m, k)},${yOf(m, k)}`).toBeGreaterThanOrEqual(2);
      }
      const dist = distances(m, m.start);
      expect(paths.filter((k) => dist[k]! < 0)).toEqual([]);
      expect(dist[m.door]).toBeGreaterThan(0);
      // The bears get from the den to the way out.
      expect(distances(m, m.door, true)[m.den[2]!]).toBe(3);
      // The edge is all hedge or creek.
      for (let x = 0; x < m.cols; x++)
        expect(isPath(m, x, 0) || isPath(m, x, m.rows - 1)).toBe(false);
      for (let y = 0; y < m.rows; y++)
        expect(isPath(m, 0, y) || isPath(m, m.cols - 1, y)).toBe(false);
    },
  );

  it('some have a creek, crossed only at its log bridges; every one has tall grass', () => {
    const creeks = ALL.filter((m) => m.ground.includes('creek'));
    expect(creeks.length).toBeGreaterThanOrEqual(4);
    expect(creeks.length).toBeLessThan(ALL.length);
    for (const m of ALL)
      expect(m.ground.filter((g) => g === 'grass').length).toBeGreaterThanOrEqual(4);
    for (const m of creeks) {
      const bridges = m.ground.flatMap((g, k) => (g === 'bridge' ? [k] : []));
      expect(bridges.length, label(m)).toBeGreaterThanOrEqual(2);
      // The creek is a wall.
      m.ground.forEach((g, k) => {
        if (g === 'creek') expect(isPath(m, xOf(m, k), yOf(m, k))).toBe(false);
      });
      for (const b of bridges) {
        const x = xOf(m, b);
        const y = yOf(m, b);
        const creek = (dx: number, dy: number) => m.ground[(y + dy) * m.cols + x + dx] === 'creek';
        // Creek on two opposite sides, the path on the other two.
        const across =
          creek(0, -1) && creek(0, 1) ? [1, 3] : creek(-1, 0) && creek(1, 0) ? [0, 2] : [];
        expect(across.length, `${label(m)} ${x},${y}`).toBe(2);
        const [a, c] = across.map((d) => step(m, b, d));
        expect(a! >= 0 && c! >= 0).toBe(true);
        // With the bridges out, the banks don't meet.
        const out: Maze = {
          ...m,
          ground: m.ground.map((g) => (g === 'bridge' ? 'creek' : g)),
        };
        expect(distances(out, a!)[c!]).toBe(-1);
      }
    }
  });

  it('picked by seed, and sometimes mirrored', () => {
    const a = pickMaze(seedRng(7));
    const b = pickMaze(seedRng(7));
    expect([a.id, a.mirrored]).toEqual([b.id, b.mirrored]);
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const m = pickMaze(seedRng(seed));
      seen.add(`${m.id}:${m.mirrored}`);
    }
    expect(seen.size).toBe(MAZES.length * 2);
    expect(pickMaze(seedRng(3), 'rings').id).toBe('rings');
  });

  it('a mirrored maze is the same maze flipped left to right', () => {
    for (const { id, rows } of MAZES) {
      const m = parseMaze(id, rows);
      const f = parseMaze(id, rows, true);
      for (let y = 0; y < m.rows; y++)
        for (let x = 0; x < m.cols; x++)
          expect(f.ground[y * m.cols + m.cols - 1 - x]).toBe(m.ground[y * m.cols + x]);
      expect(xOf(f, f.start)).toBe(m.cols - 1 - xOf(m, m.start));
    }
  });

  it('a step goes one tile each way', () => {
    const m = ALL[0]!;
    const k = m.start;
    for (let d = 0; d < 4; d++) {
      const n = step(m, k, d);
      if (n >= 0) expect([xOf(m, n) - xOf(m, k), yOf(m, n) - yOf(m, k)]).toEqual([...DIRS[d]!]);
    }
  });
});
