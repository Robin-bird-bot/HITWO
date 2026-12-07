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
 *   face-down. No selling at a pop-up.
 *
 * Opening one at a biome's start or a morning uses its own RNG stream (the
 * run's seed, the biome and how many have opened), so every other roll in
 * the game stays as it was.
 */
import { BALANCE } from '../../config/balance';
import { DEFAULT_DIFFICULTY, DIFFICULTY } from '../../config/difficulty';
import { RESOURCES } from '../../content/resources';
import { STATION_THEME_BY_ID, STATION_THEMES } from '../../content/stations';
import { pushEvent } from '../log';
import { tileDistance } from '../map';
import { hashText, pick, seedRng, shuffle, weightedPick } from '../rng';
import type {
  BlueprintOffer,
  BundleOffer,
  GameState,
  ItemId,
  ItemOffer,
  RngState,
  Tile,
  TileId,
  TrailShop,
} from '../types';
import { blueprintPrice, freeItemAtShop } from './prices';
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
export const merchantEachBiome = (state: Pick<GameState, 'difficulty'>): boolean =>
  DIFFICULTY[state.difficulty ?? DEFAULT_DIFFICULTY].merchantEachBiome;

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
      !party.includes(t.id),
  );
  const far = open.filter((t) =>
    party.every((at) => tileDistance(state.section, at, t.id) >= P.minSteps),
  );
  return far.length ? far : open;
}

/**
 * A ranger's pop-up stock (section 2.4): [3] items from their focus, at
 * least [2] above the biome's tier, then [1] blueprint or bundle.
 */
export function rollPopup(state: GameState, theme: StationTheme): TrailShop {
  const boutique = 'usedOrLost' in theme.focus;
  const fixed = boutique ? fromUsedOrLost(state, P.items) : [];
  const pool = poolOf(theme, boutique ? { any: true } : theme.focus);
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
  const kinds = Object.entries(P.extraKinds).map(([item, weight]) => ({
    item: item as 'blueprint' | 'bundle',
    weight,
  }));
  const resources = shuffle(state.rng, RESOURCES).map((r) => r.id);
  for (let i = 0; i < P.extras; i++) {
    const id = `popup-${P.items + i}`;
    const kind = weightedPick(state.rng, kinds);
    const blueprint =
      kind === 'blueprint'
        ? rollBlueprints(
            state,
            theme,
            1,
            new Set(extras.flatMap((o) => (o.kind === 'blueprint' ? [o.itemId] : []))),
          )[0]
        : undefined;
    if (blueprint) {
      extras.push({
        kind: 'blueprint',
        id,
        itemId: blueprint,
        price: blueprintPrice(blueprint),
        ...(theme.mystery ? { hidden: true } : {}),
      });
    } else {
      extras.push(makeBundle(state, theme, id, resources[i % resources.length] ?? 'wood'));
    }
  }
  // Thrifty: 1 random item free.
  freeItemAtShop(state, items);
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
  if (p.tileId !== null && state.day > p.until) {
    const tile = state.section.tiles[p.tileId];
    if (tile) {
      delete tile.feature;
      delete tile.shop;
    }
    pushEvent(state, { kind: 'popupGone', themeId: p.themeId, tileId: p.tileId });
    p.left = p.tileId;
    p.tileId = null;
    p.back = p.until + P.goneDays + 1;
  }
  if (p.tileId === null && p.back !== undefined && state.day >= p.back) {
    popUp(state, p.left);
  }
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
