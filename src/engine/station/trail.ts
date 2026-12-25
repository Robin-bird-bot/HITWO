/**
 * A trail tile's side features (01-design-doc.md, "Side features"; Phase 9),
 * free for any active hiker standing there, at station prices and Quality.
 *
 * - Merchant: the biome's pop-up Ranger Station (popup.ts). Any of its cards
 *   can be bought, each once (Wyatt, Nov 14). The hiker who buys takes it.
 * - Traveling Trader: [3] trades, any of which can be made, each once
 *   (51-past-hikes-pop-up-shops-and-trail-signs.md, section 3.2). Trading,
 *   like selling, isn't "lost" for Rocco's Boutique.
 */
import { BALANCE } from '../../config/balance';
import { ITEMS, offeredItems } from '../../content/items';
import type { ItemDef } from '../effects';
import { bagSlots, resourceCount, resourceLimit } from '../inventory';
import { knowsBlueprint } from '../items/craft';
import { removeItem } from '../items/wear';
import { pushEvent } from '../log';
import { pick, shuffle } from '../rng';
import type { Action, GameState, Hiker, ItemId, Tile, TrailShop, TraderTrade } from '../types';
import { findHiker, mustFindHiker, notActiveReason } from '../actions/common';
import { rollPopupHere } from './popup';
import { buyPrice, offerKind } from './prices';
import { makeShopItem } from './stock';

type MerchantBuy = Extract<Action, { type: 'merchantBuy' }>;
type Trade = Extract<Action, { type: 'trade' }>;
type Wanted = TraderTrade['wants'];

const S = BALANCE.station;
/** What a Trader can want, and what their own item can be. TODO(wyatt): first guesses. */
const WANTS: readonly Wanted[] = ['tool', 'clothes', 'food'];
const OFFERS = ['tool', 'clothes', 'food', 'shelter'] as const;

/** Never Tier V or an item that isn't sold. */
const sellable = (d: ItemDef) => !d.notFound && !d.notSold && d.tier <= BALANCE.items.craft.maxTier;

/**
 * Rolls a side feature's wares the first time someone stands on its tile
 * (a pop-up's are rolled when it opens; this covers older saves and tests).
 */
export function rollTrailShop(state: GameState, tile: Tile): void {
  if (!tile.feature || tile.shop) return;
  if (tile.feature === 'merchant') rollPopupHere(state, tile);
  else tile.shop = rollTrader(state);
}

/**
 * The Trader's [3] trades (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * section 3.2): three different items, each one tier above the biome's and
 * Quality 3+, wanting different types where they can (in a random order),
 * never their own item's type.
 */
function rollTrader(state: GameState): TrailShop {
  const tier = Math.min(S.traderMaxTier, state.section.tier + S.traderTierAbove);
  const wants = shuffle(state.rng, WANTS);
  const taken = new Set<ItemId>();
  const trades: TraderTrade[] = [];
  for (let i = 0; i < S.traderTrades; i++) {
    const want = wants[i % wants.length]!;
    const type = pick(
      state.rng,
      OFFERS.filter((t) => t !== want),
    );
    const ofType = offeredItems(state).filter((d) => sellable(d) && d.type === type);
    const fresh = ofType.filter((d) => !taken.has(d.id));
    const atTier = fresh.filter((d) => d.tier === tier);
    const choices = atTier.length ? atTier : fresh.length ? fresh : ofType;
    if (!choices.length) continue;
    const def = pick(state.rng, choices);
    taken.add(def.id);
    trades.push({ item: makeShopItem(state, def.id), wants: want });
  }
  return { kind: 'trader', trades };
}

/** The side feature on this hiker's tile, if it's that kind and stocked. */
function shopHere<K extends TrailShop['kind']>(
  state: GameState,
  hiker: Hiker,
  kind: K,
): Extract<TrailShop, { kind: K }> | undefined {
  const shop = state.section.tiles[hiker.tileId]?.shop;
  return shop?.kind === kind ? (shop as Extract<TrailShop, { kind: K }>) : undefined;
}

export function validateMerchantBuy(state: GameState, action: MerchantBuy): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  const reason = notActiveReason(hiker);
  if (reason || !hiker) return reason;
  const shop = shopHere(state, hiker, 'merchant');
  if (!shop) return `There’s no Merchant on ${hiker.name}’s tile.`;
  const offer = shop.offers.find((o) => o.id === action.offerId);
  if (!offer) return 'The Merchant doesn’t have that.';
  if (offer.sold) return 'That’s already sold.';
  const price = buyPrice(state, hiker, offer.price, offerKind(offer));
  if (state.caps < price) return `The party needs ${price} caps.`;
  const bagFull = hiker.inventory.bag.length >= bagSlots(state, hiker).total;
  if (offer.kind === 'item' && bagFull) return `${hiker.name}’s bag is full.`;
  if (offer.kind === 'bundle') {
    // Rocco's pop-up can sell a resource pack, as his station does.
    if (offer.item && bagFull) return `${hiker.name}’s bag is full.`;
    const room = resourceLimit(state, hiker) - resourceCount(hiker);
    if (offer.resource && room < (offer.count ?? 0)) {
      return `${hiker.name} has room for ${Math.max(0, room)} more resource${room === 1 ? '' : 's'}.`;
    }
  }
  // A face-down blueprint is a gamble: it might be one they know (as at the station).
  if (offer.kind === 'blueprint' && !offer.hidden && knowsBlueprint(hiker, offer.itemId)) {
    return `${hiker.name} already knows the ${ITEMS[offer.itemId]?.name ?? 'blueprint'}.`;
  }
  return undefined;
}

export function applyMerchantBuy(state: GameState, action: MerchantBuy): void {
  const hiker = mustFindHiker(state, action.hikerId);
  const offer = shopHere(state, hiker, 'merchant')?.offers.find((o) => o.id === action.offerId);
  if (!offer) return;
  // Frugal: the buyer pays a little less.
  const price = buyPrice(state, hiker, offer.price, offerKind(offer));
  state.caps -= price;
  offer.sold = true;
  // Face-down goods (Rocco's Random Pop-Up) turn over once bought, as at his station.
  const mystery = offer.hidden ? { mystery: true as const } : {};
  delete offer.hidden;
  if (offer.kind === 'blueprint') {
    if (!knowsBlueprint(hiker, offer.itemId)) {
      hiker.blueprints = [...(hiker.blueprints ?? []), offer.itemId];
    }
    pushEvent(state, {
      kind: 'bought',
      hikerId: hiker.id,
      price,
      blueprint: offer.itemId,
      ...mystery,
    });
  } else if (offer.kind === 'bundle' && offer.resource) {
    const n = offer.count ?? 0;
    hiker.inventory.resources[offer.resource] =
      (hiker.inventory.resources[offer.resource] ?? 0) + n;
    pushEvent(state, {
      kind: 'bought',
      hikerId: hiker.id,
      price,
      resource: offer.resource,
      count: n,
    });
  } else {
    const item = offer.item;
    if (!item) return;
    hiker.inventory.bag.push(structuredClone(item)); // the stall's card keeps its own
    pushEvent(state, { kind: 'bought', hikerId: hiker.id, price, itemId: item.itemId, ...mystery });
  }
}

/** The items a hiker could give for one trade: in the bag or worn, of the type it wants. */
export function tradeable(state: GameState, hiker: Hiker, tradeIndex: number) {
  const trade = shopHere(state, hiker, 'trader')?.trades[tradeIndex];
  if (!trade) return [];
  const worn = Object.values(hiker.inventory.equipped).filter((i) => !!i);
  return [...hiker.inventory.bag, ...worn].filter((i) => ITEMS[i.itemId]?.type === trade.wants);
}

export function validateTrade(state: GameState, action: Trade): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  const reason = notActiveReason(hiker);
  if (reason || !hiker) return reason;
  const shop = shopHere(state, hiker, 'trader');
  if (!shop) return `There’s no Traveling Trader on ${hiker.name}’s tile.`;
  const trade = shop.trades[action.tradeIndex];
  if (!trade) return 'Allen doesn’t have that trade.';
  if (trade.traded) return 'That trade’s already made.';
  const inBag = hiker.inventory.bag.some((i) => i.uid === action.itemUid);
  const item = tradeable(state, hiker, action.tradeIndex).find((i) => i.uid === action.itemUid);
  if (!item) {
    return `Allen wants ${trade.wants === 'clothes' ? 'clothes' : `a ${trade.wants}`}.`;
  }
  // A worn item comes off, so the Trader's item needs room in the bag.
  if (!inBag && hiker.inventory.bag.length >= bagSlots(state, hiker).total) {
    return `${hiker.name}’s bag is full.`;
  }
  return undefined;
}

export function applyTrade(state: GameState, action: Trade): void {
  const hiker = mustFindHiker(state, action.hikerId);
  const trade = shopHere(state, hiker, 'trader')?.trades[action.tradeIndex];
  if (!trade || trade.traded) return;
  const given = removeItem(hiker, action.itemUid);
  if (!given) return;
  hiker.inventory.bag.push(structuredClone(trade.item)); // the stall's card keeps its own
  trade.traded = { hikerId: hiker.id, itemId: given.itemId };
  pushEvent(state, {
    kind: 'traded',
    hikerId: hiker.id,
    gave: given.itemId,
    got: trade.item.itemId,
  });
}
