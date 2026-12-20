/**
 * Memory Puzzle in pass and play (72-pass-and-play.md, section 7.4): a
 * player's hikers share one color, so their sets are the player's: never the
 * same snack twice, as many as their hikers would have had, and they pass or
 * fail together.
 */
import { describe, expect, it } from 'vitest';
import { newMemory, result, rosterRows, setsLeft } from './logic';

const ORDER = ['ann', 'cal', 'bea'];
const OWNERS = { ann: 0, bea: 0, cal: 1 } as const;

describe('Memory Puzzle in pass and play', () => {
  it('deals the sets to the players, never one snack twice for a player', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = newMemory({ tier: 3, coop: OWNERS }, ORDER, seed);
      expect(new Set(s.sets.map((x) => x.hiker))).toEqual(new Set(['ann', 'cal']));
      for (const lead of ['ann', 'cal']) {
        const snacks = s.sets.filter((x) => x.hiker === lead).map((x) => x.snack);
        expect(new Set(snacks).size).toBe(snacks.length);
      }
      // Ann's player has two hikers: twice the sets (give or take the last).
      const ann = s.sets.filter((x) => x.hiker === 'ann').length;
      const cal = s.sets.filter((x) => x.hiker === 'cal').length;
      expect(Math.abs(ann - 2 * cal)).toBeLessThanOrEqual(2);
    }
  });

  it('a player’s hikers count together and pass or fail together', () => {
    let s = newMemory({ tier: 1, coop: OWNERS }, ORDER, 3);
    expect(setsLeft(s, 'bea')).toBe(setsLeft(s, 'ann'));
    // Every one of Ann's player's sets matched; Cal's not.
    s = {
      ...s,
      matched: s.cardSet.map((set) => s.sets[set]!.hiker === 'ann'),
      phase: 'over',
    };
    expect(setsLeft(s, 'bea')).toBe(0);
    expect(result(s).safe.sort()).toEqual(['ann', 'bea']);
  });

  it('without pass and play the deal is as today', () => {
    const a = newMemory({ tier: 2 }, ORDER, 7);
    expect(a.teams).toBeUndefined();
    expect(new Set(a.sets.map((x) => x.hiker))).toEqual(new Set(ORDER));
  });
});

describe('Memory Puzzle’s roster', () => {
  it('a row per hiker, or in pass and play a row per player', () => {
    expect(newMemory({ tier: 1 }, ORDER, 1).order).toHaveLength(3);
    expect(rosterRows(newMemory({ tier: 1 }, ORDER, 1))).toEqual(
      ORDER.map((id) => ({ id, names: [id] })),
    );
    expect(rosterRows(newMemory({ tier: 1, coop: OWNERS }, ORDER, 1))).toEqual([
      { id: 'ann', names: ['ann', 'bea'] },
      { id: 'cal', names: ['cal'] },
    ]);
  });
});
