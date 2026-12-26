/**
 * DONE when a player in a co-op hike has nothing left to do
 * (97-co-op-changes.md, section 3.1): what the big button at the bottom
 * middle of the trail says, or null while it stays in its corner.
 */
import { hikersWhoHaventActed, isHikeOver, type GameState } from '../../engine';
import { isLastTurn, isOnline } from '../../engine/coop';
import { doneLabel } from '../coop/coopWords';
import { doneLook, freeHikers, planningNow } from '../online/trail';

/** Under DONE, once every one of this player's hikers has acted or planned. */
export const EVERYONE_IS_SET = 'Everyone is set';

export interface BigDone {
  label: string;
  sub: string;
}

/** Online: this player is still planning, with nothing left to plan. Pressed (or an answer due), it's in its corner. */
export function onlineReady(state: GameState): boolean {
  const look = doneLook(state);
  return !look.pressed && !look.off && planningNow(state) && !freeHikers(state).length;
}

/** Pass and play: the player whose turn it is has nothing left, and the turn goes to someone else. */
export function turnReady(state: GameState): boolean {
  return !isLastTurn(state) && !!doneLabel(state) && !hikersWhoHaventActed(state).length;
}

export function bigDone(state: GameState): BigDone | null {
  if (!state.coop || isHikeOver(state) || state.station) return null;
  if (isOnline(state)) {
    return onlineReady(state) ? { label: doneLook(state).label, sub: EVERYONE_IS_SET } : null;
  }
  return turnReady(state) ? { label: doneLabel(state)!, sub: 'Everyone has acted' } : null;
}
