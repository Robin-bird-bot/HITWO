/**
 * Sun Spark's bot, for the pop-up's demo: the board's own answer, a move
 * every [0.8] s. (Online a player who's gone needs none: the others can move
 * every piece on the one board.)
 */
import { BALANCE } from '../../config/balance';
import { canPlay } from '../bank/run';
import { answerOf, puzzleOf, type Did, type SunSparkState } from './logic';

export function sunSparkBot(s: SunSparkState): Did | null {
  if (!canPlay(s)) return null;
  const since = s.age - s.did.length * BALANCE.minigames.sunSpark.botSec;
  if (since < BALANCE.minigames.sunSpark.botSec) return null;
  return answerOf(puzzleOf(s))[s.did.length] ?? null;
}
