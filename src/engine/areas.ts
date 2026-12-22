/**
 * Areas and fixed tiers (56-custom-black-diamond-and-shop.md, sections 11, 13
 * and 18).
 *
 * - **Fixed tiers:** a level's `fixedTiers` cuts the whole trail's middle rows
 *   into that many equal parts, each part's tier (Black Diamond `[3, 4, 5]`).
 *   A tile's tier is read by its row on the whole trail, whatever its biome.
 * - **Areas:** on a one-biome hike the trail's thirds are its areas (Black
 *   Diamond's The Ashes, The Embers and The Blaze); on a longer hike with
 *   fixed tiers, each part is one. Where an area starts inside a section,
 *   the map draws its line, and the first hiker to cross it raises the area
 *   reached (`state.stage`), plays the banner and sets the storm to catch up.
 * - **The stage:** on a one-biome hike, the area reached stands in for the
 *   biome's place in the hike (`biomeStage`): what's found and crafted, the
 *   challenge pool and tier tables, the music, the backdrop and smog.
 */
import { AREAS, areaDef } from '../content/areas';
import { BALANCE } from '../config/balance';
import { difficultyOf } from '../config/difficulty';
import { onLoop } from './endless';
import { healPartyInjury } from './injuries';
import { pushEvent } from './log';
import { runBiomes } from './run';
import type { GameState, Tile, TrailBand } from './types';

type TrailView = Pick<GameState, 'runBiomes' | 'sectionRows' | 'sectionIndex'>;

/** The whole trail's middle rows: every biome's. */
export const trailMiddleRows = (state: Pick<GameState, 'runBiomes' | 'sectionRows'>): number =>
  runBiomes(state).length * Math.max(1, state.sectionRows);

/**
 * A row's place among the whole trail's middle rows, from 0 (Biome 1's first
 * middle row). A trailhead counts as its section's first middle row, and a
 * checkpoint as its last.
 */
export function trailIndex(
  state: TrailView,
  row: number,
  sectionIndex: number = state.sectionIndex,
): number {
  const n = Math.max(1, state.sectionRows);
  return sectionIndex * n + (Math.max(1, Math.min(n, row)) - 1);
}

/** Which of `parts` equal parts of the whole trail a row is in, from 0. */
export function partOfRow(
  state: TrailView,
  row: number,
  parts: number,
  sectionIndex: number = state.sectionIndex,
): number {
  if (parts <= 1) return 0;
  const total = trailMiddleRows(state);
  const part = Math.floor((trailIndex(state, row, sectionIndex) * parts) / total);
  return Math.max(0, Math.min(parts - 1, part));
}

/** The hike's fixed tiers, if it has them. */
export const fixedTiersOf = (state: GameState): readonly number[] | null => {
  // Endless's loops: every challenge Tier V (56, section 15.5).
  const tiers = onLoop(state) ? BALANCE.endless.tiers : difficultyOf(state).fixedTiers;
  return tiers?.length ? tiers : null;
};

/** The tier every challenge on this row plays at, when the hike has fixed tiers (56, section 18.1). */
export function fixedTierAt(
  state: GameState,
  row: number,
  sectionIndex: number = state.sectionIndex,
): number | null {
  const tiers = fixedTiersOf(state);
  if (!tiers) return null;
  return tiers[partOfRow(state, row, tiers.length, sectionIndex)] ?? null;
}

/** A one-biome hike: its thirds stand in for biomes. */
export const oneBiome = (state: Pick<GameState, 'runBiomes'>): boolean =>
  runBiomes(state).length === 1;

/**
 * How many areas the trail is cut into: a one-biome hike's thirds; a longer
 * hike with fixed tiers, one a part; otherwise none (1).
 */
export function areaParts(state: GameState): number {
  // Endless's loops are all The Blaze: no lines (56, section 15.2).
  if (onLoop(state)) return 1;
  if (oneBiome(state)) return AREAS.length;
  const tiers = fixedTiersOf(state);
  return tiers && tiers.length > 1 ? tiers.length : 1;
}

/**
 * A one-biome trail's first area, in middle rows (Black Diamond's The Ashes,
 * rows 1 to 7): what the first biome keeps out (extreme spaces) stays out of
 * these rows only (56, section 11).
 */
export const firstAreaRows = (middleRows: number): number =>
  Math.ceil(Math.max(1, middleRows) / AREAS.length);

/** The area a row of this section is in, from 0. */
export const areaOfRow = (state: GameState, row: number): number =>
  partOfRow(state, row, areaParts(state));

/**
 * The rows of this section where a new area starts: Black Diamond's 8 and 15.
 * An area that starts with its section (a new biome) has no line.
 */
export function areaLines(state: GameState): { row: number; area: number }[] {
  const parts = areaParts(state);
  if (parts <= 1) return [];
  const lines: { row: number; area: number }[] = [];
  const n = Math.max(1, state.sectionRows);
  for (let row = 2; row <= n; row++) {
    const area = partOfRow(state, row, parts);
    if (area > partOfRow(state, row - 1, parts)) lines.push({ row, area });
  }
  return lines;
}

/**
 * The area reached, standing in for the biome's place in the hike (56,
 * section 18.2): `state.stage` on a one-biome hike, `sectionIndex` on any
 * other.
 */
export const biomeStage = (
  state: Pick<GameState, 'runBiomes' | 'stage' | 'sectionIndex'>,
): number => (oneBiome(state) ? Math.max(0, state.stage ?? 0) : state.sectionIndex);

/**
 * Black Diamond's looks by area (56, section 11.4): the three palettes, the
 * backdrop's grades, the music by area and smog in the last. Only on the
 * Nightmare Lands' one long trail (an older three-biome try has none).
 */
export const hasAreaLooks = (state: GameState): boolean =>
  difficultyOf(state).areaLooks && oneBiome(state);

/**
 * The Illustrated map's land by area (56, section 11.4): The Ashes' palette
 * from the trailhead, then each area's from its line. None without area looks.
 */
export function landBands(state: GameState): TrailBand[] | undefined {
  if (!hasAreaLooks(state)) return undefined;
  // Endless's loops are all The Blaze (56, section 15.2).
  if (onLoop(state)) return [{ fromRow: 0, palette: areaDef(biomeStage(state)).palette }];
  return [
    { fromRow: 0, palette: areaDef(0).palette },
    ...areaLines(state).map((l) => ({ fromRow: l.row, palette: areaDef(l.area).palette })),
  ];
}

/** The tier the banner and signs name for an area: the fixed tier there, or the section's. */
export function areaTier(state: GameState, area: number): number {
  const tiers = fixedTiersOf(state);
  if (tiers) {
    const parts = areaParts(state);
    // The area's first row on the whole trail, and the fixed tier there.
    const total = trailMiddleRows(state);
    const first = Math.ceil((area * total) / parts);
    return tiers[Math.min(tiers.length - 1, Math.floor((first * tiers.length) / total))] ?? 5;
  }
  return state.section.tier;
}

/**
 * A hiker entered a tile: past an area's line, the area reached goes up (56,
 * sections 11.3 and 18.2). On a one-biome hike, what's found and crafted
 * rises with it (`section.tier`). When the area starts inside this section,
 * the banner plays (an `areaReached` event) and the storm, if this section
 * has one and the level says so, catches up to the line at the next dawn.
 */
export function reachArea(state: GameState, tile: Pick<Tile, 'row'>): void {
  // Endless stays in The Blaze.
  if (state.endless) return;
  const parts = areaParts(state);
  if (parts <= 1) return;
  const area = partOfRow(state, tile.row, parts);
  // The area this section starts in: reaching it isn't news (a new biome says so).
  const start = partOfRow(state, 1, parts);
  const was = Math.max(state.stage ?? 0, start);
  if (area <= was) {
    if (state.stage === undefined || state.stage < was) state.stage = was;
    return;
  }
  state.stage = area;
  if (oneBiome(state)) state.section.tier = Math.max(state.section.tier, area + 1);
  pushEvent(state, { kind: 'areaReached', area, tier: areaTier(state, area) });
  // Black Diamond's party injuries: a new area heals one (59, section 3).
  healPartyInjury(state);
  const line = areaLines(state).find((l) => l.area === area);
  if (line && state.storm && difficultyOf(state).stormCatchUp) {
    state.stormCatchUp = { row: line.row - 1 };
  }
}
