/**
 * Safari's bot, for a player who's gone in an online hike
 * (88-minigames-online.md, section 1): when their hiker guesses it thinks a
 * moment, then picks a sign, often the right one.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat, pick } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { canGuess, question, type SafariAct, type SafariState } from './logic';

const ONLINE = BALANCE.online.minigames.safari;

export function safariBot(
  s: SafariState,
  seat: number,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): SafariAct | null {
  const q = question(s);
  if (!q || !canGuess(s, seat)) {
    mem.at = undefined;
    return null;
  }
  const at = (mem.at as number | undefined) ?? time + ONLINE.botSec;
  mem.at = at;
  if (time < at) return null;
  mem.at = undefined;
  const right = q.signs.findIndex((x) => x.label === q.answer);
  const wrong = q.signs.flatMap((_, k) => (k === right || s.crossed.includes(k) ? [] : [k]));
  return { sign: !wrong.length || nextFloat(rng) < ONLINE.botRight ? right : pick(rng, wrong) };
}
