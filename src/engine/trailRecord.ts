/**
 * The trail record (80-trail-recap-icon-costs-and-tier-v.md, section 1.1):
 * every section's map and every move of a hike, for the recap at its end.
 *
 * - A section starts: its map goes in as it is then, trimmed to what drawing
 *   it again needs (`mapOf`).
 * - A move or a Move All: who led, who came along, and when.
 * - A section ends (its checkpoint, or the hike over): who first walked each
 *   line, and the tiles visited.
 *
 * Only the newest [8] sections are kept, with their moves (Endless goes on).
 * It never changes how the hike plays: nothing in the engine reads it back.
 */
import { BALANCE } from '../config/balance';
import { BIOME_IDS } from '../content/biomes';
import { landBands } from './areas';
import {
  PHASES,
  type GameState,
  type HikerId,
  type Line,
  type Section,
  type Tile,
  type TileId,
  type TrailMap,
  type TrailMove,
  type TrailRecord,
  type TrailSection,
} from './types';

/** A section trimmed to what the recap draws: its tiles and lines, as they are now. */
export function mapOf(section: Section): TrailMap {
  return {
    tiles: Object.values(section.tiles).map((t) => ({
      id: t.id,
      row: t.row,
      col: t.col,
      kind: t.kind,
      ...(t.special ? { special: t.special } : {}),
      ...(t.narrowCapacity ? { narrowCapacity: t.narrowCapacity } : {}),
      ...(t.feature ? { feature: t.feature } : {}),
      ...(t.nodes.length ? { nodes: t.nodes.map((n) => n.type) } : {}),
    })),
    lines: section.lines.map((l) => ({ id: l.id, a: l.a, b: l.b, kind: l.kind })),
    trailheadId: section.trailheadId,
    checkpointId: section.checkpointId,
  };
}

/**
 * A recorded section as a `Section` again, for the map's own parts: the tiles
 * as they were at its end (visited or not), and each line's first walker.
 * Its cards, shops and tier aren't in the record, so nothing plays on it.
 */
export function sectionOfRecord(rec: TrailSection): Section {
  const visited = new Set(rec.visited ?? []);
  const tiles: Record<TileId, Tile> = {};
  for (const t of rec.map.tiles) {
    const been = t.kind === 'trailhead' || visited.has(t.id);
    tiles[t.id] = {
      id: t.id,
      row: t.row,
      col: t.col,
      kind: t.kind,
      special: t.special ?? null,
      ...(t.narrowCapacity ? { narrowCapacity: t.narrowCapacity } : {}),
      ...(t.feature ? { feature: t.feature } : {}),
      ...(been ? { visited: true as const } : {}),
      nodes: (t.nodes ?? []).map((type) => ({ type, revealed: been })),
    };
  }
  return {
    biome: rec.biome,
    tier: 1,
    tiles,
    lines: rec.map.lines.map((l) => {
      const by = rec.walked?.[l.id];
      return { ...l, ...(by ? { walkedBy: by } : {}) };
    }),
    trailheadId: rec.map.trailheadId,
    checkpointId: rec.map.checkpointId,
  };
}

/** The record's last section, if it's the one the party is on. */
const current = (state: GameState): TrailSection | undefined => {
  const last = state.trail?.sections.at(-1);
  return last?.index === state.sectionIndex ? last : undefined;
};

/**
 * The section the party is on now starts: its map joins the record, and only
 * the newest [8] stay. The same section made again (debug) takes its own place.
 */
export function recordSection(state: GameState): void {
  const bands = landBands(state);
  const was: TrailRecord = state.trail ?? { sections: [], moves: [] };
  const sections = [
    ...was.sections.filter((s) => s.index < state.sectionIndex),
    {
      index: state.sectionIndex,
      biome: state.section.biome,
      day: state.day,
      ...(bands ? { bands } : {}),
      map: mapOf(state.section),
    },
  ].slice(-Math.max(1, BALANCE.ui.recap.keepSections));
  const kept = new Set(sections.map((s) => s.index));
  state.trail = {
    sections,
    moves: was.moves.filter((m) => m.s < state.sectionIndex && kept.has(m.s)),
  };
}

/**
 * After an action: the party has gone on to another section (Rest & Go, an
 * Endless loop, a debug jump), so it's recorded as that action left it. That's
 * the map the hike's land is first drawn from, too.
 */
export function noteSection(state: GameState): void {
  if (state.trail && !current(state)) recordSection(state);
}

/** A move along a line: `by` led, and everyone else who came. Hikes with no record skip it. */
export function noteMove(
  state: GameState,
  by: HikerId,
  from: TileId,
  to: TileId,
  brought: readonly HikerId[],
  line: Line,
): void {
  if (!state.trail || !current(state)) return;
  const along = brought.filter((id) => id !== by);
  state.trail.moves.push({
    s: state.sectionIndex,
    day: state.day,
    phase: state.phase,
    by,
    from,
    to,
    ...(along.length ? { with: along } : {}),
    ...(line.far ? { via: [...line.far.lines] } : {}),
  });
}

/** The section ends (or the hike does, wherever it stands): its walkers and its visited tiles. */
export function closeSection(state: GameState): void {
  const rec = current(state);
  if (!rec) return;
  rec.walked = Object.fromEntries(
    state.section.lines.flatMap((l) => (l.walkedBy ? [[l.id, l.walkedBy]] : [])),
  );
  rec.visited = Object.values(state.section.tiles)
    .filter((t) => t.visited)
    .map((t) => t.id);
}

// ── Reading one back ─────────────────────────────────────────────────────────

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string';
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** A recorded section that can be drawn: its map whole, and its lines between its own tiles. */
function sectionReads(v: unknown): v is TrailSection {
  if (!isRecord(v) || !isCount(v.index) || !isCount(v.day) || !isRecord(v.map)) return false;
  if (!(BIOME_IDS as readonly unknown[]).includes(v.biome)) return false;
  const { tiles, lines, trailheadId, checkpointId } = v.map;
  if (!Array.isArray(tiles) || !Array.isArray(lines)) return false;
  const ids = new Set<unknown>();
  for (const t of tiles) {
    if (!isRecord(t) || !isText(t.id) || !isCount(t.row) || !isCount(t.col)) return false;
    if (t.nodes !== undefined && !Array.isArray(t.nodes)) return false;
    ids.add(t.id);
  }
  return (
    ids.has(trailheadId) &&
    ids.has(checkpointId) &&
    lines.every((l) => isRecord(l) && isText(l.id) && ids.has(l.a) && ids.has(l.b)) &&
    (v.walked === undefined || isRecord(v.walked)) &&
    (v.visited === undefined || Array.isArray(v.visited)) &&
    (v.bands === undefined || Array.isArray(v.bands))
  );
}

const moveReads = (v: unknown): v is TrailMove =>
  isRecord(v) &&
  isCount(v.s) &&
  isCount(v.day) &&
  (PHASES as readonly unknown[]).includes(v.phase) &&
  isText(v.by) &&
  isText(v.from) &&
  isText(v.to) &&
  (v.with === undefined || (Array.isArray(v.with) && v.with.every(isText))) &&
  (v.via === undefined || (Array.isArray(v.via) && v.via.every(isText)));

/** A stored record (Past Hikes), or none when any of it doesn't read. */
export function readTrail(v: unknown): TrailRecord | undefined {
  if (!isRecord(v) || !Array.isArray(v.sections) || !Array.isArray(v.moves)) return undefined;
  if (!v.sections.length || !v.sections.every(sectionReads) || !v.moves.every(moveReads)) {
    return undefined;
  }
  return { sections: v.sections, moves: v.moves };
}
