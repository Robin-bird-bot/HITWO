/**
 * The item card's counter (31-trailmate-item-cards.md, section 2): a tool
 * made with more uses (Modern Art Erin's Beautiful View II and Gorgeous
 * View II; 77-new-hikers-citro-tub-and-sounds.md) shows them in its most.
 */
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../../content';
import { fullCounters } from '../../engine';
import { counterOf } from './cardCounter';

describe('the item card counter', () => {
  it('counts a tool’s made uses in its most, and what’s left', () => {
    const usual = fullCounters(ITEMS.binoculars!, 2).usesLeft!;
    expect(counterOf('binoculars', { quality: 2 }, 2)).toEqual({ left: usual, max: usual });
    expect(counterOf('binoculars', { quality: 2, madeUses: 3, usesLeft: usual + 3 }, 2)).toEqual({
      left: usual + 3,
      max: usual + 3,
    });
    expect(counterOf('binoculars', { quality: 2, madeUses: 3, usesLeft: 1 }, 2)).toEqual({
      left: 1,
      max: usual + 3,
    });
  });

  it('leaves made uses off items that count something else', () => {
    const food = Object.values(ITEMS).find((d) => fullCounters(d, 1).bitesLeft !== undefined)!;
    const usual = counterOf(food.id, { quality: 1 }, 1);
    expect(counterOf(food.id, { quality: 1, madeUses: 3 }, 1)).toEqual(usual);
  });
});
