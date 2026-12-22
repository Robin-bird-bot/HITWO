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
  craftRecipe,
  createGame,
  seedRng,
  xpForLevel,
  type DebugOp,
  type GameEvent,
  type GameState,
  type HikerSetup,
  type ItemTypeName,
  type Line,
  type LineKind,
  type NodeKind,
  type Phase,
  type Recipe,
  type ResourceId,
  type SpecialSpace,
  type Tile,
  type TileId,
} from '../../../engine';
import { adjacentTileIds } from '../../../engine/map';
import { ITEMS } from '../../../content/items';
import { RESOURCES } from '../../../content/resources';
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

/**
 * The traits demo's two hikes (81, section 7, `traits`): the four starters on
 * their first paths, but Ellie on her Entertainer path, for Singer; then
 * Wyatt and Ellie on another path each.
 */
export const TRAIT_STARTS: readonly Starts[] = [
  { ellie: 'ellie-entertainer' },
  { wyatt: 'wyatt-daredevil', ellie: 'ellie-scavenger' },
];
export const traitsGame = (starts: Starts): GameState =>
  createGame({
    seed: DEMO_SEED,
    hikers: startingParty([...DEMO_PARTY], { ...demoStarts(), ...starts }),
    biome: 'meadow',
  });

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

/**
 * Leveling Up's night (81, section 7, `levelup`): the party has just reached
 * this level, and its roll is waiting. Another `seed`, another landing.
 */
export function levelUpGame(level: number, seed: number): GameState {
  const s = atNight(quietTrail(demoGame()));
  s.party = { xp: xpForLevel(level), level, points: 0, rolls: [level] };
  s.rng = seedRng(seed);
  return s;
}

/** The made-up hike in the trail pass's first slot (81, section 7, `pass`): its fourth day. */
export function slotGame(): GameState {
  const s = structuredClone(demoGame());
  s.day = 4;
  return s;
}

/** Skill Trails' night (81, section 7, `trails`): party level 6, and 6 points for Finn to spend. */
export function trailsGame(): GameState {
  const s = atNight(quietTrail(demoGame()));
  s.party = { xp: xpForLevel(6), level: 6, points: 6 };
  return s;
}

/** Night on the same trail, everyone still to act. */
export const atNight = (state: GameState): GameState =>
  debugOp(state, { kind: 'skipToPhase', phase: 'night' });

/** The challenge demo's game: Trail Blazes, an easy Tier I game (one hiker at a time, one tap). */
export const DEMO_GAME = 'trail-blazes';
/** The opportunity demo's: Hiker Dice. */
export const DEMO_OPPORTUNITY = 'hiker-dice';

/**
 * The booklet's own trail (81-booklet-second-edition.md, section 6): one
 * little section of 7 tiles, with one line of each kind, for Movement, the
 * Action Wheel and Day and Night, so its land is drawn once for all three.
 *
 *              F
 *             /
 *       C   D   E
 *        \ /     \
 *         A       B
 *          \     /
 *        trailhead
 *
 * T–A normal, T–B paved, A–C steep, A–D muddy, B–E rough, D–F normal. C is a
 * Campsite, D a Challenge tile and E has the Cap node. The tiles are the demo
 * trail's own, moved and made quiet: landing on them opens nothing. Its
 * checkpoint stays in the section (the engine wants one) but joins nothing
 * and is never drawn (`trailSection`).
 */
export const TRAIL_TILES = ['t-head', 't-a', 't-b', 't-c', 't-d', 't-e', 't-f'] as const;
export const TRAIL_LINES: readonly { a: string; b: string; kind: LineKind }[] = [
  { a: 't-head', b: 't-a', kind: 'normal' },
  { a: 't-head', b: 't-b', kind: 'paved' },
  { a: 't-a', b: 't-c', kind: 'steep' },
  { a: 't-a', b: 't-d', kind: 'muddy' },
  { a: 't-b', b: 't-e', kind: 'rough' },
  { a: 't-d', b: 't-f', kind: 'normal' },
];
/**
 * Where each tile sits (its row, 0 at the bottom, and its column, two a hex)
 * and what's on it. Its first node shows; the rest are "?" until someone's there.
 */
const TRAIL_SPOTS: Record<
  (typeof TRAIL_TILES)[number],
  { row: number; col: number; nodes: readonly NodeKind[]; special?: SpecialSpace }
> = {
  't-head': { row: 0, col: 0, nodes: [] },
  't-a': { row: 1, col: -1, nodes: ['mountain', 'forest'] },
  't-b': { row: 1, col: 1, nodes: ['river', 'mountain'] },
  't-c': { row: 2, col: -2, nodes: ['wildlife', 'forest'], special: 'campsite' },
  't-d': { row: 2, col: 0, nodes: ['mountain'], special: 'challenge' },
  't-e': { row: 2, col: 2, nodes: ['caps', 'forest'] },
  't-f': { row: 3, col: 1, nodes: ['forest', 'river'] },
};

/** The booklet's trail, everyone on its trailhead, Day 1 Morning, with a clear sky. */
export function trailGame(): GameState {
  const s = quietTrail(demoGame());
  const sec = s.section;
  const head = sec.tiles[sec.trailheadId]!;
  const goal = sec.tiles[sec.checkpointId]!;
  const plain = Object.values(sec.tiles).find((t) => t.kind === 'normal')!;
  const tiles: Record<TileId, Tile> = {};
  for (const id of TRAIL_TILES) {
    const { row, col, nodes, special } = TRAIL_SPOTS[id];
    if (id === 't-head') {
      tiles[id] = { ...structuredClone(head), id, row, col };
      continue;
    }
    tiles[id] = {
      id,
      row,
      col,
      kind: plain.kind,
      special: special ?? null,
      nodes: nodes.map((type, i) => ({ type, revealed: i === 0 })),
      quiet: true,
    };
  }
  // Out of the way, on the bottom row: never joined, never drawn.
  tiles[goal.id] = { ...goal, row: 0, col: 12 };
  const lines: Line[] = TRAIL_LINES.map((l, i) => ({ id: `t-line-${i}`, ...l }));
  s.section = { ...sec, tiles, lines, trailheadId: 't-head' };
  // A spell of 2 clear days, then rain (a weather lasts 1 to 3).
  s.weather = { ...s.weather, today: 'clear', ahead: ['clear', 'rain', 'rain', 'wind'] };
  delete s.section.pool;
  delete s.section.infoboard;
  // The recap's record is of the map this one replaced.
  delete s.trail;
  for (const h of s.hikers) h.tileId = 't-head';
  return s;
}

/**
 * Movement's hike (83-movement-crossroads-and-logjam.md, section 1): Wyatt
 * alone on the trail. The others aren't in it until MOVE ALL adds them, so
 * the game's own rules say who's on his tile.
 */
export function moveGame(): GameState {
  return withoutOthers(trailGame());
}

/** MOVE ALL: Mom, Finn and Ellie on Wyatt's tile, as they are now or fresh from the trailhead. */
export function withOthers(state: GameState): GameState {
  const s = structuredClone(state);
  const { tileId } = demoHiker(s, 'wyatt');
  s.hikers = trailGame().hikers.map((fresh) => ({
    ...(s.hikers.find((h) => h.id === fresh.id) ?? fresh),
    tileId,
  }));
  return s;
}

/** ALONE: only Wyatt again. */
export function withoutOthers(state: GameState): GameState {
  const s = structuredClone(state);
  s.hikers = s.hikers.filter((h) => h.id === 'wyatt');
  return s;
}

/** Whether Mom, Finn and Ellie are all on Wyatt's tile (some may have stayed behind). */
export const allWithWyatt = (state: GameState): boolean =>
  DEMO_PARTY.every(
    (id) => state.hikers.find((h) => h.id === id)?.tileId === demoHiker(state, 'wyatt').tileId,
  );

/** The trail as it's drawn: without the checkpoint the engine wants. */
export function trailSection(state: GameState): GameState['section'] {
  const tiles = { ...state.section.tiles };
  delete tiles[state.section.checkpointId];
  return { ...state.section, tiles };
}

/** Everyone on one of the trail's tiles. */
export const trailGameAt = (tileId: (typeof TRAIL_TILES)[number]): GameState =>
  debugOp(trailGame(), { kind: 'gatherAt', tileId });

/**
 * How to Play's hike (81, section 7, `day`): Mom, Wyatt and Finn on the
 * trail, and nights with no night events, so ending one only starts the day.
 */
export function dayGame(): GameState {
  const s = trailGame();
  s.hikers = s.hikers.filter((h) => h.id !== 'ellie');
  s.noNightEvents = true;
  return s;
}

/** What can be on Wyatt's tile in the scavenge demo. */
export const SCAVENGE_NODES: readonly NodeKind[] = [
  'forest',
  'river',
  'wildlife',
  'mountain',
  'caps',
];

/**
 * The scavenge demo's game (81, section 7, `scavenge`): everyone on one tile
 * with just these nodes. `turn` changes the seed, so AGAIN deals other cards.
 */
export function scavengeGameWith(nodes: readonly NodeKind[], turn = 0): GameState {
  const s = trailGameAt('t-a');
  s.section.tiles['t-a']!.nodes = nodes.map((type) => ({ type, revealed: true }));
  s.rng = seedRng(DEMO_SEED + turn);
  return s;
}

/** One hiker of the demo party, on their own. */
const only = (state: GameState, id: string): GameState => ({
  ...state,
  hikers: state.hikers.filter((h) => h.id === id),
});

/** Resources that pay a recipe: its first choice for a named part, and different ones for a broad part. */
function payFor(recipe: Recipe): Partial<Record<ResourceId, number>> {
  const pay: Partial<Record<ResourceId, number>> = {};
  const add = (id: ResourceId, n = 1) => {
    pay[id] = (pay[id] ?? 0) + n;
  };
  for (const part of recipe) if (part.ids?.[0]) add(part.ids[0], part.n);
  for (const part of recipe) {
    if (part.ids) continue;
    const fits = RESOURCES.filter((r) => part.any || part.nodes?.includes(r.node));
    // Ones the recipe doesn't name first, so the bench shows a mix.
    const ids = [...fits.filter((r) => !pay[r.id]), ...fits].map((r) => r.id);
    for (let i = 0; i < part.n; i++) add(ids[i % ids.length]!);
  }
  return pay;
}

/** The crafting demo's game (81, section 7, `craft`): Wyatt alone at the trailhead. */
export const craftGame = (): GameState => only(trailGame(), 'wyatt');

/**
 * Ready to craft: Wyatt rested, with exactly what one of these takes, and
 * room in his bag for it (the oldest thing he made goes).
 */
export function craftReady(state: GameState, type: ItemTypeName): GameState {
  const s = structuredClone(state);
  const wyatt = demoHiker(s, 'wyatt');
  delete s.crafting;
  wyatt.acted = false;
  wyatt.stats.energy = 10;
  wyatt.inventory.resources = {};
  wyatt.inventory.bag = wyatt.inventory.bag.slice(-3);
  const recipe = craftRecipe(s, wyatt, type, undefined, 1);
  return recipe
    ? debugOp(s, { kind: 'giveResources', hikerId: 'wyatt', resources: payFor(recipe) })
    : s;
}

/**
 * Your Pack's game (81, section 7, `bag`): Wyatt and Finn on one tile, a
 * jacket, a snack, a drink and a tent in Wyatt's bag, and a little to refill.
 */
export function packGame(): GameState {
  let s = trailGameAt('t-a');
  s.hikers = s.hikers.filter((h) => h.id === 'wyatt' || h.id === 'finn');
  for (const h of s.hikers) h.stats = { ...h.stats, energy: 7, appetite: 6 };
  for (const itemId of ['rainJacket', 'trailMix', 'waterBottle', 'tent']) {
    s = debugOp(s, { kind: 'giveItem', hikerId: 'wyatt', itemId, quality: 3 });
  }
  return s;
}

/** Day and Night's game (81, section 7, `phases`): camp on the Campsite, and Mom a tile away. */
export function campGame(phase: Phase = 'morning'): GameState {
  const s = trailGameAt('t-c');
  demoHiker(s, 'mom').tileId = 't-d';
  return debugOp(s, { kind: 'skipToPhase', phase });
}

/** The night events its trailcam shows, each with what it's known for doing. */
export const TRAILCAM: readonly { creatureId: string; does: string }[] = [
  { creatureId: 'raccoons', does: 'stealCaps' },
  { creatureId: 'foxes', does: 'foodOne' },
  { creatureId: 'bears', does: 'stealAll' },
];

export interface TrailcamNight {
  /** The party after it. */
  state: GameState;
  event: Extract<GameEvent, { kind: 'nightEvent' }>;
}

/**
 * One night on that trail, run by the engine: Wyatt keeps watch, so he, Finn
 * and Ellie are safe, and the creature finds Mom. Seeds are tried in order
 * until it does what it's known for.
 */
export function trailcamNight({ creatureId, does }: (typeof TRAILCAM)[number]): TrailcamNight {
  let s = campGame('night');
  s.caps = 12;
  s = debugOp(s, { kind: 'giveItem', hikerId: 'mom', itemId: 'trailMix', quality: 3 });
  s = debugOp(s, { kind: 'giveResources', hikerId: 'mom', resources: { wood: 2, fish: 2 } });
  s = applyAction(s, { type: 'keepWatch', hikerId: 'wyatt' });
  s = debugOp(s, { kind: 'forceNight', creatureId, hit: 'mom' });
  let night: TrailcamNight | undefined;
  for (let turn = 0; turn < 60; turn++) {
    const state = debugOp({ ...s, rng: seedRng(DEMO_SEED + turn) }, { kind: 'runNight' });
    const event = state.log.findLast((e) => e.kind === 'nightEvent');
    if (event?.kind !== 'nightEvent' || !event.hits.length) continue;
    night = { state, event };
    if (event.hits[0]?.outcomeId === does) break;
  }
  if (!night) throw new Error(`No demo night for "${creatureId}".`);
  return night;
}

/** The example station's caps (81, section 7, `station`). TODO(wyatt): [30]. */
const STATION_CAPS = 30;

/**
 * The example station (81, section 7, `station`): Wyatt checked in at Finn's
 * station, its real stock cut down to two items, a bundle and a blueprint,
 * with a snack and some resources of his own to sell.
 */
export function stationGame(): GameState {
  let s = only(trailGame(), 'wyatt');
  s = debugOp(s, { kind: 'giveItem', hikerId: 'wyatt', itemId: 'trailMix', quality: 3 });
  s = debugOp(s, {
    kind: 'giveResources',
    hikerId: 'wyatt',
    resources: { wood: 4, fish: 2, metal: 3 },
  });
  s = debugOp(s, { kind: 'openStation', themeId: 'finn' });
  const station = s.station!;
  // Ones the party can pay for; the two items of different types.
  const pay = <T extends { price: number }>(offers: readonly T[]): T[] =>
    offers.filter((o) => o.price > 0 && o.price <= STATION_CAPS);
  const [first, ...others] = pay(station.items);
  const typeOf = (o: typeof first) => ITEMS[o?.item?.itemId ?? '']?.type;
  const second = others.find((o) => typeOf(o) !== typeOf(first)) ?? others[0];
  station.items = [first, second].flatMap((o) => o ?? []);
  station.bundles = pay(station.bundles).slice(0, 1);
  station.blueprints = pay(station.blueprints).slice(0, 1);
  delete station.special;
  s.caps = STATION_CAPS;
  return s;
}
