/**
 * The Overlook (51-past-hikes-pop-up-shops-and-trail-signs.md, section 6.3):
 * "Reveals every tile connected to it."
 *
 * The first time a hiker lands on an Overlook, every tile connected to it by
 * a line is revealed for good, as if Scouted: its nodes, and its card (a card
 * placed there shows; a tile with no card says so). It happens once per
 * Overlook, and the trail log says how many tiles showed something new.
 */
import { pushEvent } from '../log';
import { adjacentTileIds } from '../map';
import type { GameState, HikerId, TileId } from '../types';
import { revealCardOn } from './reveal';

export function overlookArrival(
  state: GameState,
  hikerIds: readonly HikerId[],
  tileId: TileId,
): void {
  const tile = state.section.tiles[tileId];
  if (tile?.special !== 'overlook' || tile.overlooked || !hikerIds.length) return;
  const by = state.hikers.find((h) => h.id === hikerIds[0]);
  if (!by) return;
  tile.overlooked = true;
  const shown: TileId[] = [];
  for (const id of adjacentTileIds(state.section, tileId)) {
    const t = state.section.tiles[id];
    if (!t || t.visited || t.kind !== 'normal') continue;
    const hiddenNodes = t.nodes.some((n) => !n.revealed);
    const hadCard = !!t.revealedCard && !t.revealedCard.hidden;
    const card = revealCardOn(state, id, 'Overlook', by);
    // Nothing to show: Scout's quiet check (a Mystery stays "?" until someone lands there).
    if (!card && !t.revealedCard && t.special !== 'mystery') t.scan = { has: false };
    for (const n of t.nodes) n.revealed = true;
    if (hiddenNodes || (!!card && !hadCard)) shown.push(id);
  }
  pushEvent(state, { kind: 'overlook', hikerId: by.id, tileId, tileIds: shown });
}
