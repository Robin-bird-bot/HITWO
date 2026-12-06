/**
 * Hiker Dice's demo bot (49-tutorial-gallery-and-rewards.md, section 5.5):
 * rolls until its pot has [3] prizes or the die has [3] red faces, then
 * stops. It always rolls once first, as everyone must.
 */
import { BALANCE } from '../../config/balance';
import { playing } from '../quick/turns';
import { canRoll, canStop, redFaces, type HikerDiceState } from './logic';

const BOT = BALANCE.minigames.hikerDice.bot;

export type DiceAction = 'roll' | 'stop';

/** Whether the bot has had enough: [3] prizes in the pot, or [3] red faces. */
export const botStops = (s: HikerDiceState): boolean =>
  s.prizes >= BOT.stopAtPrizes || redFaces(s) >= BOT.stopAtReds;

export function hikerDiceBot(s: HikerDiceState): DiceAction | null {
  if (s.over || !playing(s.turns) || s.phaseTime < BOT.thinkSec) return null;
  if (canStop(s) && (botStops(s) || !canRoll(s))) return 'stop';
  return canRoll(s) ? 'roll' : null;
}
