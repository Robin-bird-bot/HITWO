/**
 * Dodge's floors (47-opportunities-and-new-challenges.md, section 9.2): ice
 * for every animal where the biome is icy, and the hot floor in the Lava
 * Lands: faster, on momentum, and quick to stop.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { ANIMAL_IDS } from './animals';
import { newDodge, step } from './logic';
import type { DodgeState } from './types';

const D = BALANCE.minigames.dodge;
const ONE = ['finn'];
const DT = 1 / 60;
const calm = (s: DodgeState): DodgeState => ({ ...s, nextAttackAt: Infinity });
const run = (s: DodgeState, seconds: number, input = { x: 0, y: 0 }) => {
  let out = s;
  for (let t = 0; t < seconds - 1e-9; t += DT) out = step(out, DT, input);
  return out;
};
const speed = (s: DodgeState) => Math.hypot(s.vel.x, s.vel.y);

describe('47 section 9.2: ice and hot floors', () => {
  it('every animal plays on ice on an icy floor', () => {
    for (const animal of ANIMAL_IDS) {
      expect(newDodge({ animal, tier: 1, floor: 'ice' }, ONE, 1).ice, animal).toBe(true);
    }
    expect(newDodge({ animal: 'bees', tier: 1 }, ONE, 1).ice).toBe(false);
    expect(newDodge({ animal: 'bees', tier: 1, floor: 'normal' }, ONE, 1).ice).toBe(false);
  });

  it('the hot floor: faster than normal, and it builds up rather than starting at full speed', () => {
    const normal = calm(newDodge({ animal: 'bees', tier: 1 }, ONE, 1));
    const hot = calm(newDodge({ animal: 'bees', tier: 1, floor: 'hot' }, ONE, 1));
    expect(hot.hot).toBe(true);
    const right = { x: 1, y: 0 };
    // One frame in: normal is at full speed at once; hot is still speeding up.
    expect(speed(step(normal, DT, right))).toBeCloseTo(D.moveSpeed);
    expect(speed(step(hot, DT, right))).toBeLessThan(D.moveSpeed);
    // A moment later it's past normal's top speed (before reaching a wall).
    const going = run(hot, 0.25, right);
    expect(speed(going)).toBeGreaterThan(D.moveSpeed);
    expect(speed(going)).toBeLessThanOrEqual(D.moveSpeed * D.hot.speed + 1e-6);
    // Let go: it stops quickly (friction 5), far faster than on ice.
    const stopped = run(going, 0.5);
    expect(speed(stopped)).toBeLessThan(speed(going) * 0.1);
  });
});
