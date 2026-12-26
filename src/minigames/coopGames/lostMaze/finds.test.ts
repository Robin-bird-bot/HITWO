import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { samples } from '../../../test/slow';
import type { Tier } from '../../types';
import { distances, isPath } from '../grid';
import { samePlace } from '../walk';
import { wildFor } from './finds';
import { newLost } from './logic';

const LM = BALANCE.coopGames.lostMaze;
const TIERS: Tier[] = [1, 2, 3, 4, 5];
const SEEDS = samples(
  Array.from({ length: 40 }, (_, i) => i * 131 + 7),
  6,
);

describe('what’s lost in the maze (97-co-op-changes.md, section 9)', () => {
  it('one wild one, and two with four players', () => {
    expect([2, 3, 4].map(wildFor)).toEqual([1, 1, 2]);
    expect(TIERS.map((t) => LM.tiers[t].finds)).toEqual([1, 1, 2, 2, 2]);
  });

  it.each(TIERS)('Tier %i: everyone’s own and the wild ones, each on a path of its own', (tier) => {
    for (const seed of SEEDS)
      for (const players of [2, 3, 4]) {
        const { map, finds } = newLost(tier, players, seed);
        for (let i = 0; i < players; i++)
          expect(finds.filter((f) => f.of === i)).toHaveLength(LM.tiers[tier].finds);
        expect(finds.filter((f) => f.of === null)).toHaveLength(wildFor(players));
        expect(new Set(finds.map((f) => `${f.x},${f.y}`)).size).toBe(finds.length);
        for (const f of finds) {
          expect(isPath(map, f.x, f.y)).toBe(true);
          expect(map.marks.some((k) => samePlace(k, f))).toBe(false);
          expect(map.gates.some((k) => samePlace(k, f))).toBe(false);
          expect(f.by).toBeNull();
        }
      }
  });

  it('a hiker’s own are away from their gate', () => {
    const steps: number[] = [];
    for (const tier of TIERS)
      for (const seed of SEEDS) {
        const { map, finds } = newLost(tier, 2, seed);
        for (const f of finds)
          if (f.of !== null) steps.push(distances(map, [map.gates[f.of]!])[f.y]![f.x]!);
      }
    // The odd small maze has to loosen it.
    const far = steps.filter((n) => n >= LM.finds.fromGate).length;
    expect(far / steps.length).toBeGreaterThan(0.9);
    expect(Math.min(...steps)).toBeGreaterThan(3);
  });

  it('the same seed loses the same things', () => {
    expect(newLost(4, 3, 99).finds).toEqual(newLost(4, 3, 99).finds);
    expect(newLost(4, 3, 99).finds).not.toEqual(newLost(4, 3, 100).finds);
  });
});
