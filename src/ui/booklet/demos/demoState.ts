/**
 * The booklet demos' own little games (78-the-booklet.md, section 6): a
 * fixed seed and the four starters, Mom, Wyatt, Finn and Ellie, each on
 * their first path, in the Meadow. Pure: built from scratch every time, then
 * changed only with the engine's `applyAction`. Nothing here touches the
 * app's game store, the pass or a save.
 *
 * Moved from the old tutorial's `src/tutorial/setups.ts` (section 9).
 */
import {
  applyAction,
  createGame,
  type DebugOp,
  type GameState,
  type HikerSetup,
  type TileId,
} from '../../../engine';
import { adjacentTileIds } from '../../../engine/map';
import { TREES_BY_HIKER } from '../../../content/trails/trees';
import { startingParty, type Starts } from '../../select/selection';

/** The demos' seed: the same trail every time. */
export const DEMO_SEED = 4242;

/** Mom first, so she's the one picked when a demo opens. */
export const DEMO_PARTY = ['mom', 'wyatt', 'finn', 'ellie'] as const;

/** Each hiker on their first path. */
export function demoStarts(): Starts {
  const starts: Record<string, string> = {};
  for (const id of DEMO_PARTY) {
    const first = TREES_BY_HIKER.get(id)?.trees[0]?.id;
    if (first) starts[id] = first;
  }
  return starts;
}

export const demoParty = (): HikerSetup[] => startingParty([...DEMO_PARTY], demoStarts());

/** A demo's hike as it starts: Day 1 Morning, everyone on the trailhead. */
export const demoGame = (): GameState =>
  createGame({ seed: DEMO_SEED, hikers: demoParty(), biome: 'meadow' });

/** No cards and no special spaces: moving only moves (nothing opens in a demo by surprise). */
export function quietTrail(state: GameState): GameState {
  const s = structuredClone(state);
  for (const tile of Object.values(s.section.tiles)) {
    if (tile.id === s.section.trailheadId || tile.id === s.section.checkpointId) continue;
    tile.quiet = true;
    tile.special = null;
    delete tile.revealedCard;
    delete tile.opportunity;
  }
  return s;
}

/** A debug action (the backtick panel's tools), applied. */
export const debugOp = (state: GameState, op: DebugOp): GameState =>
  applyAction(state, { type: 'debug', op });

/** A hiker of the demo party. */
export function demoHiker(state: GameState, id: string) {
  const h = state.hikers.find((x) => x.id === id);
  if (!h) throw new Error(`No hiker "${id}" in the demo party.`);
  return h;
}

/** The first tile next to the trailhead with resource nodes: somewhere to work. */
export function workTile(state: GameState): TileId {
  const id = adjacentTileIds(state.section, state.section.trailheadId).find((t) =>
    state.section.tiles[t]?.nodes.some((n) => n.type !== 'caps'),
  );
  if (!id) throw new Error('The demo trail has no node tile next to the trailhead.');
  return id;
}

/** A quiet trail, with everyone on a tile with resource nodes: Scavenge and Tend work. */
export function workingGame(): GameState {
  const s = quietTrail(demoGame());
  return debugOp(s, { kind: 'gatherAt', tileId: workTile(s) });
}

/** Night on the same trail, everyone still to act. */
export const atNight = (state: GameState): GameState =>
  debugOp(state, { kind: 'skipToPhase', phase: 'night' });

/** The challenge demo's game: Trail Blazes, an easy Tier I game (one hiker at a time, one tap). */
export const DEMO_GAME = 'trail-blazes';
/** The opportunity demo's: Hiker Dice. */
export const DEMO_OPPORTUNITY = 'hiker-dice';
