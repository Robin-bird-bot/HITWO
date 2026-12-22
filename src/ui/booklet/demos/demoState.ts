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
  type Line,
  type LineKind,
  type Tile,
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

/**
 * The movement demo's trail (78, section 6.1, `move`): the trailhead, a fork
 * (A and B), and three tiles past it, with one line of each kind:
 *
 *       C   D   E
 *        \ /     \
 *         A       B
 *          \     /
 *        trailhead
 *
 * T–A normal, T–B paved, A–C steep, A–D muddy, B–E rough. The tiles are the
 * demo trail's own, moved and made quiet; its checkpoint stays in the section
 * (the engine wants one) but joins nothing and isn't drawn.
 */
export const MOVE_TILES = ['m-head', 'm-a', 'm-b', 'm-c', 'm-d', 'm-e'] as const;
export const MOVE_LINES: readonly { a: string; b: string; kind: LineKind }[] = [
  { a: 'm-head', b: 'm-a', kind: 'normal' },
  { a: 'm-head', b: 'm-b', kind: 'paved' },
  { a: 'm-a', b: 'm-c', kind: 'steep' },
  { a: 'm-a', b: 'm-d', kind: 'muddy' },
  { a: 'm-b', b: 'm-e', kind: 'rough' },
];
/** Where each tile sits: its row (0 at the bottom) and column (two a hex). */
const MOVE_SPOTS: Record<(typeof MOVE_TILES)[number], { row: number; col: number }> = {
  'm-head': { row: 0, col: 0 },
  'm-a': { row: 1, col: -1 },
  'm-b': { row: 1, col: 1 },
  'm-c': { row: 2, col: -2 },
  'm-d': { row: 2, col: 0 },
  'm-e': { row: 2, col: 2 },
};

/** The movement demo's game: the little trail, everyone on its trailhead, Day 1 Morning. */
export function moveGame(): GameState {
  const s = quietTrail(demoGame());
  const sec = s.section;
  const head = sec.tiles[sec.trailheadId]!;
  const goal = sec.tiles[sec.checkpointId]!;
  // Plain tiles with nodes, for the five past the trailhead.
  const plain = Object.values(sec.tiles).filter((t) => t.kind === 'normal' && t.nodes.length);
  const tiles: Record<TileId, Tile> = {};
  MOVE_TILES.forEach((id, i) => {
    const from = i === 0 ? head : plain[(i - 1) % plain.length]!;
    tiles[id] = { ...structuredClone(from), id, ...MOVE_SPOTS[id] };
  });
  // Out of the way, on the bottom row: never joined, never drawn.
  tiles[goal.id] = { ...goal, row: 0, col: 12 };
  const lines: Line[] = MOVE_LINES.map((l, i) => ({ id: `m-line-${i}`, ...l }));
  s.section = { ...sec, tiles, lines, trailheadId: 'm-head' };
  delete s.section.pool;
  delete s.section.infoboard;
  // The recap's record is of the map this one replaced.
  delete s.trail;
  for (const h of s.hikers) h.tileId = 'm-head';
  return s;
}

/**
 * The scavenge demo's game (78, section 6.1, `scavenge`): a quiet trail with
 * everyone on a tile with Forest and River nodes (or, failing that, the
 * first tile with nodes next to the trailhead).
 */
export function scavengeGame(): GameState {
  const s = quietTrail(demoGame());
  const both = Object.values(s.section.tiles).find(
    (t) =>
      t.kind === 'normal' &&
      t.nodes.some((n) => n.type === 'forest') &&
      t.nodes.some((n) => n.type === 'river'),
  );
  return debugOp(s, { kind: 'gatherAt', tileId: both?.id ?? workTile(s) });
}
