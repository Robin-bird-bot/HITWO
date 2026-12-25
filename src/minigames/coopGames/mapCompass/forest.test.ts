import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { samples } from '../../../test/slow';
import type { Tier } from '../../types';
import { along, lengthOf, makeForest, pointAt, type Trail } from './forest';

const MC = BALANCE.coopGames.mapCompass;
const TIERS: Tier[] = [1, 2, 3, 4, 5];
const ALL = Array.from({ length: 60 }, (_, i) => i * 977 + 11);
const apart = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

describe('the forest’s sums', () => {
  const trail: Trail = [
    { x: 1.5, y: 1.5 },
    { x: 5.5, y: 1.5 },
    { x: 5.5, y: 4.5 },
  ];
  it('says how far off a trail somewhere is, and how far along', () => {
    expect(along(trail, { x: 3.5, y: 2.5 })).toEqual({ off: 1, at: 2 });
    expect(along(trail, { x: 5, y: 4 })).toEqual({ off: 0.5, at: 6.5 });
    expect(lengthOf(trail)).toBe(7);
    expect(pointAt(trail, 5)).toEqual({ x: 5.5, y: 2.5 });
    expect(pointAt(trail, 99)).toEqual({ x: 5.5, y: 4.5 });
  });
});

describe.each(TIERS)('a Tier %s forest (89-co-op-games.md, section 8.1)', (tier) => {
  const T = MC.tiers[tier];
  const seeds = samples(ALL, 8);

  it.each([1, 2])('has its trail, turns and landmarks, for %s walking', (walkers) => {
    for (const seed of seeds) {
      const f = makeForest(tier, walkers, seed);
      expect(f).toEqual(makeForest(tier, walkers, seed));
      expect(f.trails).toHaveLength(walkers);
      // Ten kinds, none twice but the pond.
      const most = 10 + (tier >= 4 ? 1 : 0);
      expect(f.marks).toHaveLength(Math.min(most, T.marks + (walkers > 1 ? MC.moreMarks : 0)));
      for (const trail of f.trails) {
        expect(trail).toHaveLength(T.turns + 2);
        const n = lengthOf(trail);
        expect(n).toBeGreaterThanOrEqual(T.tiles[0]);
        expect(n).toBeLessThanOrEqual(T.tiles[1]);
        for (const p of trail) {
          expect(p.x > 1 && p.x < f.w - 1 && p.y > 1 && p.y < f.h - 1).toBe(true);
        }
        // Every corner has a landmark in sight to turn by.
        for (const p of trail.slice(1, -1))
          expect(Math.min(...f.marks.map((m) => apart(m, p)))).toBeLessThan(4);
      }
    }
  });

  it('keeps the landmarks apart, off the trails, and out from under the compass', () => {
    for (const seed of seeds) {
      const f = makeForest(tier, 2, seed);
      f.marks.forEach((m, i) => {
        for (const o of f.marks.slice(i + 1)) expect(apart(m, o)).toBeGreaterThan(2);
        for (const trail of f.trails) expect(along(trail, m).off).toBeGreaterThan(0.9);
        expect(m.x > f.w - 2.8 && m.y > f.h - 2.5).toBe(false);
      });
    }
  });

  it('has only one split pine, two pines from Tier III, and two ponds from Tier IV', () => {
    for (const seed of seeds) {
      const kinds = makeForest(tier, 1, seed).marks.map((m) => m.kind);
      const count = (k: string) => kinds.filter((o) => o === k).length;
      if (tier >= 3) expect([count('split'), count('pine')]).toEqual([1, 1]);
      else expect(count('split') + count('pine')).toBeLessThanOrEqual(1);
      expect(count('pond')).toBe(tier >= 4 ? 2 : Math.min(1, count('pond')));
      const rest = kinds.filter((k) => k !== 'pond');
      expect(new Set(rest).size).toBe(rest.length);
    }
  });
});
