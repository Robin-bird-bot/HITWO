/**
 * The opportunity games' prizes (47-opportunities-and-new-challenges.md,
 * section 5): a condition won twice, as Citro Tub's bottles give them
 * (77-new-hikers-citro-tub-and-sounds.md, section 6.3).
 */
import { describe, expect, it } from 'vitest';
import { addPrize, winText } from './prizes';

describe('a condition won twice (Citro Tub; 77, section 6.3)', () => {
  it('lasts the longer of the two, and Energized’s stacks add up', () => {
    let w = addPrize(
      {},
      {
        kind: 'condition',
        condition: { id: 'inspired', length: 1, unit: 'phases' },
        label: 'INSPIRED FOR 1 PHASE',
      },
    );
    w = addPrize(w, {
      kind: 'condition',
      condition: { id: 'inspired', length: 3, unit: 'phases' },
      label: 'INSPIRED FOR 3 PHASES',
    });
    const energized = { id: 'energized', length: 1, unit: 'days' as const, stacks: 2 };
    w = addPrize(w, { kind: 'condition', condition: energized, label: 'ENERGIZED ×2' });
    w = addPrize(w, { kind: 'condition', condition: energized, label: 'ENERGIZED ×2' });
    expect(w.conditions).toEqual([
      { id: 'inspired', length: 3, unit: 'phases' },
      { id: 'energized', length: 1, unit: 'days', stacks: 4 },
    ]);
    expect(winText(w)).toBe('INSPIRED, ENERGIZED ×4');
  });
});
