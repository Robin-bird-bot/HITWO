/**
 * The Storm (54-difficulty-storm-and-food.md, section 6). A hike carries its
 * storm rule (`state.rules.storm`, saved when it's made): Hard has a storm in
 * its last biome, Black Diamond in every biome (its one long Nightmare Lands
 * trail), faster over the last third and catching up at each area
 * (56-custom-black-diamond-and-shop.md, section 13).
 *
 * In a biome with the storm, it starts behind the trailhead (row −1) and moves
 * up each morning, covering every tile on the rows it has reached. At the
 * start of every phase, each hiker on a covered tile gets Lost (3 the first
 * time, then +1) and loses that much Energy. Lost lasts the whole hike.
 */
import { BALANCE } from '../config/balance';
import { areaOfRow, partOfRow } from './areas';
import { onLoop } from './endless';
import { pushEvent } from './log';
import { lastSectionIndex } from './run';
import { changeStat } from './stats';
import type { GameState, Section, Tile } from './types';

const S = BALANCE.storm;

/** The storm's speed-up is over the trail's last third (56, section 13.1). */
const THIRDS = 3;

/** The cause on the Energy a hiker loses in the storm (the log folds it into the storm's line). */
export const STORM_CAUSE = 'The storm';

/** Whether a section of this hike has the storm, by the hike's own rule. */
export function stormInSection(
  state: Pick<GameState, 'rules' | 'runBiomes'>,
  index: number,
): boolean {
  switch (state.rules.storm) {
    case 'everyBiome':
      return true;
    case 'lastBiome':
      return index === lastSectionIndex(state);
    default:
      return false;
  }
}

/**
 * Whether the storm is fast now: Black Diamond's, once its front reaches the
 * last third of the trail (56-custom-black-diamond-and-shop.md, section
 * 13.1). With three biomes of the same length, the last third is the last
 * biome, so an older try plays as it did.
 */
export function stormFast(
  state: Pick<
    GameState,
    'rules' | 'runBiomes' | 'sectionIndex' | 'sectionRows' | 'storm' | 'endless'
  >,
): boolean {
  if (!state.rules.stormFastLastThird) return false;
  // Endless: each loop is all last third (56, section 15.5).
  if (onLoop(state)) return true;
  return partOfRow(state, state.storm?.row ?? -1, THIRDS) >= THIRDS - 1;
}

/** Rows the storm moves each morning here: [1], or [2] over Black Diamond's last third. */
export function stormRowsADay(
  state: Pick<
    GameState,
    'rules' | 'runBiomes' | 'sectionIndex' | 'sectionRows' | 'storm' | 'endless'
  >,
): number {
  return stormFast(state) ? S.fastRowsPerDay : S.rowsPerDay;
}

/** The checkpoint's row: the storm goes no further. */
export const checkpointRow = (section: Section): number =>
  section.tiles[section.checkpointId]?.row ??
  Math.max(0, ...Object.values(section.tiles).map((t) => t.row));

/** Whether the storm covers a tile. */
export const stormCovers = (state: Pick<GameState, 'storm'>, tile: Pick<Tile, 'row'>): boolean =>
  !!state.storm && tile.row <= state.storm.row;

/**
 * A section begins: the storm (if this section has one) waits behind the
 * trailhead. `fresh`: after the station's free night, its first morning
 * doesn't move it.
 */
export function startStorm(state: GameState, fresh: boolean): void {
  delete state.stormCatchUp;
  if (stormInSection(state, state.sectionIndex)) {
    state.storm = { row: -1, ...(fresh ? { fresh: true as const } : {}) };
    // Where it gets faster (an older Black Diamond's Biome 3), the notice shows again with its extra line.
    // Not on Endless's loops: it was fast already.
    if (stormFast(state) && !state.endless) delete state.stormNoticed;
  } else {
    delete state.storm;
  }
}

/**
 * A morning (after the pop-up shop moves): the storm moves up, but not on a
 * biome's first morning. After a new area was reached (56, section 13.2) it
 * catches up to the area's line instead, then waits a day. When it gets
 * faster (Black Diamond's last third), the notice shows again.
 */
export function stormMorning(state: GameState): void {
  const storm = state.storm;
  const catchUp = state.stormCatchUp;
  delete state.stormCatchUp;
  if (!storm) return;
  const wasFast = stormFast(state);
  if (catchUp) {
    const rows = Math.min(catchUp.row, checkpointRow(state.section)) - storm.row;
    if (rows > 0) {
      storm.row += rows;
      pushEvent(state, {
        kind: 'stormCaughtUp',
        area: areaOfRow(state, storm.row + 1),
        row: storm.row,
      });
    }
    // It waits a day ([1]), as on a biome's first morning.
    const wait = S.catchUpWaitDays;
    if (wait > 1) storm.fresh = wait;
    else if (wait === 1) storm.fresh = true;
    else delete storm.fresh;
  } else if (storm.fresh) {
    const left = (storm.fresh === true ? 1 : storm.fresh) - 1;
    if (left > 0) storm.fresh = left;
    else delete storm.fresh;
    return;
  } else {
    const top = checkpointRow(state.section);
    const rows = Math.min(stormRowsADay(state), top - storm.row);
    if (rows <= 0) return;
    storm.row += rows;
    pushEvent(state, { kind: 'stormMoved', rows, row: storm.row });
  }
  if (!wasFast && stormFast(state)) delete state.stormNoticed;
}

/**
 * The start of a phase (the morning after the storm moves, the afternoon, the
 * night): each hiker on a covered tile, passed out or not, gets Lost and loses
 * that much Energy through the usual stat change. Checked-in hikers are safe.
 */
export function stormCatch(state: GameState): void {
  if (!state.storm) return;
  for (const h of state.hikers) {
    if (h.status !== 'active' && h.status !== 'passedOut') continue;
    const tile = state.section.tiles[h.tileId];
    if (!tile || !stormCovers(state, tile)) continue;
    h.lost = h.lost > 0 ? h.lost + S.lostEachPhase : S.lostFirst;
    pushEvent(state, { kind: 'stormCaught', hikerId: h.id, lost: h.lost });
    changeStat(state, h, 'energy', -h.lost, STORM_CAUSE);
  }
}

/** A hiker standing in the storm right now (their Lost chip shows). */
export function inStorm(state: Pick<GameState, 'storm' | 'section'>, tileId: string): boolean {
  const tile = state.section.tiles[tileId];
  return !!tile && stormCovers(state, tile);
}

/** The row the storm reaches tomorrow (the map's dashed line), or null when it can't move. */
export function stormTomorrow(state: GameState): number | null {
  const storm = state.storm;
  if (!storm) return null;
  // Catching up to an area's line (56, section 13.2).
  if (state.stormCatchUp) {
    return Math.max(storm.row, Math.min(state.stormCatchUp.row, checkpointRow(state.section)));
  }
  if (storm.fresh) return storm.row;
  const next = Math.min(storm.row + stormRowsADay(state), checkpointRow(state.section));
  return next > storm.row ? next : null;
}
