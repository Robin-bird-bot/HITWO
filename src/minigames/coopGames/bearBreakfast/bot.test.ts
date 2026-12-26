/** Bear Breakfast's bots (98-new-games.md, sections 7.6 and 12). */
import { describe, expect, it } from 'vitest';
import { SLOW_TESTS } from '../../../test/slow';
import { TIERS, type Tier } from '../../types';
import { playOut } from '../playOut.testing';
import { breakfastBot, BREAKFAST_JOBS, kitchenPlan } from './bot';
import { BREAKFAST_RULES, newBreakfast, passed } from './logic';

const SEEDS = Array.from({ length: SLOW_TESTS ? 40 : 3 }, (_, i) => i * 7 + 1);
const play = (tier: Tier, players: number, seed: number, bots = players) =>
  playOut(
    newBreakfast(tier, players, seed),
    BREAKFAST_RULES,
    Array.from({ length: players }, (_, i) => (i < bots ? breakfastBot : null)),
    { seed },
  );

describe('Bear Breakfast’s bots', () => {
  it('two pass Tier III with a tenth of the time to spare', () => {
    for (const seed of SEEDS) {
      const s = play(3, 2, seed);
      expect(passed(s), `seed ${seed}`).toBe(true);
      expect(s.left / s.total).toBeGreaterThan(0.1);
    }
  });

  it.each([2, 3, 4])('%i pass every tier up to IV', (players) => {
    for (const tier of TIERS.filter((t) => t < 5))
      for (const seed of SEEDS)
        expect(passed(play(tier, players, seed)), `${tier}/${seed}`).toBe(true);
  });

  it('most of Tier V too', () => {
    const won = SEEDS.filter((seed) => passed(play(5, 2, seed))).length;
    expect(won).toBeGreaterThanOrEqual(Math.floor(SEEDS.length * 0.66));
    for (const seed of SEEDS) expect(passed(play(5, 4, seed)), `4/${seed}`).toBe(true);
  });

  it('one still passes Tiers I and II when the other’s gone', () => {
    for (const tier of [1, 2] as const)
      for (const seed of SEEDS)
        expect(passed(play(tier, 2, seed, 1)), `${tier}/${seed}`).toBe(true);
  });

  it('never sends two to do one thing', () => {
    const start = newBreakfast(3, 4, 5);
    playOut(
      start,
      BREAKFAST_RULES,
      Array.from({ length: 4 }, () => breakfastBot),
      {
        most: 60,
        each: (s) => {
          const fetching = kitchenPlan(s, [true, true, true, true]).filter((c) => c?.use);
          expect(new Set(fetching.map((c) => c!.station)).size).toBe(fetching.length);
          return s;
        },
      },
    );
  });

  it('a job for each place', () => {
    expect(BREAKFAST_JOBS).toEqual(['FETCH AND CHOP', 'COOK AND SERVE', 'WASH AND PLATE', 'FETCH']);
  });
});
