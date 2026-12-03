/**
 * Traveller II (44-phase-12g.md, section 13): a card that waits for Anni while
 * she can still move on. The map shows it on its tile with a WAITING tag.
 */
import type { GameState } from '../../engine';

/** The map's `waiting` prop: the tile, and the name of the hiker it waits for. */
export function waitingOf(state: GameState): { waiting?: { tileId: string; name: string } } {
  const w = state.waiting;
  const hiker = w && state.hikers.find((h) => h.id === w.hikerId);
  return w && hiker ? { waiting: { tileId: w.tileId, name: hiker.name } } : {};
}
