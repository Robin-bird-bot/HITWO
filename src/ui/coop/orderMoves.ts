/**
 * Chosen's order screen's moves (72-pass-and-play.md, section 5), pure: the
 * day's starting order, and ◂ ▸.
 */
import { chosenOrder } from '../../engine/coop';
import type { GameState, HikerId } from '../../engine';

/** The hikers who can act today, in yesterday's order (the first day: player 1's, then 2's). */
export function startOrder(state: GameState): HikerId[] {
  return chosenOrder(state).filter((id) =>
    state.hikers.some((h) => h.id === id && h.status === 'active'),
  );
}

/** One place earlier (-1) or later (+1); the ends stay. */
export function moveIn(order: readonly HikerId[], id: HikerId, by: -1 | 1): HikerId[] {
  const at = order.indexOf(id);
  const to = at + by;
  if (at < 0 || to < 0 || to >= order.length) return [...order];
  const next = [...order];
  next.splice(at, 1);
  next.splice(to, 0, id);
  return next;
}
