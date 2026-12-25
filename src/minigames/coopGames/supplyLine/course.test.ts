import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { samples } from '../../../test/slow';
import type { Tier } from '../../types';
import { apartSq, makeCourse, reach, spotAlong, type Course } from './course';
import { fits, newSupply, SUPPLY_RULES, supplyOn } from './logic';

const SL = BALANCE.coopGames.supplyLine;
const TIERS: readonly Tier[] = [1, 2, 3, 4, 5];
const seeds = samples(
  Array.from({ length: 150 }, (_, i) => i * 7919 + 3),
  12,
);

describe('Supply Line’s courses (89-co-op-games.md, section 6)', () => {
  for (const tier of TIERS) {
    const t = SL.tiers[tier];
    const all = seeds.map((seed) => makeCourse(tier, seed));

    it(`Tier ${tier}: as long as the spec says, in one piece, and never into itself`, () => {
      for (const c of all) {
        const total = c.legs.reduce((sum, l) => sum + l.len, 0);
        expect(total).toBeCloseTo(t.m * SL.perM, 6);
        c.legs.forEach((l, i) => {
          const next = c.legs[i + 1];
          if (next) expect([next.x0, next.y0]).toEqual([l.x1, l.y1]);
          // Along each leg, only it and its neighbours are open there.
          for (let d = 0; d <= l.len; d += 8) {
            const p = spotAlong(c.legs, l.at + d);
            c.legs.forEach((o, k) => {
              if (Math.abs(k - i) > 1)
                expect(Math.sqrt(apartSq(o, p.x, p.y))).toBeGreaterThan(o.r + l.r);
            });
          }
        });
        const west = c.legs.filter((l) => l.x1 < l.x0 - 1 && l.y1 === l.y0).length;
        expect(tier === 5 ? west >= 2 : west === 0).toBe(true);
        expect(c.legs.at(-1)!.y0).toBe(c.legs.at(-1)!.y1);
      }
    });

    it(`Tier ${tier}: the posts are about 80 m apart, and only its own things are in the way`, () => {
      for (const c of all) {
        expect(c.posts[0]).toEqual({ x: 0, y: 0, at: 0 });
        c.posts.slice(1).forEach((p, i) => {
          const m = (p.at - c.posts[i]!.at) / SL.perM;
          expect(m).toBeGreaterThan(65);
          expect(m).toBeLessThan(95);
        });
        expect(c.things.length).toBeGreaterThan(1);
        for (const o of c.things) expect(t.things).toContain(o.k);
      }
    });

    it(`Tier ${tier}: every clock can be reached, and past the first tiers they take steering for`, () => {
      for (const c of all) {
        expect(c.clocks.length).toBe(t.clocks);
        for (const p of c.clocks) {
          const s = { ...on(c, tier), ...legAt(c, p) };
          // Somewhere the basket fits is near enough to take it, and the middle isn't.
          const near = [-9, -6, -3, 0, 3, 6, 9].flatMap((dx) =>
            [-9, -6, -3, 0, 3, 6, 9].map((dy) => fits(s, p.x + dx, p.y + dy)),
          );
          expect(near.some(Boolean)).toBe(true);
          const mid = Math.sqrt(Math.min(...c.legs.map((l) => apartSq(l, p.x, p.y))));
          expect(mid).toBeGreaterThan(SL.half + 5);
        }
      }
    });

    it(`Tier ${tier}: there's a way past every branch`, () => {
      for (const c of all)
        for (const o of c.things) {
          if (o.k !== 'branch') continue;
          const b = reach(o);
          const mid = { x: b.x + b.w / 2, y: b.y + b.h / 2 };
          const s = { ...on(c, tier), ...legAt(c, mid) };
          const l = c.legs[s.leg]!;
          const across = l.y0 === l.y1;
          const gaps = Array.from({ length: 2 * l.r }, (_, i) => i - l.r).filter((d) =>
            across ? fits(s, mid.x, l.y0 + d) : fits(s, l.x0 + d, mid.y),
          );
          expect(gaps.length).toBeGreaterThan(6);
        }
    });
  }

  it('the same seed gives the same course', () => {
    expect(makeCourse(5, 42)).toEqual(makeCourse(5, 42));
    expect(JSON.parse(JSON.stringify(newSupply(5, 3, 42)))).toEqual(newSupply(5, 3, 42));
    expect(SUPPLY_RULES.sec).toBeCloseTo(1 / 60);
  });
});

const on = (c: Course, tier: Tier) => supplyOn(c, tier, 2, 60);
/** The leg nearest this spot. */
const legAt = (c: Course, p: { x: number; y: number }) => {
  const d = c.legs.map((l) => apartSq(l, p.x, p.y));
  return { leg: d.indexOf(Math.min(...d)) };
};
