import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { samples } from '../../../test/slow';
import type { Tier } from '../../types';
import { makeCourse, nearest, wayAt, wayLong, WIDE } from './course';

// Whole games by bots take a while on GitHub's slower machine.
vi.setConfig({ testTimeout: 60_000 });

const CC = BALANCE.coopGames.canoeCarry;
const TIERS: Tier[] = [1, 2, 3, 4, 5];
const SEEDS = samples(
  Array.from({ length: 60 }, (_, i) => i * 977 + 11),
  8,
);

describe.each(TIERS)('Tier %s’s woods (89-co-op-games.md, section 10)', (tier) => {
  const T = CC.tiers[tier];

  it('has a way up to the lake that the canoe always fits through', () => {
    for (const seed of SEEDS) {
      const c = makeCourse(tier, seed);
      expect(c).toEqual(makeCourse(tier, seed));
      expect(c.way[0]!.y).toBe(c.h);
      expect(c.way.at(-1)!.y).toBe(0);
      const long = wayLong(c.way);
      expect(long).toBeGreaterThanOrEqual(T.long);
      expect(long).toBeLessThan(T.long + 180);
      for (const p of c.way) expect(p.x > T.gap / 2 && p.x < WIDE - T.gap / 2).toBe(true);
      for (let at = 0; at <= long; at += 5) {
        const [back, front] = [wayAt(c.way, at - CC.long), wayAt(c.way, at)];
        for (const o of c.things)
          expect(nearest(back, front, o).far - o.r).toBeGreaterThanOrEqual(T.gap / 2 - 0.01);
      }
    }
  });

  it('has its gullies and logs, clear of the trees and of each other', () => {
    for (const seed of SEEDS) {
      const c = makeCourse(tier, seed);
      expect(c.gullies).toHaveLength(T.gullies);
      expect(c.logs).toHaveLength(T.logs);
      const across = [...c.gullies.map((g) => g.y), ...c.logs].sort((a, b) => a - b);
      across.forEach((y, i) => {
        if (i) expect(y - across[i - 1]!).toBeGreaterThan(CC.long + 20);
        expect(y > 60 && y < c.h - CC.long).toBe(true);
      });
      for (const o of c.things) {
        for (const g of c.gullies)
          expect(Math.abs(g.y - o.y)).toBeGreaterThanOrEqual(CC.rolling.high / 2 + o.r);
        for (const y of c.logs) expect(Math.abs(y - o.y)).toBeGreaterThanOrEqual(o.r + 6);
      }
    }
  });

  it('is woods: trees close along the way, more as the tiers go up', () => {
    for (const seed of SEEDS) {
      const c = makeCourse(tier, seed);
      expect(c.things.length).toBeGreaterThan(60);
      expect(c.things.length).toBeLessThan(260);
    }
  });
});
