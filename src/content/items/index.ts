/**
 * Every item (docs/design/03-items.md), by type, as typed data. Suggested
 * items without art aren't built (Wyatt, Nov 7).
 */
import type { ItemDef, ItemType } from '../../engine/effects';
import { CLOTHES } from './clothes';
import { FOOD } from './food';
import { TO_PLACE } from './others';
import { ADVENT_CHOCOLATE_ITEM } from './adventChocolate';
import { PRESENT } from './presents';
import { SHELTERS } from './shelters';
import { TOOLS } from './tools';
import { TRINKETS } from './trinkets';

const ALL: readonly ItemDef[] = [
  ...TOOLS,
  ...CLOTHES,
  ...FOOD,
  ...SHELTERS,
  ...TRINKETS,
  ...TO_PLACE,
  // Not in TABLE_ITEMS, so never in a random pool (only the holiday hikers' steps make them).
  PRESENT,
  ADVENT_CHOCOLATE_ITEM,
];

export const ITEMS: Readonly<Record<string, ItemDef>> = Object.fromEntries(
  ALL.map((i) => [i.id, i]),
);

/** Every item in 03-items.md's tables, in the doc's order (for the debug gallery). */
export const TABLE_ITEMS: readonly ItemDef[] = [
  ...TOOLS,
  ...CLOTHES,
  ...FOOD,
  ...SHELTERS,
  ...TRINKETS,
];

/** Offered anywhere: not switched off (Phase 10.6: only 9 foods are on). */
export const isOffered = (def: ItemDef | undefined): boolean => !!def && def.enabled !== false;

/** The table items that can be offered: every random or offered pool draws from these. */
export const OFFERED_ITEMS: readonly ItemDef[] = TABLE_ITEMS.filter(isOffered);

/**
 * What an item pool reads from a hike (56-custom-black-diamond-and-shop.md,
 * section 9.6): a Custom hike's items switched off. Pools called without one
 * (tests, the Gallery) offer everything.
 */
export interface ItemsView {
  custom?: { itemsOff: readonly string[] } | undefined;
}

const offCache = new WeakMap<readonly string[], readonly ItemDef[]>();

/** The offered items on this hike: `OFFERED_ITEMS` less a Custom hike's items switched off. */
export function offeredItems(state?: ItemsView): readonly ItemDef[] {
  const off = state?.custom?.itemsOff;
  if (!off?.length) return OFFERED_ITEMS;
  let list = offCache.get(off);
  if (!list) {
    const set = new Set(off);
    list = OFFERED_ITEMS.filter((d) => !set.has(d.id));
    offCache.set(off, list);
  }
  return list;
}

/** Offered on this hike: not switched off for the game, nor on a Custom hike. */
export const isOfferedOn = (state: ItemsView | undefined, def: ItemDef | undefined): boolean =>
  isOffered(def) && !state?.custom?.itemsOff.includes(def!.id);

/**
 * The Tier III items a Wonder's "pick 1 of 3" and Snake Slots' jackpot draw
 * from: every Tier III item in the tables (not event-only or switched-off ones).
 */
export const TIER_3_ITEMS: readonly string[] = OFFERED_ITEMS.filter(
  (i) => i.tier === 3 && !i.notFound,
).map((i) => i.id);

/** `TIER_3_ITEMS` on this hike. */
export const tier3Items = (state?: ItemsView): readonly string[] =>
  state?.custom?.itemsOff.length
    ? TIER_3_ITEMS.filter((id) => !state.custom!.itemsOff.includes(id))
    : TIER_3_ITEMS;

/**
 * Items scavenging can find, by type, at a tier (1 for the Meadow). Never the
 * ones only from events (Puked Nuggets) or still to place, nor (on this
 * hike) the ones switched off.
 */
export function findableItems(type: ItemType, tier: number = 1, state?: ItemsView): ItemDef[] {
  return offeredItems(state).filter((i) => i.type === type && !i.notFound && i.tier === tier);
}

/** Items a basic recipe can deal at exactly this tier: never "Not crafted" ones. */
export function craftableItems(type: ItemType, tier: number, state?: ItemsView): ItemDef[] {
  return offeredItems(state).filter((i) => i.type === type && !i.notCrafted && i.tier === tier);
}

/**
 * Old item ids from before the Nov 7 item list, and what they became
 * (03-items.md, "Older items, merged or replaced"). Saves are upgraded with it.
 */
export const RENAMED_ITEMS: Readonly<Record<string, string>> = {
  medicine: 'bandaid',
  splint: 'crutches',
  safetyVest: 'hardhat',
  helmet: 'hardhat',
  // The old Camera was clothes (XP when others gain XP); the new one is a tool.
  camera: 'vrHeadset',
  bundle: 'resourcePack',
  // Dec 5 (48-hikers-games-and-gallery.md, section 5): a phone app now.
  weatherTotem: 'weatherApp',
};
