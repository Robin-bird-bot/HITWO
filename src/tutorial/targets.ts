/**
 * A box's targets, as the screen names them (`data-tut`). Most are fixed
 * ("map", "party-frames"); a few depend on where the hikers are, and are
 * worked out from the game (49-tutorial-gallery-and-rewards.md, section 9.4):
 *
 * - `next-tiles:<hiker>`: the tiles next to that hiker's tile;
 * - `line:<hiker>`: a line from that hiker's tile.
 *
 * Pure.
 */
import { adjacentTileIds } from '../engine/map';
import type { GameState } from '../engine';

export function resolveTargets(ids: readonly string[], state: GameState | null): string[] {
  return ids.flatMap((id) => {
    const [kind, hikerId] = id.split(':');
    if (!hikerId) return [id];
    const tileId = state?.hikers.find((h) => h.id === hikerId)?.tileId;
    if (!state || !tileId) return [];
    if (kind === 'next-tiles') {
      return adjacentTileIds(state.section, tileId).map((t) => `tile-${t}`);
    }
    if (kind === 'line') {
      const line = state.section.lines.find((l) => l.a === tileId || l.b === tileId);
      return line ? [`line-${line.id}`] : [];
    }
    return [id];
  });
}
