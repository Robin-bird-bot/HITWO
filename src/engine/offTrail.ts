/**
 * Crossing where there's no line (Trespasser; 42-phase-12e.md, section 15).
 * "Next to him" is the 6 tiles around the hiker's on the section's grid that
 * no trail line joins to it. A move there is made with a line built for the
 * move only (never stored), which carries the extra Appetite each crosser pays.
 *
 * Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, section 31): a Move
 * that reaches farther than one line (Shifty II) is made the same way: a line
 * built for the move, of the first line's kind, so it costs that crossing.
 */
import { BALANCE } from '../config/balance';
import { moveReach, offTrailExtra } from './effects';
import { adjacentTileIds, besideTileIds, lineBetween } from './map';
import type { GameState, Hiker, Line, LineKind, Section, TileId } from './types';

/** The tiles beside this one on the grid that no line joins to it. */
export function offTrailTileIds(section: Section, tileId: TileId): TileId[] {
  const joined = new Set(adjacentTileIds(section, tileId));
  return besideTileIds(section, tileId).filter((id) => !joined.has(id));
}

/**
 * The line a move from the hiker's tile crosses: the real one, or (for a
 * hiker who can cross where there's none, or reach farther) one made for this move.
 */
export function routeBetween(
  state: GameState,
  hiker: Hiker,
  toTileId: TileId,
  via: 'move' | 'moveAll',
): Line | undefined {
  const line = lineBetween(state.section, hiker.tileId, toTileId);
  if (line) return line;
  if (offTrailTileIds(state.section, hiker.tileId).includes(toTileId)) {
    const appetite = offTrailExtra(state, hiker, via);
    if (appetite !== undefined) {
      return {
        id: `off-trail:${hiker.tileId}:${toTileId}`,
        a: hiker.tileId,
        b: toTileId,
        kind: 'normal',
        offTrail: { appetite },
      };
    }
  }
  return via === 'move' ? farRoute(state, hiker, toTileId) : undefined;
}

/** The tiles this hiker can cross to with no line right now (Trespasser), for the map. */
export function offTrailTargets(state: GameState, hiker: Hiker, via: 'move' | 'moveAll'): TileId[] {
  if (offTrailExtra(state, hiker, via) === undefined) return [];
  return offTrailTileIds(state.section, hiker.tileId);
}

/** How many lines each tile is from this one, up to `max` (a breadth-first walk along the lines). */
function distancesFrom(section: Section, tileId: TileId, max: number): Map<TileId, number> {
  const dist = new Map<TileId, number>([[tileId, 0]]);
  let frontier = [tileId];
  for (let d = 1; d <= max && frontier.length; d++) {
    const next: TileId[] = [];
    for (const t of frontier) {
      for (const n of adjacentTileIds(section, t)) {
        if (dist.has(n)) continue;
        dist.set(n, d);
        next.push(n);
      }
    }
    frontier = next;
  }
  return dist;
}

/** Everything crossing a line of this kind costs, for picking the cheapest first line. */
const kindCost = (kind: LineKind): number => {
  const extra = BALANCE.lines.extra[kind];
  return (
    BALANCE.lines.baseAppetite[kind] +
    (extra.appetite ?? 0) +
    (extra.energy ?? 0) +
    (extra.morale ?? 0)
  );
};

/**
 * Shifty II: a tile 2 or more lines away, within the hiker's reach, along the
 * lines. The route is a shortest one, starting with the cheapest line that
 * leads there; the tiles on the way aren't visited.
 */
function farRoute(state: GameState, hiker: Hiker, toTileId: TileId): Line | undefined {
  const reach = moveReach(state, hiker);
  if (reach < 2 || !state.section.tiles[toTileId]) return undefined;
  const section = state.section;
  const toEnd = distancesFrom(section, toTileId, reach);
  const d = toEnd.get(hiker.tileId);
  if (d === undefined || d < 2 || d > reach) return undefined;
  // The first line: to a tile one line nearer, the cheapest to cross.
  const firsts = section.lines.filter((l) => {
    const other = l.a === hiker.tileId ? l.b : l.b === hiker.tileId ? l.a : undefined;
    return other !== undefined && toEnd.get(other) === d - 1;
  });
  const first = [...firsts].sort((a, b) => kindCost(a.kind) - kindCost(b.kind))[0];
  if (!first) return undefined;
  const lines = [first.id];
  let at = first.a === hiker.tileId ? first.b : first.a;
  for (let left = d - 1; left > 0; left--) {
    const step = section.lines.find((l) => {
      const other = l.a === at ? l.b : l.b === at ? l.a : undefined;
      return other !== undefined && toEnd.get(other) === left - 1;
    });
    if (!step) return undefined;
    lines.push(step.id);
    at = step.a === at ? step.b : step.a;
  }
  return {
    id: `far:${hiker.tileId}:${toTileId}`,
    a: hiker.tileId,
    b: toTileId,
    kind: first.kind,
    far: { lines },
  };
}

/**
 * SLEIGH RIDE (Sleigh Puller IV; 85-holiday-hikers-skill-trails.md, section
 * 5.1): the way to a tile exactly 2 lines away, along lines, as the two lines
 * it crosses: the cheapest pair. The tile between isn't visited.
 */
export function rideRoute(
  section: Section,
  fromTileId: TileId,
  toTileId: TileId,
): { mid: TileId; lines: [Line, Line] } | undefined {
  if (distancesFrom(section, fromTileId, 2).get(toTileId) !== 2) return undefined;
  let best: { mid: TileId; lines: [Line, Line]; cost: number } | undefined;
  for (const mid of adjacentTileIds(section, fromTileId)) {
    const a = lineBetween(section, fromTileId, mid);
    const b = lineBetween(section, mid, toTileId);
    if (!a || !b) continue;
    const cost = kindCost(a.kind) + kindCost(b.kind);
    if (!best || cost < best.cost) best = { mid, lines: [a, b], cost };
  }
  return best && { mid: best.mid, lines: best.lines };
}

/** The tiles a SLEIGH RIDE can go to from here: exactly 2 lines away. */
export const rideTargets = (section: Section, fromTileId: TileId): TileId[] =>
  [...distancesFrom(section, fromTileId, 2)].filter(([, d]) => d === 2).map(([id]) => id);

/** The tiles 2 or more lines away this hiker's Move reaches (Shifty II), for the map. */
export function farMoveTargets(state: GameState, hiker: Hiker): TileId[] {
  const reach = moveReach(state, hiker);
  if (reach < 2) return [];
  return [...distancesFrom(state.section, hiker.tileId, reach)]
    .filter(([, d]) => d >= 2)
    .map(([id]) => id);
}
