/** Raccoon Cards' demo bot: guesses the likelier side, and takes the pot when the odds get thin. */
import { playing } from '../quick/turns';
import { odds, type Guess, type RaccoonCardsState } from './logic';

export type CardsAction = Guess | 'take';

export function raccoonCardsBot(s: RaccoonCardsState): CardsAction | null {
  if (s.over || !playing(s.turns) || s.phase !== 'guess' || s.phaseTime < 0.7) return null;
  const hi = odds(s, 'higher');
  const lo = odds(s, 'lower');
  if (s.pot && (Math.max(hi, lo) < 0.62 || s.step >= 3)) return 'take';
  return hi >= lo ? 'higher' : 'lower';
}
