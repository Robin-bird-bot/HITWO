/** A level costs its step's tier (80-trail-recap-icon-costs-and-tier-v.md, section 3). */
import { describe, expect, it } from 'vitest';
import { STEPS } from '../content/trails/trees';
import { hiker, run, toNight, trailGame } from './test/fixtures';
import { levelCost, levelUpCost, pointsSpentOn, stepCost } from './trails';

describe('leveling up costs the step’s tier', () => {
  it('I 1, II 2, III 3 and IV 4, for every step without its own costs', () => {
    expect(([1, 2, 3, 4] as const).map((tier) => levelUpCost({ tier }, 1))).toEqual([1, 2, 3, 4]);
    const own: string[] = [];
    for (const { step } of STEPS.values()) {
      if (step.levels?.some((l) => l.cost !== undefined)) own.push(step.id);
      else expect(levelUpCost(step, 1), step.id).toBe(step.tier);
    }
    // Goldie's levels each cost a point more than the last (Wyatt, Dec 7; 55, section 32).
    expect(own.sort()).toEqual(['goldie-crafter-t1', 'goldie-crafter-t3']);
    for (const id of own) {
      expect([1, 2, 3].map((l) => levelUpCost(STEPS.get(id)!.step, l))).toEqual([1, 2, 3]);
    }
  });

  it('a level with its own cost keeps it', () => {
    expect(levelUpCost({ tier: 3, levels: [{ cost: 1 }, {}] }, 1)).toBe(1);
    expect(levelUpCost({ tier: 3, levels: [{ cost: 1 }, {}] }, 2)).toBe(3);
  });

  it('another path’s Tier I costs 2 to open and 1 to level', () => {
    const step = STEPS.get('finn-leader-t1')!.step;
    expect(stepCost(step)).toBe(2);
    expect(levelUpCost(step, 1)).toBe(1);
  });

  it('a Tier II level takes 2 points, and the points spent count it', () => {
    let s = toNight(trailGame([['finn', 'finn-leader']]));
    s.party = { xp: 0, level: 6, points: 20 };
    const finn = () => hiker(s, 'finn');
    const learnIt = (stepId: string) => run(s, { type: 'learnStep', hikerId: 'finn', stepId });
    s = learnIt('finn-leader-t2');
    expect(s.party?.points).toBe(18);
    expect(levelCost(finn(), 'finn-leader-t2')).toBe(2);
    s = learnIt('finn-leader-t2');
    expect(s.party?.points).toBe(16);
    s = learnIt('finn-leader-t1');
    expect(s.party?.points).toBe(15);
    expect(pointsSpentOn(finn())).toBe(2 + 2 + 1);
  });
});
