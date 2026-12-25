/**
 * What a tap becomes in an online hike (87-online-co-op.md, sections 4.3 and
 * 4.6), pure so it can be tested without a page. The game screen's taps are
 * single player's: a move is planned instead of made, a Move All asks for the
 * other players' hikers, and ending a turn is DONE.
 */
import type { Action, GameState } from '../../engine';
import { ownerOf, type PlayerIndex } from '../../engine/coop';
import { roundKey } from '../../engine/online';

/** This device's player, from its own look at the hike. */
export const meOf = (state: GameState): PlayerIndex => state.coop?.as ?? 0;

/** The actions a tap sends, in order: the first is the tap itself, the rest follow once it's in. */
export function onlineActions(state: GameState, action: Action): [Action, ...Action[]] {
  const me = meOf(state);
  switch (action.type) {
    case 'move':
      return [{ type: 'planMove', hikerId: action.hikerId, path: [action.toTileId] }];
    case 'moveAll': {
      const path = [action.toTileId];
      const mine = action.bring.filter((id) => ownerOf(state, id) === me);
      const theirs = action.bring.filter((id) => ownerOf(state, id) !== me);
      return [
        {
          type: 'planMove',
          hikerId: action.hikerId,
          path,
          ...(mine.length ? { bring: mine } : {}),
          ...(action.ride ? { ride: true as const } : {}),
        },
        ...theirs.map((hikerId): Action => ({
          type: 'requestMove',
          hikerId,
          path,
          by: action.hikerId,
        })),
      ];
    }
    case 'endTurn':
      return [{ type: 'done', player: me, round: roundKey(state) }];
    // Pressed for this round, not for one that starts while it's on its way.
    case 'done':
    case 'undone':
    case 'endPhase':
      return [{ ...action, round: roundKey(state) }];
    default:
      return [action];
  }
}
