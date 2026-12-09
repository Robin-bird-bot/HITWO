/**
 * Station prices (docs/design/06-ranger-stations.md, "Prices" and "Selling").
 * The same at every station: a theme only changes what is for sale.
 *
 * - An item costs its tier's price × its Quality's multiplier, to the nearest
 *   cap (Tier 1 = 4, Tier 2 = 8, Tier 3 = 14; Quality 1–5 = ×0.5 to ×1.5).
 *   Shelters and trinkets have no Quality: ×1.
 * - A blueprint costs 1.5× its item's Quality 3 price.
 * - Selling an item: half its price new, times what's left (uses, bites or
 *   durability out of full), rounded down, at least 1 cap. Shelters and
 *   trinkets sell for the full half.
 * - Selling resources: the normal price, ×2 or ×½ by this visit's market.
 */
import { BALANCE } from '../../config/balance';
import { difficultyOf } from '../../config/difficulty';
import { ITEMS } from '../../content/items';
import { fullCounters, maxDurabilityOf, qualityOf } from '../items/make';
import type { Quality } from '../items/quality';
import {
  computeCost,
  computeGain,
  freeShopRefreshes,
  madeSaleBonus,
  partyGetsFreeItem,
} from '../effects';
import { pick } from '../rng';
import type {
  BlueprintOffer,
  BundleOffer,
  GameState,
  Hiker,
  ItemId,
  ItemInstance,
  ItemOffer,
  ResourceId,
  SpecialOffer,
  TileId,
} from '../types';

const S = BALANCE.station;

/** Floating-point safety for prices that land exactly on a whole cap. */
const down = (n: number) => Math.floor(n + 1e-9);

/**
 * A shop's price at this hike's level (54-difficulty-storm-and-food.md,
 * section 2): × the level's multiplier, rounded, at least 1 cap. Every price
 * at the Ranger Station and the Merchant goes through this when its offer is
 * made, and so do the Merchant's restock and reroll. What a shop pays for
 * things sold doesn't.
 */
export function shopPrice(state: Pick<GameState, 'difficulty'>, price: number): number {
  const m = difficultyOf(state).shopPriceMultiplier;
  if (m === 1 || price <= 0) return price;
  return Math.max(1, Math.round(price * m));
}

/** The Merchant's restock (all) and reroll (one) at this level. */
export const restockCost = (state: Pick<GameState, 'difficulty'>) => ({
  all: shopPrice(state, S.popup.restock.all),
  one: shopPrice(state, S.popup.restock.one),
});

/** NEW STOCK and ↻ at the pop-up on this tile: free while Knows a Guy has one left there. */
export const restockCostAt = (state: GameState, tileId: TileId) =>
  freeRefreshesLeft(state, tileId) > 0 ? { all: 0, one: 0 } : restockCost(state);

/** Free NEW STOCK or ↻ left at the pop-up on this tile (Knows a Guy), this time it's open. */
export function freeRefreshesLeft(state: GameState, tileId: TileId): number {
  const popup = state.section.popup;
  if (!popup || popup.tileId !== tileId) return 0;
  return Math.max(0, freeShopRefreshes(state, tileId) - (popup.freeRefreshes ?? 0));
}

/** An item's price new, from its tier and Quality. */
export function itemPrice(itemId: ItemId, quality?: Quality): number {
  const def = ITEMS[itemId];
  if (!def) return 0;
  // Tier V isn't sold; selling one back prices it as a Tier IV.
  const base = S.tierPrice[Math.min(def.tier, 4)] ?? S.tierPrice[1] ?? 0;
  const mult = quality ? (S.qualityPrice[quality - 1] ?? 1) : 1;
  return Math.round(base * mult);
}

/** A blueprint: 1.5× its item's Quality 3 price. */
export const blueprintPrice = (itemId: ItemId): number =>
  Math.round(S.blueprintPrice * itemPrice(itemId, 3));

/** How much of an item is left: uses, bites or durability out of full (1 for shelters and trinkets). */
export function leftShare(item: ItemInstance): number {
  const def = ITEMS[item.itemId];
  if (!def) return 1;
  const full = fullCounters(def, qualityOf(item));
  if (def.type === 'tool' && full.usesLeft) return (item.usesLeft ?? full.usesLeft) / full.usesLeft;
  if (def.type === 'food' && full.bitesLeft) {
    return (item.bitesLeft ?? full.bitesLeft) / full.bitesLeft;
  }
  if (def.type === 'clothes') {
    const max = maxDurabilityOf(item);
    return max > 0 ? (item.durability ?? max) / max : 1;
  }
  return 1;
}

/** What the shop pays for a bag item. */
export function sellPrice(item: ItemInstance): number {
  const half = itemPrice(item.itemId, qualityOf(item)) * S.sellShare;
  return Math.max(1, down(half * leftShare(item)));
}

/**
 * This visit's market: ×2, ×½ or ×1 for a resource. A pop-up has no market
 * (×1): pass the `seller` when they might be at one (53-dec-7, section 7).
 */
export function marketMult(state: GameState, resource: ResourceId, seller?: Hiker): number {
  if (seller && seller.status !== 'checkedIn') return 1;
  const market = state.station?.market;
  if (market?.high.includes(resource)) return S.market.highMult;
  if (market?.low.includes(resource)) return S.market.lowMult;
  return 1;
}

/** What the shop pays for `count` of one resource (two ×½ ones make a cap). */
export const resourceSellPrice = (
  state: GameState,
  resource: ResourceId,
  count: number,
  seller?: Hiker,
): number => down(count * S.resourcePrice * marketMult(state, resource, seller));

/**
 * Caps from one sale for this seller: the price, then their traits, flat
 * amounts first and then percentages (Charismatic: +2, then Non-Non-Profit:
 * +50%), rounded up. The party's own caps bonuses (Fancy Attire, the Wallet)
 * don't add to sales. A sale of resources says which and how many (Supply
 * and Demand pays more for the ones in demand; 55, section 30).
 */
export function saleCaps(
  state: GameState,
  seller: Hiker,
  base: number,
  sold?: { resource: ResourceId; count: number },
): number {
  return computeGain(
    state,
    [seller],
    {
      key: 'sale.caps',
      actorId: seller.id,
      subjectId: seller.id,
      role: 'actor',
      phase: state.phase,
      ...(sold ? { resource: sold.resource, count: sold.count } : {}),
    },
    base,
  );
}

/** What a purchase costs this buyer (Frugal: 1 cap less), never below 0. */
export function buyPrice(
  state: GameState,
  buyer: Hiker | undefined,
  price: number,
  /** What's bought (Customer Service Voice: resources, items, blueprints; 58, section 2). */
  offer?: OfferKind,
): number {
  if (!buyer) return price;
  return computeCost(
    state,
    [buyer],
    {
      key: 'buy.caps',
      actorId: buyer.id,
      subjectId: buyer.id,
      role: 'actor',
      phase: state.phase,
      listed: price,
      ...(offer ? { offer } : {}),
    },
    price,
  );
}

type OfferKind = 'resource' | 'item' | 'blueprint';

/** What an offer sells, for the buyer's price: a bundle is resources (Claude's call: a Resource Pack too). */
export function offerKind(
  offer: ItemOffer | BlueprintOffer | BundleOffer | SpecialOffer,
): OfferKind | undefined {
  if (offer.kind === 'bundle') return 'resource';
  if (offer.kind === 'item' || offer.kind === 'blueprint') return offer.kind;
  return undefined;
}

/** What selling an item pays this seller: its price, what its maker adds (Wine Tasting III), then the seller's own. */
export const itemSaleCaps = (state: GameState, seller: Hiker, item: ItemInstance): number =>
  saleCaps(state, seller, sellPrice(item) + madeSaleBonus(state, item));

/**
 * Knows a Guy (58, section 2): one random item not bought and not free
 * already becomes free, marked as this hiker's. Undefined if none can.
 */
export function freeItemFor(
  state: GameState,
  offers: readonly (ItemOffer | BlueprintOffer | BundleOffer)[],
  by: Hiker,
): ItemOffer | undefined {
  const items = offers.filter(
    (o): o is ItemOffer => o.kind === 'item' && !o.sold && !o.free && o.price > 0,
  );
  if (!items.length) return undefined;
  const offer = pick(state.rng, items);
  offer.price = 0;
  offer.free = true;
  offer.freeBy = by.id;
  return offer;
}

/**
 * Thrifty: 1 random item at each shop is free, when anyone in the party has
 * it. The offer's price becomes 0 and it's marked free.
 */
export function freeItemAtShop(state: GameState, offers: readonly ItemOffer[]): void {
  if (!offers.length || !partyGetsFreeItem(state)) return;
  const offer = pick(state.rng, offers);
  offer.price = 0;
  offer.free = true;
}
