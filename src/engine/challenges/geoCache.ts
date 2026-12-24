/**
 * The Geocache (76-daily-paths-geocache-and-gallery.md, section 3; words in
 * 76-game-text.md, "The Geocache").
 *
 * - OPEN THE GEOCACHE (free, like the Merchant) rolls everything at once:
 *   1 to 4 capsules, each a type (tool, clothes, food or trinket), a tier
 *   (the tile's, shifted by how many hikers stand there: fewer hikers,
 *   better finds) and an item of it at the crates' Quality.
 * - The active hikers on the tile open them in party order, one each. Past
 *   the last capsule, a hiker gets none.
 * - Each opener gives the item to a hiker on the tile with room in their bag
 *   (or, when every bag there is full, leaves it: it's lost).
 * - CONTINUE closes it. The tile is opened for good, and capsules nobody
 *   opened are lost.
 *
 * Nothing else can happen while it's open (applyAction blocks it). Pass and
 * play: the opener's player picks and gives (checked against who holds the
 * device); either player can CONTINUE.
 */
import { BALANCE } from '../../config/balance';
import { findableItems, ITEMS } from '../../content/items';
import { isOnline, ownerOf, playerAt } from '../coop';
import { bagSlots } from '../inventory';
import { makeItem } from '../items/make';
import { hasQuality, type Quality } from '../items/quality';
import { pushEvent } from '../log';
import { pick, weightedPick } from '../rng';
import type {
  Action,
  GameState,
  GeoCacheCapsule,
  GeoCacheOffer,
  GeoCacheType,
  Hiker,
  HikerId,
  TileId,
} from '../types';
import { tileTier } from './pick';
import { openNext } from './reveal';

const G = BALANCE.rewards.geoCache;
const C = BALANCE.rewards.crates;

/** The capsule types, in the order their weights are listed. */
export const GEO_TYPES: readonly GeoCacheType[] = ['tool', 'clothes', 'food', 'trinket'];

/** The active hikers on a tile, in party order: who opens a Geocache there. */
export const hikersOnTile = (state: GameState, tileId: TileId): Hiker[] =>
  state.hikers.filter((h) => h.status === 'active' && h.tileId === tileId);

/** Can this tile's Geocache be opened? (A Geocache space nobody has opened.) */
export function canOpenGeoCache(state: GameState, tileId: TileId): boolean {
  const tile = state.section.tiles[tileId];
  return !!tile && tile.special === 'geoCache' && !tile.geoCacheOpened;
}

/** The tier shift's weights for this many hikers on the tile (4 or more share a row). */
export function shiftRow(hikers: number): readonly number[] {
  const n = Math.max(1, Math.min(G.tierShift.rows.length, hikers));
  return G.tierShift.rows[n - 1]!;
}

/** A capsule's tier: the tile's, shifted by the hiker count, within I and the crates' cap. */
export function capsuleTier(state: GameState, base: number, hikers: number): number {
  const row = shiftRow(hikers);
  // Blank cells (weight 0) are left out: they never roll.
  const shift = weightedPick(
    state.rng,
    G.tierShift.shifts
      .map((item, i) => ({ item, weight: row[i] ?? 0 }))
      .filter((e) => e.weight > 0),
  );
  return Math.max(1, Math.min(C.itemTierCap, base + shift));
}

/**
 * One capsule at a tier: its type, then an item of it that takes a Quality
 * (as crate items do), a lower tier if there are none. Undefined only when
 * the type has no item at any tier (never with today's list).
 */
export function rollCapsule(state: GameState, tier: number): GeoCacheCapsule | undefined {
  const type = weightedPick(
    state.rng,
    GEO_TYPES.map((item) => ({ item, weight: G.typeWeights[item] })),
  );
  for (let t = tier; t >= 1; t--) {
    const options = findableItems(type, t, state).filter(
      (d) => hasQuality(d) && d.fixedQuality === undefined,
    );
    if (!options.length) continue;
    const def = pick(state.rng, options);
    const quality: Quality = pick(state.rng, C.itemQuality);
    return { type, tier: t, itemId: def.id, quality };
  }
  return undefined;
}

/** How many capsules: 1 to 4, by the weights. */
export const capsuleCount = (state: GameState): number =>
  weightedPick(
    state.rng,
    G.countWeights.map((weight, i) => ({ item: i + 1, weight })).filter((e) => e.weight > 0),
  );

/** The capsule being given out (opened, not yet given), if any. */
export function givingIndex(offer: GeoCacheOffer): number | undefined {
  const i = offer.capsules.findIndex((c) => c.openedBy && !c.givenTo);
  return i < 0 ? undefined : i;
}

/** The openers who get a capsule: the first ones in party order, one per capsule. */
export const pickers = (offer: GeoCacheOffer): HikerId[] =>
  offer.openers.slice(0, offer.capsules.length);

/** Whose pick it is: the first opener with a capsule still to open (none while one is being given). */
export function nextOpener(offer: GeoCacheOffer): HikerId | undefined {
  if (givingIndex(offer) !== undefined) return undefined;
  return pickers(offer).find((id) => !offer.capsules.some((c) => c.openedBy === id));
}

/** The opener the window waits on: whoever is giving an item out, else whose pick it is. */
export function geoCacheOpener(offer: GeoCacheOffer): HikerId | undefined {
  const giving = givingIndex(offer);
  return giving !== undefined ? offer.capsules[giving]?.openedBy : nextOpener(offer);
}

/** Every capsule that will be opened is open and given out: CONTINUE. */
export const geoCacheDone = (offer: GeoCacheOffer): boolean =>
  givingIndex(offer) === undefined && nextOpener(offer) === undefined;

/** A hiker's bag has no room. */
export const bagFull = (state: GameState, h: Hiker): boolean =>
  h.inventory.bag.length >= bagSlots(state, h).total;

/** The hikers who can be given the item: the openers (the active hikers on the tile). */
const takers = (state: GameState, offer: GeoCacheOffer): Hiker[] =>
  offer.openers
    .map((id) => state.hikers.find((h) => h.id === id))
    .filter((h): h is Hiker => !!h && h.status === 'active');

/** Every bag on the tile is full: the only choice is LEAVE IT. */
export const everyBagFull = (state: GameState, offer: GeoCacheOffer): boolean =>
  takers(state, offer).every((h) => bagFull(state, h));

const nameOf = (state: GameState, id: HikerId) => state.hikers.find((h) => h.id === id)?.name ?? id;

/** Pass and play: the opener's player holds the device (72-game-text.md's words). */
function holderReason(state: GameState, opener: HikerId): string | undefined {
  const c = state.coop;
  if (!c || isOnline(state)) return undefined;
  const owner = ownerOf(state, opener);
  return c.holder === owner ? undefined : `That’s ${playerAt(c, owner).name}’s hiker.`;
}

type OpenGeoCache = Extract<Action, { type: 'openGeoCache' }>;
type PickCapsule = Extract<Action, { type: 'pickCapsule' }>;
type GiveCapsule = Extract<Action, { type: 'giveCapsule' }>;

export function validateOpenGeoCache(state: GameState, action: OpenGeoCache): string | undefined {
  const tile = state.section.tiles[action.tileId];
  if (!tile || tile.special !== 'geoCache') return 'There’s no Geocache here.';
  if (tile.geoCacheOpened) return 'This Geocache is already open.';
  if (!hikersOnTile(state, action.tileId).length) return 'Nobody is at the Geocache.';
  return undefined;
}

export function applyOpenGeoCache(state: GameState, action: OpenGeoCache): void {
  const tile = state.section.tiles[action.tileId];
  if (!tile) return;
  const openers = hikersOnTile(state, action.tileId).map((h) => h.id);
  const base = tileTier(state, tile);
  const count = capsuleCount(state);
  const capsules: GeoCacheCapsule[] = [];
  for (let i = 0; i < count; i++) {
    const capsule = rollCapsule(state, capsuleTier(state, base, openers.length));
    if (capsule) capsules.push(capsule);
  }
  tile.geoCacheOpened = true;
  state.geoCache = { id: state.nextEventId, tileId: action.tileId, capsules, openers };
}

export function validatePickCapsule(state: GameState, action: PickCapsule): string | undefined {
  const offer = state.geoCache;
  if (!offer) return 'There’s no Geocache open.';
  const giving = givingIndex(offer);
  if (giving !== undefined) {
    return `Give the ${ITEMS[offer.capsules[giving]!.itemId]?.name ?? 'item'} to a hiker first.`;
  }
  const next = nextOpener(offer);
  if (!next) return 'Every capsule is open.';
  if (action.hikerId !== next) return `It’s ${nameOf(state, next)}’s pick.`;
  const capsule = offer.capsules[action.index];
  if (!Number.isInteger(action.index) || !capsule) return 'Pick a capsule.';
  if (capsule.openedBy) return 'That capsule is open.';
  return holderReason(state, next);
}

export function applyPickCapsule(state: GameState, action: PickCapsule): void {
  const capsule = state.geoCache?.capsules[action.index];
  if (!capsule) return;
  capsule.openedBy = action.hikerId;
  pushEvent(state, {
    kind: 'geoCache',
    step: 'opened',
    hikerId: action.hikerId,
    itemId: capsule.itemId,
  });
}

export function validateGiveCapsule(state: GameState, action: GiveCapsule): string | undefined {
  const offer = state.geoCache;
  if (!offer) return 'There’s no Geocache open.';
  const capsule = offer.capsules[action.index];
  if (!capsule || givingIndex(offer) !== action.index) return 'Open a capsule first.';
  const holder = holderReason(state, capsule.openedBy!);
  if (holder) return holder;
  if (action.to === 'lost') {
    return everyBagFull(state, offer) ? undefined : 'Someone here has room for it.';
  }
  const to = takers(state, offer).find((h) => h.id === action.to);
  if (!to) return 'Give it to a hiker on this tile.';
  if (bagFull(state, to)) return `${to.name}’s bag is full.`;
  return undefined;
}

export function applyGiveCapsule(state: GameState, action: GiveCapsule): void {
  const capsule = state.geoCache?.capsules[action.index];
  if (!capsule) return;
  if (action.to === 'lost') {
    capsule.givenTo = 'lost';
    pushEvent(state, { kind: 'geoCache', step: 'lost', itemId: capsule.itemId });
    return;
  }
  const h = state.hikers.find((x) => x.id === action.to);
  if (!h) return;
  h.inventory.bag.push(
    makeItem(state, capsule.itemId, { prefix: 'geocache', quality: capsule.quality }),
  );
  capsule.givenTo = h.id;
  pushEvent(state, { kind: 'geoCache', step: 'given', hikerId: h.id, itemId: capsule.itemId });
}

export function validateCloseGeoCache(state: GameState): string | undefined {
  const offer = state.geoCache;
  if (!offer) return 'There’s no Geocache open.';
  if (!geoCacheDone(offer)) return 'Open every capsule first.';
  return undefined;
}

/** CONTINUE: the window closes; anything waiting opens. */
export function applyCloseGeoCache(state: GameState): void {
  delete state.geoCache;
  openNext(state);
}
