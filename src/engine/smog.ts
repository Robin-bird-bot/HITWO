/**
 * Smog (56-custom-black-diamond-and-shop.md, section 14). It isn't a weather:
 * the day's weather goes on under it. In The Blaze (Black Diamond's last
 * area) it comes every afternoon and night; mornings are clear.
 *
 * - **What it covers:** every tile but the clear ones (each hiker's own tile
 *   and the tiles one trail line from it). The map hides what's on a covered
 *   tile (`smogCovers`).
 * - **It takes away what was revealed:** when it rolls in, every tile that
 *   isn't clear forgets: its nodes go back to `?`, a scouted card face down,
 *   a scan or a guess away, and it's marked `fogged`. What's on the tile
 *   doesn't change, so it's the same when it's revealed again.
 * - **Reveals during smog** (a scouting item, an Overlook, a trait, a trail
 *   sign) show a covered tile until the end of that phase (`smogSeen`), then
 *   it's forgotten too. Forgotten tiles stay forgotten when it lifts.
 */
import { AREAS } from '../content/areas';
import { biomeStage, hasAreaLooks } from './areas';
import { PHASES, type GameState, type Phase, type Section, type Tile, type TileId } from './types';

/** The phases smog comes in, where it comes (Custom's Perma Smog adds the morning). */
export const SMOG_PHASES: readonly Phase[] = ['afternoon', 'night'];

/** Whether this part of the trail has smog at all: Black Diamond's last area. */
export function smogHere(state: GameState): boolean {
  return hasAreaLooks(state) && biomeStage(state) >= AREAS.length - 1;
}

/** Whether a phase of a day here has smog (the forecast's `SMOG` badge). */
export const smogIn = (state: GameState, phase: Phase): boolean =>
  smogHere(state) && SMOG_PHASES.includes(phase);

/** Whether it's smog this phase. */
export const smogNow = (state: GameState): boolean => smogIn(state, state.phase);

/** The phase number since the hike started (Day 1 Morning is 0). */
const phaseNumber = (state: Pick<GameState, 'day' | 'phase'>): number =>
  (state.day - 1) * PHASES.length + PHASES.indexOf(state.phase);

/** The clear tiles: each hiker's own tile on the trail, and the tiles one trail line from it. */
export function clearTiles(state: Pick<GameState, 'hikers' | 'section'>): Set<TileId> {
  const here = new Set(
    state.hikers
      .filter((h) => h.status === 'active' || h.status === 'passedOut')
      .map((h) => h.tileId),
  );
  const clear = new Set(here);
  for (const l of state.section.lines) {
    if (here.has(l.a)) clear.add(l.b);
    if (here.has(l.b)) clear.add(l.a);
  }
  return clear;
}

/** A tile revealed during the smog that still shows this phase. */
export const seenThisPhase = (state: GameState, tileId: TileId): boolean =>
  !!state.smogSeen?.some((s) => s.tileId === tileId && s.until >= phaseNumber(state));

/**
 * Whether a tile shows now (56, section 14.3): no smog and not forgotten;
 * clear; or seen this phase.
 */
export function visibleTile(state: GameState, tile: Pick<Tile, 'id' | 'fogged'>): boolean {
  if (clearTiles(state).has(tile.id) || seenThisPhase(state, tile.id)) return true;
  return !smogNow(state) && !tile.fogged;
}

/** The tiles the smog covers right now (none without smog): the map hides what's on them. */
export function smogCovered(state: GameState): Set<TileId> {
  if (!smogNow(state)) return new Set();
  const clear = clearTiles(state);
  return new Set(
    Object.keys(state.section.tiles).filter((id) => !clear.has(id) && !seenThisPhase(state, id)),
  );
}

/** How much is revealed about a tile: nodes, a card face up, a scan or a guess. */
function revealedOf(tile: Tile): number {
  return (
    tile.nodes.filter((n) => n.revealed).length +
    (tile.revealedCard && !tile.revealedCard.hidden ? 1 : 0) +
    (tile.scan ? 1 : 0) +
    (tile.guess?.length ? 1 : 0)
  );
}

/**
 * A tile forgets what was revealed about it. A face-up card left on a
 * visited tile (an opportunity still to be used) isn't scouting, so it stays.
 */
function forget(tile: Tile): void {
  if (!revealedOf(tile)) return;
  for (const n of tile.nodes) n.revealed = false;
  if (tile.revealedCard && !tile.revealedCard.hidden && !tile.visited) {
    tile.revealedCard.hidden = true;
  }
  delete tile.scan;
  delete tile.guess;
  tile.fogged = true;
}

/**
 * The start of a phase (after it changes): sightings from before go, and if
 * it's smog now or it was in the phase that ended, every tile that isn't
 * clear forgets. `wasSmog`: the ended phase had smog.
 */
export function smogPhaseStart(state: GameState, wasSmog: boolean): void {
  const now = phaseNumber(state);
  if (state.smogSeen) {
    state.smogSeen = state.smogSeen.filter((s) => s.until >= now);
    if (!state.smogSeen.length) delete state.smogSeen;
  }
  if (wasSmog || smogNow(state)) forgetCovered(state);
}

/** Every tile that isn't clear or seen this phase forgets; clear ones are known again. */
function forgetCovered(state: GameState): void {
  const clear = clearTiles(state);
  for (const tile of Object.values(state.section.tiles)) {
    if (clear.has(tile.id)) delete tile.fogged;
    else if (!seenThisPhase(state, tile.id)) forget(tile);
  }
}

/**
 * After an action (`before` is the state it started from): a tile revealed
 * again isn't forgotten any more, nor is a clear one; and while it's smog, a
 * covered tile that was just revealed shows until the phase ends.
 */
export function smogAfterAction(state: GameState, before: GameState): void {
  if (!smogHere(state) && !anyFogged(state.section) && !state.smogSeen) return;
  for (const id of clearTiles(state)) delete state.section.tiles[id]?.fogged;
  // A new section or a new phase: this action's reveals were looked after as it changed.
  if (before.sectionIndex !== state.sectionIndex) return;
  if (before.phase !== state.phase || before.day !== state.day) return;
  const smog = smogNow(state);
  // The first hiker into The Blaze in an afternoon or a night: it rolls in now.
  if (smog && !smogNow(before)) {
    forgetCovered(state);
    return;
  }
  const clear = clearTiles(state);
  for (const tile of Object.values(state.section.tiles)) {
    const was = before.section.tiles[tile.id];
    if (!was || revealedOf(tile) <= revealedOf(was)) continue;
    delete tile.fogged;
    if (smog && !clear.has(tile.id) && !seenThisPhase(state, tile.id)) {
      state.smogSeen = [...(state.smogSeen ?? []), { tileId: tile.id, until: phaseNumber(state) }];
    }
  }
}

const anyFogged = (section: Section): boolean => Object.values(section.tiles).some((t) => t.fogged);
