/**
 * The changed challenge lines (47-game-text.md, "Changed challenge lines"):
 * the Fall's length and Fly Swatter's fly limit at the card's tier.
 */
import { describe, expect, it } from 'vitest';
import { CARDS } from '../../content/challenges';
import { cardText, fallWords } from './cardText';

const text = (id: string, at: number) => {
  const card = CARDS[id]!;
  return cardText(card, card.penaltyText, { at });
};

describe('47: the changed challenge lines', () => {
  it('Fly Swatter reads Wyatt’s line, with the tier’s fly limit', () => {
    expect(text('fly-swatter', 1)).toBe(
      'Lose 1 bite on 1 food item for every fly that gets through. If 3 get through, you fail: lose 1–3 Energy.',
    );
    expect(text('fly-swatter', 3)).toMatch(/If 5 get through/);
  });

  it('the Fall’s length at the card’s tier', () => {
    expect([1, 2, 3, 4, 5].map(fallWords)).toEqual([
      '1 phase',
      '2 phases',
      '1 day',
      '2 days',
      '3 days',
    ]);
    expect(text('rock-climb', 2)).toBe(
      'If failed: go back, and a Fall for 2 phases (each slip already cost 1 Energy).',
    );
    expect(text('falling-rocks', 2)).toBe(
      'If failed: go back, Bleeding for 2–3 phases (1 injury from Tier III), and a Fall for 2 phases.',
    );
    expect(text('sketchy-bridge', 1)).toBe(
      'If failed: whoever breaks it gets Bleeding for 2 phases (1 injury from Tier III) and a Fall for 1 phase. Those behind go back, and lose 1 Energy.',
    );
    expect(text('rock-climb', 4)).toMatch(/a Fall for 2 days/);
  });
});
