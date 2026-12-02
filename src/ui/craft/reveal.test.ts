/** Crafting's reveal after the pick (42-phase-12e.md, section 4; tests, 3). */
import { describe, expect, it } from 'vitest';
import type { PendingCraft } from '../../engine/types';
import { revealedDeal, revealOrder } from './reveal';

const deal: PendingCraft = {
  hikerId: 'ash',
  type: 'tool',
  options: Array.from({ length: 9 }, (_, i) => ({ itemId: `item${i}`, quality: 3 as const })),
  flips: 3,
  flipped: [1, 4, 7],
  paid: [],
};

describe('after the pick', () => {
  it('turns the cards not flipped over one by one, in grid order', () => {
    expect(revealOrder(deal)).toEqual([0, 2, 3, 5, 6, 8]);
    const halfway = revealedDeal(deal, 4, 2);
    expect(halfway.filter((c) => c.up).map((c) => c.index)).toEqual([0, 1, 2, 4, 7]);
  });

  it('ends with every card face up, and only the picked one can be taken', () => {
    const shown = revealedDeal(deal, 4);
    expect(shown.every((c) => c.up)).toBe(true);
    expect(shown.filter((c) => c.takeable).map((c) => c.index)).toEqual([4]);
  });
});
