/**
 * Water Filter's bot, for the pop-up's demo: the table's own answer, a pour
 * every [0.9] s: it lifts one, then clicks where it pours. (Online a player
 * who's gone needs none: anyone can pour.)
 */
import { BALANCE } from '../../config/balance';
import { canPlay } from '../bank/run';
import { answerOf, puzzleOf, type WaterFilterState } from './logic';

/** The canteen it clicks now, or null. */
export function waterFilterBot(s: WaterFilterState): number | null {
  if (!canPlay(s) || s.age - s.tapAt < BALANCE.minigames.waterFilter.botSec / 2) return null;
  const next = answerOf(puzzleOf(s))[s.did.length];
  return next ? next[s.hands[0] ? 1 : 0] : null;
}
