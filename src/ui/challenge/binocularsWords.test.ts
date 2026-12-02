/** Binoculars' window words (42-phase-12e.md, section 5). */
import { describe, expect, it } from 'vitest';
import { CHALLENGES } from '../../content/challenges';
import { guessLine } from './binocularsWords';

describe('a Binoculars card', () => {
  it('names its kind, then what failing costs', () => {
    const game = CHALLENGES.find((c) => c.minigame && c.penaltyText?.length);
    const cost = CHALLENGES.find((c) => !c.minigame && c.penaltyText?.length);
    expect(guessLine(game!.id, 2)).toMatch(/^.+ · .+/);
    expect(guessLine(cost!.id, 2)).toMatch(/^Cost card · /);
  });
});
