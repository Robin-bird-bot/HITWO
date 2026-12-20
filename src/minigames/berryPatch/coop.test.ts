/**
 * Berry Patch in pass and play (72-pass-and-play.md, section 7.4): a
 * player's hikers share one color, so their berries are the player's, the
 * player's goal is the sum of their hikers', and reaching it passes them all.
 */
import { describe, expect, it } from 'vitest';
import { goal, leftOf, newBerryPatch, pickedBy, result, tick } from './logic';

const ORDER = ['ann', 'bea', 'cal'];
const OWNERS = { ann: 0, bea: 0, cal: 1 } as const;
const game = (seed = 4) => newBerryPatch({ tier: 2, bears: 0, coop: OWNERS }, ORDER, seed);

describe('Berry Patch in pass and play', () => {
  it('deals the berries to the players, the goal the sum of their hikers’', () => {
    const s = game();
    const solo = newBerryPatch({ tier: 2, bears: 0 }, ORDER, 4);
    expect(new Set(s.owner.values())).toEqual(new Set(['ann', 'cal']));
    expect(goal(s, 'ann')).toBe(goal(solo, 'ann') + goal(solo, 'bea'));
    expect(goal(s, 'bea')).toBe(goal(s, 'ann'));
    expect(goal(s, 'cal')).toBe(goal(solo, 'cal'));
    const left = leftOf(s);
    expect(left.ann).toBe((leftOf(solo).ann ?? 0) + (leftOf(solo).bea ?? 0));
  });

  it('reaching the player’s goal passes all their hikers', () => {
    let s = game();
    s = { ...s, picked: { ...s.picked, ann: goal(s, 'ann') } };
    s = tick(s, 0.01);
    expect(pickedBy(s, 'bea')).toBe(goal(s, 'bea'));
    expect(s.passed.sort()).toEqual(['ann', 'bea']);
    expect(s.turns.order[s.turns.at]).toBe('cal');
    const done = { ...s, over: true };
    expect(result(done).safe.sort()).toEqual(['ann', 'bea']);
  });

  it('without pass and play each hiker has their own berries, as today', () => {
    const s = newBerryPatch({ tier: 2, bears: 0 }, ORDER, 4);
    expect(s.team).toBeUndefined();
    expect(new Set(s.owner.values())).toEqual(new Set(ORDER));
  });
});
