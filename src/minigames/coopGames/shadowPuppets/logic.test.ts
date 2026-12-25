import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { samples } from '../../../test/slow';
import { TIERS, type Tier } from '../../types';
import { playOut } from '../playOut.testing';
import { shadowBot } from './bot';
import {
  handsFor,
  lineAt,
  madeSoFar,
  newShadow,
  passed,
  rightNow,
  SHADOW_RULES,
  shadowJobs,
  targetNow,
  wallOf,
  type ShadowState,
} from './logic';
import { HAND_SHAPES, sameShadow, shadowOf, type Part } from './shapes';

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
const cellsOf = (p: Part, x: number, y: number) =>
  new Set(shadowOf(p, 24).map((q) => (q.y + y) * 1024 + q.x + x));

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

describe('Shadow Puppets: the shapes to make (section 9.2)', () => {
  it('give each player one hand, or two from Tier III, six on the wall at most', () => {
    expect(handsFor(2, 4)).toEqual([1, 1, 1, 1]);
    expect(handsFor(3, 2)).toEqual([2, 2]);
    expect(handsFor(4, 3)).toEqual([2, 2, 2]);
    expect(handsFor(5, 4)).toEqual([2, 2, 1, 1]);
  });

  const all = TIERS.flatMap((tier) =>
    [2, 3, 4].flatMap((n) => Array.from({ length: 12 }, (_, seed) => ({ tier, n, seed }))),
  );
  it('fit the wall, spots left to right by place in line, and the same for the same seed', () => {
    for (const { tier, n, seed } of samples(all, 60)) {
      const s = newShadow(tier, n, seed * 7);
      const T = SP.tiers[tier];
      expect(s.targets).toHaveLength(T.make);
      expect(newShadow(tier, n, seed * 7)).toEqual(s);
      s.targets.forEach((t, k) => {
        expect(t.parts).toHaveLength(handsFor(tier, n).reduce((a, b) => a + b, 0));
        t.spots.slice(1).forEach((o, i) => expect(o.x).toBeGreaterThan(t.spots[i]!.x));
        for (const c of wallOf(t, t.parts)) {
          const [x, y] = [c % 1024, Math.floor(c / 1024)];
          expect(x > 40 && x < 280 && y >= 69 && y < 139).toBe(true);
        }
        // Two hands side by side, the left one first; the line only changes at Tier V.
        const line = lineAt(t);
        expect([...line].sort()).toEqual(Array.from({ length: n }, (_, i) => i));
        expect(t.spots.map((o) => o.place * 10 + o.hand)).toEqual(
          line.flatMap((p) => (handsFor(tier, n)[p]! > 1 ? [p * 10, p * 10 + 1] : [p * 10])),
        );
        if (tier < 5) expect(line).toEqual([...line].sort());
        else if (k) expect(line).not.toEqual(lineAt(s.targets[k - 1]!));
        for (const p of t.parts) {
          expect(s.shapes).toContain(p.shape);
          if (tier < 5) expect(p.turn).toBe(0);
        }
      });
    }
  });

  it('are apart at Tiers I and II, touch at III, and overlap at IV and V', () => {
    const shared = (tier: Tier) => {
      const counts: number[] = [];
      for (let seed = 0; seed < 6; seed++)
        for (const t of newShadow(tier, 2, seed).targets)
          for (let i = 1; i < t.parts.length; i++) {
            const a = cellsOf(t.parts[i - 1]!, t.spots[i - 1]!.x, t.spots[i - 1]!.y);
            const b = cellsOf(t.parts[i]!, t.spots[i]!.x, t.spots[i]!.y);
            counts.push([...a].filter((k) => b.has(k)).length);
          }
      return counts.reduce((x, y) => x + y, 0) / counts.length;
    };
    expect(shared(1)).toBe(0);
    expect(shared(2)).toBe(0);
    expect(shared(4)).toBeGreaterThan(shared(3));
  });

  it('look different if any one hand’s held another way', () => {
    for (const { tier, n, seed } of samples(all, 15)) {
      const s = newShadow(tier, n, seed * 7);
      const t = s.targets[0]!;
      const whole = wallOf(t, t.parts);
      t.parts.forEach((p, i) => {
        for (const shape of s.shapes) {
          const other: Part = { shape, turn: 0 };
          if (sameShadow(other, p)) continue;
          const now = wallOf(
            t,
            t.parts.map((o, k) => (k === i ? other : o)),
          );
          const off = [...whole, ...now].filter((c) => whole.has(c) !== now.has(c)).length;
          expect(off).toBeGreaterThanOrEqual(SP.shows);
        }
      });
    }
  });
});

describe('Shadow Puppets: playing (section 9.1)', () => {
  it('makes a shape when every hand’s right, glows, then the next comes with empty hands', () => {
    let s = newShadow(3, 2, 4);
    s = right(s, 0);
    expect(rightNow(s)).toEqual([true, false, false, false]);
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

  it('takes each player’s own hands only, and turns only at Tier V', () => {
    const s = newShadow(1, 2, 4);
    expect(act(s, { k: 'pick', hand: 1, shape: 'disc' }, 0)).toBe(s);
    expect(act(s, { k: 'pick', hand: 0, shape: 'crescent' }, 0)).toBe(s);
    expect(act(s, { k: 'turn', hand: 0 }, 0)).toBe(s);
    const v = act(newShadow(5, 2, 4), { k: 'turn', hand: 1 }, 1);
    expect(v.hands[1]![1]!.turn).toBe(1);
    // Four turns bring it back.
    expect([1, 2, 3].reduce((o) => act(o, { k: 'turn', hand: 1 }, 1), v).hands[1]![1]!.turn).toBe(
      0,
    );
  });

  it('gives more time for Food, and names the spots', () => {
    expect(newShadow(2, 2, 1, { 'prep.extraSec': 5 }).left).toBe(SP.tiers[2].sec + 5);
    expect(shadowJobs(2)).toEqual(['LEFT', 'RIGHT']);
    expect(shadowJobs(4)).toHaveLength(4);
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

  it('can’t with one of them gone', () => {
    const s = playOut(newShadow(3, 2, 6), SHADOW_RULES, [shadowBot, null], { seed: 1 });
    expect(passed(s)).toBe(false);
  });
});
