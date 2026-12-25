/** Cashing out's words match 95-96-game-text.md, "Cashing out". */
import { describe, expect, it } from 'vitest';
import { cashOutButton, cashOutLine, cashOutMenu, cashOutTitle } from './cashOutWords';

describe('cashing out’s words', () => {
  it('as the word table has them', () => {
    expect(cashOutButton({ gold: 12, prism: 0 })).toBe('CASH OUT · 12');
    expect(cashOutMenu({ gold: 12, prism: 0 })).toBe('END HIKE · CASH OUT 12');
    expect(cashOutTitle(1)).toBe('Cash out Slot 2?');
    expect(cashOutLine({ gold: 12, prism: 0 })).toBe(
      'The hike ends here and counts as abandoned. You get 12 golden caps for how far you got.',
    );
  });

  it('one cap, Black Diamond’s prismatic caps, and the daily', () => {
    expect(cashOutLine({ gold: 1, prism: 0 })).toContain('You get 1 golden cap for');
    expect(cashOutLine({ gold: 9, prism: 2 })).toContain(
      'You get 9 golden caps and 2 prismatic caps for',
    );
    expect(cashOutTitle('daily')).toBe('Cash out the Daily Challenge?');
  });
});
