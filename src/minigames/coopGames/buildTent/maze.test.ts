/** Build-a-Tent's mazes (89-co-op-games.md, section 4.3). */
import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { SLOW_TESTS } from '../../../test/slow';
import { TIERS } from '../../types';
import { distances, isPath } from '../grid';
import { gateFor, makeMaze, mazeSec, offRange, pieceCount, reachOf, wayToCamp } from './maze';

// Whole games by bots take a while on GitHub's slower machine.
vi.setConfig({ testTimeout: 60_000 });

const BT = BALANCE.coopGames.buildTent;
/** What each tier's clock runs to with 2 players (section 4.2). */
const SECS = { 1: [45, 45], 2: [45, 65], 3: [50, 75], 4: [80, 115], 5: [110, 155] } as const;

describe('the maze', () => {
  for (const tier of TIERS)
    it(`Tier ${tier}: every piece can be fetched, and the walking suits the tier`, () => {
      for (const players of [2, 3, 4])
        for (let n = 0; n < (SLOW_TESTS ? 25 : 8); n++) {
          const m = makeMaze(tier, players, 300 + n * 7);
          const dist = distances(m, [m.camp]);
          const far = (p: { x: number; y: number }) => dist[p.y]![p.x]!;
          expect(m.rows.join('').length).toBe(m.w * m.h);
          expect(m.pieces).toHaveLength(pieceCount(tier, players));
          expect(m.gates).toHaveLength(BT.tiers[tier].gates);
          expect(offRange(tier, m)).toBe(0);
          const [least, most] = SECS[tier];
          expect(mazeSec(tier, m)).toBeGreaterThanOrEqual(least);
          expect(mazeSec(tier, m)).toBeLessThanOrEqual(most);
          expect(!!m.raccoon).toBe(tier === 5);
          // Each piece is on its own tile, and no way to one goes through two gates.
          expect(new Set(m.pieces.map((p) => `${p.x},${p.y}`)).size).toBe(m.pieces.length);
          for (const p of m.pieces) {
            expect(far(p)).toBeGreaterThan(0);
            const way = wayToCamp(m, dist, p);
            const on = m.gates.filter((g) => way.some((q) => q.x === g.x && q.y === g.y));
            expect(on.length).toBeLessThanOrEqual(1);
          }
          // Every gate keeps something in, and everyone can reach its button with every gate shut.
          const shut = distances(m, [m.camp], (x, y) =>
            m.gates.some((g) => g.x === x && g.y === y),
          );
          const reach = reachOf(m);
          for (const [k, g] of m.gates.entries()) {
            expect(m.pieces.some((p) => gateFor(reach, p) === k)).toBe(true);
            expect(isPath(m, g.x, g.y) && isPath(m, g.bx, g.by)).toBe(true);
            expect(shut[g.by]![g.bx]!).toBeGreaterThan(0);
            expect(m.pieces.some((p) => p.x === g.bx && p.y === g.by)).toBe(false);
          }
          expect(new Set(m.gates.map((g) => `${g.bx},${g.by}`)).size).toBe(m.gates.length);
        }
    }, 60_000);

  it('is the same for the same seed', () => {
    expect(makeMaze(4, 2, 77)).toEqual(makeMaze(4, 2, 77));
    expect(makeMaze(4, 2, 77)).not.toEqual(makeMaze(4, 2, 78));
  });
});
