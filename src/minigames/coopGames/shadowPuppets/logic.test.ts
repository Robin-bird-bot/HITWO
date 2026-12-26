import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { samples } from '../../../test/slow';
import { TIERS } from '../../types';
import { playOut } from '../playOut.testing';
import { shadowBot, sharedOut } from './bot';
import {
  differ,
  handsFor,
  madeSoFar,
  makesIt,
  newShadow,
  notYet,
  ownSpots,
  passed,
  SHADOW_RULES,
  shapesFor,
  showsOf,
  targetNow,
  WALL,
  wallOf,
  type ShadowState,
} from './logic';
import { HAND_SHAPES, sameShadow, shadowOf, type HandShape, type Turn } from './shapes';

// Whole games by bots take a while on GitHub's slower machine.
vi.setConfig({ testTimeout: 60_000 });

const SP = BALANCE.coopGames.shadowPuppets;
const { step, act, sec } = SHADOW_RULES;
const run = (s: ShadowState, time: number): ShadowState => {
  for (let k = 0; k < Math.round(time / sec); k++) s = step(s, sec);
  return s;
};
/** One hand put right: turned as it should be, then picked. */
const right = (s: ShadowState, i: number): ShadowState => {
  const t = targetNow(s);
  const { place, hand } = t.spots[i]!;
  const want = t.parts[i]!;
  for (let k = 0; k < want.turn; k++) s = act(s, { k: 'turn', hand }, place);
  return act(s, { k: 'pick', hand, shape: want.shape }, place);
};
const allRight = (s: ShadowState): ShadowState => {
  const count = targetNow(s).parts.length;
  for (let i = 0; i < count; i++) s = right(s, i);
  return s;
};
/** Two players holding these, on a target made of those. */
const holding = (
  target: readonly (readonly [HandShape, Turn])[],
  held: readonly (readonly [HandShape, Turn])[],
): ShadowState => {
  const s = newShadow(4, 2, 1);
  const parts = target.map(([shape, turn]) => ({ shape, turn }));
  const hands = held.map(([shape, turn]) => ({ shape, turn }));
  return {
    ...s,
    targets: [{ ...s.targets[0]!, parts }],
    hands: [hands.slice(0, 2), hands.slice(2)],
  };
};

describe('Shadow Puppets: hand shapes (section 9)', () => {
  it('are eight that never look alike, however they’re turned', () => {
    expect(HAND_SHAPES).toHaveLength(8);
    const ways = HAND_SHAPES.flatMap((shape) =>
      ([0, 1, 2, 3] as const).map((turn) => ({ shape, turn })),
    );
    for (const a of ways)
      for (const b of ways) if (a.shape !== b.shape) expect(sameShadow(a, b)).toBe(false);
    expect(sameShadow({ shape: 'disc', turn: 0 }, { shape: 'disc', turn: 1 })).toBe(true);
    expect(sameShadow({ shape: 'wedge', turn: 0 }, { shape: 'wedge', turn: 1 })).toBe(false);
  });

  it('turn a quarter clockwise', () => {
    // The fan fills the lower left; turned once, the upper left.
    const middle = (turn: 0 | 1) => {
      const all = shadowOf({ shape: 'fan', turn }, 24);
      return [
        all.reduce((n, p) => n + p.x, 0) / all.length,
        all.reduce((n, p) => n + p.y, 0) / all.length,
      ];
    };
    const [x, y] = middle(0);
    const [tx, ty] = middle(1);
    expect([Math.sign(x!), Math.sign(y!)]).toEqual([-1, 1]);
    expect([Math.sign(tx!), Math.sign(ty!)]).toEqual([-1, -1]);
  });
});

describe('Shadow Puppets: the shapes to make (97, section 6)', () => {
  it('give each player one hand, or two from Tier III, six on the wall at most', () => {
    expect(handsFor(2, 4)).toEqual([1, 1, 1, 1]);
    expect(handsFor(3, 2)).toEqual([2, 2]);
    expect(handsFor(4, 3)).toEqual([2, 2, 2]);
    expect(handsFor(5, 4)).toEqual([2, 2, 1, 1]);
  });

  it('come from four hand shapes at Tier I, or six with four players, and eight from Tier II', () => {
    expect([2, 3, 4].map((n) => shapesFor(1, n).length)).toEqual([4, 4, 6]);
    for (const tier of [2, 3, 4, 5] as const) expect(shapesFor(tier, 4)).toEqual(HAND_SHAPES);
  });

  it('all fall on one spot; at Tier V, or with five hands or more, each a little off it', () => {
    expect(TIERS.map((t) => ownSpots(t, 2))).toEqual([false, false, false, false, true]);
    expect([2, 3, 4].map((n) => ownSpots(3, n))).toEqual([false, true, true]);
    expect([2, 3, 4].map((n) => ownSpots(2, n))).toEqual([false, false, false]);
  });

  const all = TIERS.flatMap((tier) =>
    [2, 3, 4].flatMap((n) => Array.from({ length: 12 }, (_, seed) => ({ tier, n, seed }))),
  );
  it('are at most [72] px wide, the same for the same seed, and every hand shows', () => {
    for (const { tier, n, seed } of samples(all, 60)) {
      const s = newShadow(tier, n, seed * 7);
      const T = SP.tiers[tier];
      expect(s.targets).toHaveLength(T.make);
      expect(newShadow(tier, n, seed * 7)).toEqual(s);
      const walls = s.targets.map((t) => wallOf(t, t.parts));
      s.targets.forEach((t, k) => {
        const hands = handsFor(tier, n);
        expect(t.spots.map((o) => [o.place, o.hand])).toEqual(
          hands.flatMap((many, place) => Array.from({ length: many }, (_, hand) => [place, hand])),
        );
        const xs = [...walls[k]!].map((c) => c % 1024);
        const ys = [...walls[k]!].map((c) => Math.floor(c / 1024));
        expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(72);
        expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(72);
        for (const o of t.spots) {
          const off = Math.hypot(o.x - WALL.x, o.y - WALL.y);
          if (!ownSpots(tier, n)) expect(off).toBe(0);
          else {
            expect(off).toBeGreaterThan(SP.off[0] - 1);
            expect(off).toBeLessThan(SP.off[1] + 1);
          }
        }
        // No hand hides under the others.
        for (const shows of showsOf(t)) expect(shows).toBeGreaterThanOrEqual(SP.shows);
        // No two in a game alike.
        for (let i = 0; i < k; i++) expect(differ(walls[i]!, walls[k]!)).toBeGreaterThan(SP.shows);
        for (const p of t.parts) expect(s.shapes).toContain(p.shape);
        const turned = t.parts.some((p) => !sameShadow(p, { ...p, turn: 0 }));
        expect(turned).toBe(T.turns);
      });
    }
  });

  it('Tier V’s spots come from the seed', () => {
    const spots = (seed: number) => newShadow(5, 2, seed).targets.map((t) => t.spots);
    expect(spots(3)).toEqual(spots(3));
    expect(spots(3)).not.toEqual(spots(4));
  });
});

describe('Shadow Puppets: right is the shape, not the hands (97, section 6)', () => {
  it('the same hands on other players make it too', () => {
    const target = [
      ['arch', 0],
      ['hook', 0],
      ['wedge', 0],
      ['bar', 1],
    ] as const;
    expect(makesIt(holding(target, target))).toBe(true);
    expect(makesIt(holding(target, [target[3], target[2], target[1], target[0]]))).toBe(true);
  });

  it('so do different hands that make the same shape', () => {
    // Two wedges and a step, or a wedge and two steps: the same shadow.
    const target = [
      ['wedge', 0],
      ['wedge', 1],
      ['step', 3],
      ['step', 3],
    ] as const;
    const other = [
      ['step', 3],
      ['wedge', 0],
      ['step', 2],
      ['wedge', 0],
    ] as const;
    expect(makesIt(holding(target, target))).toBe(true);
    expect(makesIt(holding(target, other))).toBe(true);
    // The game takes it, from the last hand picked.
    const s = holding(target, [other[0], other[1], other[2], ['bar', 0]]);
    expect(act(s, { k: 'pick', hand: 1, shape: 'wedge' }, 1).litAt).toBe(s.time);
  });

  it('one hand off, or one hand missing, isn’t it', () => {
    const target = [
      ['arch', 0],
      ['hook', 0],
      ['wedge', 0],
      ['bar', 1],
    ] as const;
    const off = holding(target, [target[0], target[1], target[2], ['bar', 0]]);
    expect(makesIt(off)).toBe(false);
    expect(notYet(off)).toBe(true);
    for (const seed of [1, 2, 3])
      for (const tier of TIERS) {
        const s = newShadow(tier, 2, seed);
        const t = targetNow(s);
        t.parts.forEach((_, i) => {
          const hands = s.hands.map((row, place) =>
            row.map((h, hand) => {
              const k = t.spots.findIndex((o) => o.place === place && o.hand === hand);
              return k === i ? h : { ...t.parts[k]! };
            }),
          );
          const one = { ...s, hands };
          expect(makesIt(one)).toBe(false);
          expect(notYet(one)).toBe(false);
        });
      }
  });

  it('is by the pixels: up to [12] different is still right', () => {
    const set = (n: number) => new Set(Array.from({ length: n }, (_, i) => i));
    expect(differ(set(100), set(100))).toBe(0);
    expect(differ(set(100), set(112))).toBe(12);
    expect(shadowOf({ shape: 'bar', turn: 0 }, 32).length).toBeGreaterThan(SP.differs);
  });
});

describe('Shadow Puppets: playing (section 9.1)', () => {
  it('makes a shape when every hand’s right, glows, then the next comes with empty hands', () => {
    let s = newShadow(3, 2, 4);
    s = right(s, 0);
    expect(makesIt(s)).toBe(false);
    expect(madeSoFar(s)).toBe(0);
    s = allRight(s);
    expect(s.litAt).toBe(s.time);
    expect(madeSoFar(s)).toBe(1);
    // The clock waits, and nothing can be picked, while it glows.
    const { left } = s;
    expect(act(s, { k: 'pick', hand: 0, shape: 'bar' }, 0)).toBe(s);
    s = run(s, SP.glowSec - 0.1);
    expect(s.left).toBe(left);
    s = run(s, 0.2);
    expect(s.round).toBe(1);
    expect(s.hands.flat().every((h) => h.shape === null)).toBe(true);
    expect(run(s, 1).left).toBeLessThan(left);
  });

  it('is won with the last shape, and lost when time runs out', () => {
    let s = newShadow(1, 2, 4);
    for (let k = 0; k < SP.tiers[1].make; k++) {
      expect(s.end).toBeNull();
      s = run(allRight(s), SP.glowSec + 0.1);
    }
    expect(passed(s)).toBe(true);
    expect(madeSoFar(s)).toBe(3);
    s = run(newShadow(1, 2, 4), SP.tiers[1].sec + 0.1);
    expect(s.end?.won).toBe(false);
    expect(run(s, SP.answerSec + 0.1).over).toBe(true);
  });

  it('takes each player’s own hands only, and turns only from Tier IV', () => {
    const s = newShadow(1, 2, 4);
    expect(act(s, { k: 'pick', hand: 1, shape: 'disc' }, 0)).toBe(s);
    expect(act(s, { k: 'pick', hand: 0, shape: 'crescent' }, 0)).toBe(s);
    expect(act(s, { k: 'turn', hand: 0 }, 0)).toBe(s);
    expect(act(newShadow(4, 2, 4), { k: 'turn', hand: 1 }, 1).hands[1]![1]!.turn).toBe(1);
    const v = act(newShadow(5, 2, 4), { k: 'turn', hand: 1 }, 1);
    expect(v.hands[1]![1]!.turn).toBe(1);
    // Four turns bring it back.
    expect([1, 2, 3].reduce((o) => act(o, { k: 'turn', hand: 1 }, 1), v).hands[1]![1]!.turn).toBe(
      0,
    );
  });

  it('gives more time for Food', () => {
    expect(newShadow(2, 2, 1, { 'prep.extraSec': 5 }).left).toBe(SP.tiers[2].sec + 5);
  });

  it('survives being saved', () => {
    const s = right(newShadow(5, 3, 9), 2);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

describe('Shadow Puppets: bots', () => {
  it('make every shape at every tier with two, three and four', () => {
    const all = TIERS.flatMap((tier) =>
      [2, 3, 4].flatMap((n) => [1, 2, 3, 4].map((seed) => ({ tier, n, seed }))),
    );
    for (const { tier, n, seed } of samples(all, 15)) {
      const s = playOut(newShadow(tier, n, seed * 31), SHADOW_RULES, Array(n).fill(shadowBot), {
        seed,
      });
      expect(passed(s), `${tier} ${n} ${seed}`).toBe(true);
    }
  });

  it('take the hands nobody’s holding, on the one spot; their own, in spots', () => {
    const s = newShadow(3, 2, 6);
    const { parts, spots } = targetNow(s);
    // A player holds a hand the maker gave someone else: it's still theirs, and everyone else's are the rest.
    const theirs = act(s, { k: 'pick', hand: 0, shape: parts[3]!.shape }, 0);
    const wants = sharedOut(theirs);
    expect(spots[0]).toMatchObject({ place: 0, hand: 0 });
    expect(wants[0]).toEqual(parts[3]);
    expect(new Set(wants)).toEqual(new Set(parts));
    const five = newShadow(5, 2, 6);
    const held = act(five, { k: 'pick', hand: 0, shape: targetNow(five).parts[3]!.shape }, 0);
    expect(sharedOut(held)).toEqual(targetNow(five).parts);
  });

  it('make it with a player who took someone else’s hands', () => {
    const s = newShadow(3, 2, 6);
    const [a, b] = targetNow(s).parts.slice(2);
    let mixed = act(s, { k: 'pick', hand: 0, shape: a!.shape }, 0);
    mixed = act(mixed, { k: 'pick', hand: 1, shape: b!.shape }, 0);
    const done = playOut(mixed, SHADOW_RULES, [null, shadowBot], { seed: 1, most: 40 });
    expect(madeSoFar(done)).toBe(1);
  });

  it('can’t with one of them gone', () => {
    const s = playOut(newShadow(3, 2, 6), SHADOW_RULES, [shadowBot, null], { seed: 1 });
    expect(passed(s)).toBe(false);
  });
});
