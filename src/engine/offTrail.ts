/**
 * Crossing where there's no line (Trespasser; 42-phase-12e.md, section 15).
 * "Next to him" is the 6 tiles around the hiker's on the section's grid that
 * no trail line joins to it. A move there is made with a line built for the
 * move only (never stored), which carries the extra Appetite each crosser pays.
 */
import { offTrailExtra } from './effects';
import { adjacentTileIds, besideTileIds, lineBetween } from './map';
import type { GameState, Hiker, Line, Section, TileId } from './types';

/** The tiles beside this one on the grid that no line joins to it. */
export function offTrailTileIds(section: Section, tileId: TileId): TileId[] {
  const joined = new Set(adjacentTileIds(section, tileId));
  return besideTileIds(section, tileId).filter((id) => !joined.has(id));
}

/**
 * The line a move from the hiker's tile crosses: the real one, or (for a
 * hiker who can cross where there's none) one made for this move.
 */
export function routeBetween(
  state: GameState,
  hiker: Hiker,
  toTileId: TileId,
  via: 'move' | 'moveAll',
): Line | undefined {
  const line = lineBetween(state.section, hiker.tileId, toTileId);
  if (line) return line;
  if (!offTrailTileIds(state.section, hiker.tileId).includes(toTileId)) return undefined;
  const appetite = offTrailExtra(state, hiker, via);
  if (appetite === undefined) return undefined;
  return {
    id: `off-trail:${hiker.tileId}:${toTileId}`,
    a: hiker.tileId,
    b: toTileId,
    kind: 'normal',
    offTrail: { appetite },
  };
}

/** The tiles this hiker can cross to with no line right now (Trespasser), for the map. */
export function offTrailTargets(state: GameState, hiker: Hiker, via: 'move' | 'moveAll'): TileId[] {
  if (offTrailExtra(state, hiker, via) === undefined) return [];
  return offTrailTileIds(state.section, hiker.tileId);
}
