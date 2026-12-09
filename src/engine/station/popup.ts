/**
 * The Merchant as a moving pop-up Ranger Station
 * (51-past-hikes-pop-up-shops-and-trail-signs.md, sections 2.2 to 2.4).
 *
 * - Every biome has one when the difficulty's `merchantEachBiome` is on (it
 *   is at every level for now). Off, the old random Merchant becomes it.
 * - It opens when a biome starts, on a middle tile with no special space,
 *   side feature or hiker, [2] or more steps from the party if it can.
 * - It stays [3] days, packs up on the next morning, is gone [1] day, then
 *   pops up on another tile with another ranger and fresh stock.
 * - Each is a ranger's own version: [3] items from their focus ([2] above
 *   the biome's tier) and [1] blueprint or bundle. Rocco's two keep their
 *   rules: the Boutique stocks used or lost items first, the Resale sells
 *   face-down.
 * - It buys at the station's prices (53-dec-7-fixes-games-and-dodge-weather.md,
 *   section 7; the `sell` action), and sells new stock for caps: NEW STOCK
 *   rolls every card again, a tag's ↻ rolls that one.
 *
 * Opening one at a biome's start or a morning uses its own RNG stream (the
 * run's seed, the biome and how many have opened), and so does new stock
 * (with how many times it was bought), so every other roll in the game stays
 * as it was and a reload gives the same rolls.
 */
import { BALANCE } from '../../config/balance';
import { difficultyOf } from '../../config/difficulty';
import { RESOURCES } from '../../content/resources';
import { STATION_THEME_BY_ID, STATION_THEMES } from '../../content/stations';
import { pushEvent } from '../log';
import { tileDistance } from '../map';
import { hashText, pick, seedRng, shuffle, weightedPick } from '../rng';
import { stormCovers } from '../storm';
import type {
  Action,
  BlueprintOffer,
  BundleOffer,
  GameState,
  ItemId,
  ItemOffer,
  PopupState,
  ResourceId,
  RngState,
  Tile,
  TileId,
  TrailShop,
} from '../types';
import {
  blueprintPrice,
  freeItemAtShop,
  freeItemFor,
  freeRefreshesLeft,
  restockCostAt,
  shopPrice,
} from './prices';
import {
  fromUsedOrLost,
  isAboveTier,
  makeBundle,
  pickFrom,
  poolOf,
  rollBlueprints,
  stockItem,
} from './stock';
import type { StationTheme } from './types';

const P = BALANCE.station.popup;

/** Every biome has a pop-up at this difficulty. */
export const merchantEachBiome = (state: Pick<GameState, 'difficulty' | 'custom'>): boolean =>
  difficultyOf(state).merchantEachBiome;

/** The pop-up's ranger, if it has one. */
export const popupTheme = (state: GameState): StationTheme | undefined => {
  const id = state.section.popup?.themeId;
  return id ? STATION_THEME_BY_ID[id] : undefined;
};

/** Runs `fn` with `rng` in place of the game's main stream, then puts it back. */
function withRng<T>(state: GameState, rng: RngState, fn: () => T): T {
  const main = state.rng;
  state.rng = rng;
  try {
    return fn();
  } finally {
    state.rng = main;
  }
}

/** The pop-up's own stream: the run's seed, the biome, and how many have opened in it. */
const popupRng = (state: GameState, count: number): RngState =>
  seedRng(hashText(`${state.seed}|${state.sectionIndex}|popup|${count}`));

/** A ranger who isn't the one just before. */
function pickPopupTheme(state: GameState): StationTheme {
  const last = state.popupThemes?.at(-1);
  const left = STATION_THEMES.filter((t) => t.id !== last);
  return pick(state.rng, left.length ? left : STATION_THEMES);
}

/**
 * Where it can open: a middle tile with no special space, side feature,
 * Wonder or hiker (and not the tile it just left). Tiles [2]+ steps from
 * every hiker come first.
 */
export function popupSpots(state: GameState, not?: TileId): Tile[] {
  const party = state.hikers.filter((h) => h.status !== 'abandoned').map((h) => h.tileId);
  const open = Object.values(state.section.tiles).filter(
    (t) =>
      t.kind === 'normal' &&
      !t.special &&
      !t.feature &&
      !t.wonder &&
      t.id !== not &&
      !party.includes(t.id) &&
      // Never under the storm (54-difficulty-storm-and-food.md, section 6.2).
      !stormCovers(state, t),
  );
  const far = open.filter((t) =>
    party.every((at) => tileDistance(state.section, at, t.id) >= P.minSteps),
  );
  return far.length ? far : open;
}

/** Where a ranger's pop-up picks its items: their focus (Rocco's Boutique: anything). */
const poolFor = (state: GameState, theme: StationTheme) =>
  poolOf(theme, 'usedOrLost' in theme.focus ? { any: true } : theme.focus, state);

const extraKinds = () =>
  Object.entries(P.extraKinds).map(([item, weight]) => ({
    item: item as 'blueprint' | 'bundle',
    weight,
  }));

/** A blueprint (not one of `taken`) or a bundle of `resource`, by `extraKinds`. */
function extraCard(
  state: GameState,
  theme: StationTheme,
  id: string,
  taken: ReadonlySet<ItemId>,
  resource: ResourceId,
): BlueprintOffer | BundleOffer {
  const kind = weightedPick(state.rng, extraKinds());
  const blueprint = kind === 'blueprint' ? rollBlueprints(state, theme, 1, taken)[0] : undefined;
  if (!blueprint) return makeBundle(state, theme, id, resource);
  return {
    kind: 'blueprint',
    id,
    itemId: blueprint,
    price: shopPrice(state, blueprintPrice(blueprint)),
    ...(theme.mystery ? { hidden: true } : {}),
  };
}

/**
 * A ranger's pop-up stock (section 2.4): [3] items from their focus, at
 * least [2] above the biome's tier, then [1] blueprint or bundle. `free`:
 * Thrifty's free item (off for new stock once the free one is gone).
 */
export function rollPopup(state: GameState, theme: StationTheme, free = true): TrailShop {
  const boutique = 'usedOrLost' in theme.focus;
  const fixed = boutique ? fromUsedOrLost(state, P.items) : [];
  const pool = poolFor(state, theme);
  const taken = new Set<ItemId>(fixed);
  const items: ItemOffer[] = [];
  let above = 0;
  for (let i = 0; i < P.items; i++) {
    const itemId =
      fixed[i] ??
      pickFrom(state, pool, theme.featured, taken, above < BALANCE.station.aboveTier.popup);
    if (!itemId) continue;
    taken.add(itemId);
    if (isAboveTier(state, itemId)) above++;
    items.push(stockItem(state, theme, itemId, `popup-${i}`));
  }
  const extras: (BlueprintOffer | BundleOffer)[] = [];
  const resources = shuffle(state.rng, RESOURCES).map((r) => r.id);
  for (let i = 0; i < P.extras; i++) {
    const blueprints = new Set(extras.flatMap((o) => (o.kind === 'blueprint' ? [o.itemId] : [])));
    const resource = resources[i % resources.length] ?? 'wood';
    extras.push(extraCard(state, theme, `popup-${P.items + i}`, blueprints, resource));
  }
  // Thrifty: 1 random item free.
  if (free) freeItemAtShop(state, items);
  return { kind: 'merchant', offers: [...items, ...extras] };
}

/** It opens on this tile: the ranger, the stock and the days (`quiet`: no log line, for old saves). */
function openOn(
  state: GameState,
  tile: Tile,
  theme: StationTheme,
  count: number,
  quiet = false,
): void {
  tile.feature = 'merchant';
  tile.shop = rollPopup(state, theme);
  state.section.popup = {
    themeId: theme.id,
    tileId: tile.id,
    opened: state.day,
    until: state.day + P.stayDays - 1,
    count,
  };
  state.popupThemes = [...(state.popupThemes ?? []), theme.id];
  if (!quiet) pushEvent(state, { kind: 'popupNew', themeId: theme.id, tileId: tile.id });
}

/** A new pop-up on a fresh tile, with a new ranger, from its own stream. */
function popUp(state: GameState, not?: TileId, quiet = false): void {
  const count = (state.section.popup?.count ?? 0) + 1;
  withRng(state, popupRng(state, count), () => {
    const spots = popupSpots(state, not);
    if (!spots.length) return;
    openOn(state, pick(state.rng, spots), pickPopupTheme(state), count, quiet);
  });
}

/**
 * A biome begins (Day 1, or the morning after a station): its pop-up opens.
 * A Merchant the old random roll placed (`merchantEachBiome` off, or a
 * biome made before pop-ups) becomes it, where it stands.
 */
export function startBiomePopup(state: GameState, quiet = false): void {
  if (state.section.popup) return;
  const placed = Object.values(state.section.tiles).find((t) => t.feature === 'merchant');
  if (placed) {
    withRng(state, popupRng(state, 1), () => {
      if (placed.shop) delete placed.shop;
      openOn(state, placed, pickPopupTheme(state), 1, quiet);
    });
    return;
  }
  if (merchantEachBiome(state)) popUp(state, undefined, quiet);
}

/**
 * A morning: after its last day it packs up (even with a hiker on its tile),
 * and after [1] day gone it pops up somewhere else.
 */
export function popupMorning(state: GameState): void {
  const p = state.section.popup;
  if (!p) return;
  if (p.tileId !== null && state.day > p.until) packUp(state, p.until);
  if (p.tileId === null && p.back !== undefined && state.day >= p.back) {
    popUp(state, p.left);
  }
}

/**
 * The storm reached the Merchant's tile this morning (54, section 6.2): it
 * packs up now and pops up again the usual way.
 */
export function popupUnderStorm(state: GameState): void {
  const p = state.section.popup;
  const tile = p?.tileId != null ? state.section.tiles[p.tileId] : undefined;
  if (tile && stormCovers(state, tile)) packUp(state, state.day - 1);
}

/** The pop-up packs up; it's back [1] day after `lastDay`. */
function packUp(state: GameState, lastDay: number): void {
  const p = state.section.popup;
  if (!p || p.tileId === null) return;
  const tile = state.section.tiles[p.tileId];
  if (tile) {
    delete tile.feature;
    delete tile.shop;
  }
  pushEvent(state, { kind: 'popupGone', themeId: p.themeId, tileId: p.tileId });
  p.left = p.tileId;
  p.tileId = null;
  p.back = lastDay + P.goneDays + 1;
}

/**
 * A Merchant tile reached without stock (the debug panel, an older save, a
 * test's ready-made map): the biome's pop-up is here now, rolled from the
 * game's own stream.
 */
export function rollPopupHere(state: GameState, tile: Tile): void {
  const p = state.section.popup;
  if (p?.tileId === tile.id) {
    const theme = STATION_THEME_BY_ID[p.themeId];
    if (theme) tile.shop = rollPopup(state, theme);
    return;
  }
  // It moves here: off any other tile it was on.
  if (p?.tileId) {
    const old = state.section.tiles[p.tileId];
    if (old) {
      delete old.feature;
      delete old.shop;
    }
  }
  openOn(state, tile, pickPopupTheme(state), (p?.count ?? 0) + 1);
}

/** The debug panel: this ranger's pop-up opens on this tile now (off any other), with fresh stock. */
export function popupHere(state: GameState, tile: Tile, theme: StationTheme): void {
  const p = state.section.popup;
  const old = p?.tileId ? state.section.tiles[p.tileId] : undefined;
  if (old) {
    delete old.feature;
    delete old.shop;
  }
  delete tile.shop;
  openOn(state, tile, theme, (p?.count ?? 0) + 1);
}

/** Old saves: a random ranger for a pop-up that had none (from its own stream). */
export function adoptPopup(state: GameState, tile: Tile): void {
  withRng(state, popupRng(state, 1), () => {
    const theme = pickPopupTheme(state);
    tile.shop ??= rollPopup(state, theme);
    state.section.popup = {
      themeId: theme.id,
      tileId: tile.id,
      opened: state.day,
      until: state.day + P.stayDays - 1,
      count: 1,
    };
    state.popupThemes = [...(state.popupThemes ?? []), theme.id];
  });
}

// ── New stock for caps (53-dec-7, section 7) ─────────────────────────────

type Restock = Extract<Action, { type: 'restockPopup' }>;
type Reroll = Extract<Action, { type: 'rerollPopupCard' }>;
type Merchant = Extract<TrailShop, { kind: 'merchant' }>;

/** New stock's stream: the pop-up's own, and how many times new stock was bought here. */
const stockRng = (state: GameState, p: PopupState): RngState =>
  seedRng(hashText(`${state.seed}|${state.sectionIndex}|popup|${p.count}|stock|${p.rolls ?? 0}`));

/** The pop-up open on this tile with someone there to shop, or why not. */
function openPopupOn(
  state: GameState,
  tileId: TileId,
): { popup: PopupState; shop: Merchant; theme: StationTheme; tile: Tile } | string {
  const popup = state.section.popup;
  const tile = state.section.tiles[tileId];
  const theme = popupTheme(state);
  if (!popup || popup.tileId !== tileId || tile?.shop?.kind !== 'merchant' || !theme) {
    return 'There’s no pop-up here.';
  }
  if (!state.hikers.some((h) => h.tileId === tileId && h.status === 'active')) {
    return 'Nobody is at the pop-up.';
  }
  return { popup, shop: tile.shop, theme, tile };
}

export function validateRestockPopup(state: GameState, action: Restock): string | undefined {
  const here = openPopupOn(state, action.tileId);
  if (typeof here === 'string') return here;
  if (state.caps < restockCostAt(state, action.tileId).all) return 'Not enough caps.';
  return undefined;
}

/**
 * What NEW STOCK or a ↻ costs now, paid: free while Knows a Guy has one
 * left here (58, section 2), which uses it up.
 */
function payRestock(state: GameState, popup: PopupState, tileId: TileId, which: 'all' | 'one') {
  const price = restockCostAt(state, tileId)[which];
  if (freeRefreshesLeft(state, tileId) > 0) popup.freeRefreshes = (popup.freeRefreshes ?? 0) + 1;
  state.caps -= price;
  return price;
}

/**
 * NEW STOCK: every card rolled again with the pop-up's rules (its ranger, the
 * tiers above, Quality 3+); sold cards come back as new ones. Thrifty's free
 * item comes again only if the last one wasn't bought.
 */
export function applyRestockPopup(state: GameState, action: Restock): void {
  const here = openPopupOn(state, action.tileId);
  if (typeof here === 'string') return;
  const { popup, shop, theme, tile } = here;
  const free = shop.offers.some((o) => o.kind === 'item' && o.free && !o.freeBy && !o.sold);
  // Knows a Guy's free item, not taken yet, stays free on the new stock (58, section 2).
  const guy = shop.offers.find((o) => o.kind === 'item' && o.freeBy && !o.sold)?.freeBy;
  const maker = state.hikers.find((h) => h.id === guy);
  tile.shop = withRng(state, stockRng(state, popup), () => {
    const stock = rollPopup(state, theme, free);
    if (maker && stock.kind === 'merchant') freeItemFor(state, stock.offers, maker);
    return stock;
  });
  popup.rolls = (popup.rolls ?? 0) + 1;
  const all = payRestock(state, popup, tile.id, 'all');
  pushEvent(state, {
    kind: 'popupRestock',
    themeId: theme.id,
    tileId: tile.id,
    price: all,
  });
}

export function validateRerollPopupCard(state: GameState, action: Reroll): string | undefined {
  const here = openPopupOn(state, action.tileId);
  if (typeof here === 'string') return here;
  if (!here.shop.offers.some((o) => o.id === action.offerId))
    return 'The Merchant doesn’t have that.';
  if (state.caps < restockCostAt(state, action.tileId).one) return 'Not enough caps.';
  return undefined;
}

/**
 * A tag's ↻: that card rolled again. An item becomes another item from the
 * ranger's focus (not one already on the table, and above the biome's tier
 * when the table would otherwise have too few); a blueprint or bundle
 * becomes a blueprint or bundle. A free card stays free. Nothing is paid if
 * there's nothing else to roll.
 */
export function applyRerollPopupCard(state: GameState, action: Reroll): void {
  const here = openPopupOn(state, action.tileId);
  if (typeof here === 'string') return;
  const { popup, shop, theme, tile } = here;
  const at = shop.offers.findIndex((o) => o.id === action.offerId);
  const old = shop.offers[at];
  if (!old) return;
  const next = withRng(
    state,
    stockRng(state, popup),
    (): ItemOffer | BlueprintOffer | BundleOffer | undefined => {
      if (old.kind === 'item') {
        const others = shop.offers.filter(
          (o): o is ItemOffer => o.kind === 'item' && o.id !== old.id && !o.sold,
        );
        const taken = new Set([old.item.itemId, ...others.map((o) => o.item.itemId)]);
        const above = others.filter((o) => isAboveTier(state, o.item.itemId)).length;
        const itemId = pickFrom(
          state,
          poolFor(state, theme),
          theme.featured,
          taken,
          above < BALANCE.station.aboveTier.popup,
        );
        if (!itemId) return undefined;
        const offer = stockItem(state, theme, itemId, old.id);
        if (old.free) Object.assign(offer, { price: 0, free: true });
        if (old.freeBy) offer.freeBy = old.freeBy;
        return offer;
      }
      const blueprints = new Set(
        shop.offers.flatMap((o) => (o.kind === 'blueprint' ? [o.itemId] : [])),
      );
      return extraCard(state, theme, old.id, blueprints, pick(state.rng, RESOURCES).id);
    },
  );
  if (!next) return;
  shop.offers[at] = next;
  popup.rolls = (popup.rolls ?? 0) + 1;
  const one = payRestock(state, popup, tile.id, 'one');
  pushEvent(state, {
    kind: 'popupRestock',
    themeId: theme.id,
    tileId: tile.id,
    price: one,
    one: true,
  });
}
