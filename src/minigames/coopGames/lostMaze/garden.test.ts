import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { samples } from '../../../test/slow';
import type { Tier } from '../../types';
import { distances, isPath } from '../grid';
import { makeGarden, stepsApart } from './garden';

const LM = BALANCE.coopGames.lostMaze;
const TIERS: Tier[] = [1, 2, 3, 4, 5];
const SEEDS = samples(
  Array.from({ length: 60 }, (_, i) => i * 131 + 7),
  8,
);

describe('Lost in the Maze’s garden (89-co-op-games.md, section 7)', () => {
  it.each(TIERS)(
    'Tier %i: every path can be reached, with a gate each and five landmarks',
    (tier) => {
      const size = 2 * LM.tiers[tier].cells + 1;
      for (const seed of SEEDS)
        for (const players of [2, 3, 4]) {
          const m = makeGarden(tier, players, seed);
          expect([m.w, m.h, m.rows.length]).toEqual([size, size, size]);
          const dist = distances(m, [m.gates[0]!]);
          for (let y = 0; y < size; y++)
            for (let x = 0; x < size; x++)
              if (isPath(m, x, y)) expect(Number.isFinite(dist[y]![x]!), `${x},${y}`).toBe(true);
          expect(m.gates).toHaveLength(players);
          expect(new Set(m.gates.map((g) => `${g.x},${g.y}`)).size).toBe(players);
          expect(m.marks.map((k) => k.kind).sort()).toEqual([
            'bench',
            'bench',
            'lamp',
            'statue',
            'sundial',
          ]);
          for (const k of m.marks) expect(isPath(m, k.x, k.y)).toBe(true);
          expect(isPath(m, m.fountain.x, m.fountain.y)).toBe(false);
        }
    },
    60_000,
  );

  it('the first two players start across the garden from each other, a good way apart', () => {
    for (const tier of TIERS)
      for (const seed of SEEDS) {
        const m = makeGarden(tier, 2, seed);
        const [a, b] = m.gates as [{ x: number; y: number }, { x: number; y: number }];
        expect(Math.abs(a.x - b.x) + Math.abs(a.y - b.y)).toBeGreaterThan(m.w);
        // The odd garden comes a little short of the tier's own distance.
        expect(stepsApart(m)).toBeGreaterThan(LM.tiers[tier].apart[0] * 0.7);
      }
  }, 60_000);

  it('the same seed makes the same garden', () => {
    expect(makeGarden(4, 3, 99)).toEqual(makeGarden(4, 3, 99));
    expect(makeGarden(4, 3, 99).rows).not.toEqual(makeGarden(4, 3, 100).rows);
  });
});
