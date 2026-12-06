/**
 * SKIP THIS STEP (49-tutorial-gallery-and-rewards.md, section 9.4): "a small
 * SKIP THIS STEP link does it for them". For the game actions it can do (a
 * move, a Move All, ending the phase), the action that does it; otherwise
 * null, and the tutorial just moves on. Pure.
 */
import { validateAction, type Action, type GameState, type HikerId } from '../engine';
import { adjacentTileIds } from '../engine/map';
import type { TutWait } from '../content/tutorial/types';

/** The first of these the game allows, if any. */
const firstAllowed = (state: GameState, actions: readonly Action[]): Action | null =>
  actions.find((a) => validateAction(state, a) === null) ?? null;

export function skipAction(
  wait: TutWait | undefined,
  state: GameState | null,
  selected?: HikerId | null,
): Action | null {
  if (!state || !wait || wait.kind !== 'action') return null;
  const hiker = state.hikers.find((h) => h.id === (wait.hiker ?? selected));
  const next = hiker ? adjacentTileIds(state.section, hiker.tileId) : [];
  switch (wait.action) {
    case 'move':
      return hiker
        ? firstAllowed(
            state,
            next.map((toTileId) => ({ type: 'move', hikerId: hiker.id, toTileId })),
          )
        : null;
    case 'moveAll': {
      // The first hiker who can lead, with everyone on their tile.
      for (const lead of state.hikers) {
        const bring = state.hikers
          .filter((h) => h.id !== lead.id && h.tileId === lead.tileId && h.status === 'active')
          .map((h) => h.id);
        const ok = firstAllowed(
          state,
          adjacentTileIds(state.section, lead.tileId).map((toTileId) => ({
            type: 'moveAll',
            hikerId: lead.id,
            toTileId,
            bring,
          })),
        );
        if (ok) return ok;
      }
      return null;
    }
    case 'endPhase':
      return firstAllowed(state, [{ type: 'endPhase' }]);
    default:
      return null;
  }
}
