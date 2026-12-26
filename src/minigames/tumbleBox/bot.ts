/**
 * Tumble Box's bot: the box's own answer, a tilt every [0.6] s or so. Online
 * it tilts for a player who's gone, when it's their turn: the others may have
 * gone another way, so it looks for the quickest way out from where the box
 * is, and starts it over if there's none.
 */
import { BALANCE } from '../../config/balance';
import { canPlay } from '../bank/run';
import { LETTERS, wayOut, type Way } from './box';
import { answerOf, canRestart, puzzleOf, seatUp } from './logic';
import type { TumbleAct, TumbleBoxState } from './logic';

const TB = BALANCE.minigames.tumbleBox;

const still = (s: TumbleBoxState): boolean =>
  canPlay(s) && !s.slide && !s.oops && s.age - (s.lean?.till ?? 0) >= TB.botSec;

export function tumbleBoxBot(s: TumbleBoxState): Way | null {
  return still(s) ? (answerOf(puzzleOf(s))[s.did.length] ?? null) : null;
}

/** What it found, for the box it looked at. */
interface Plan {
  board?: number;
  /** The tilts so far when it looked, and the ones to come. */
  did?: string;
  ways?: string | null;
}

export function tumbleBoxSeatBot(
  s: TumbleBoxState,
  seat: number,
  mem: Record<string, unknown>,
): TumbleAct | null {
  if (!still(s) || seatUp(s) !== seat) return null;
  const plan = mem as Plan;
  const path = plan.board === s.board && plan.ways ? plan.did + plan.ways : puzzleOf(s).answer;
  if (path.startsWith(s.did) && path.length > s.did.length)
    return { k: 'tilt', way: LETTERS.indexOf(path[s.did.length]!) as Way };
  const ways = wayOut(s.room, s.box);
  if (!ways) return canRestart(s) ? { k: 'restart' } : null;
  Object.assign(plan, {
    board: s.board,
    did: s.did,
    ways: ways.map((w) => LETTERS[w]).join(''),
  } satisfies Plan);
  return { k: 'tilt', way: ways[0]! };
}
