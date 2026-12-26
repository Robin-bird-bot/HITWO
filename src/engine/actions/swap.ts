/**
 * A trade between two players' hikers (97-co-op-changes.md, section 5): what
 * each hands over changes packs at once, both ways, as one free action. It's
 * sent by whoever says yes to it. (`trade` is the Traveling Trader's.)
 *
 * It reaches as far as a whole stack does: the same tile, or any tile with a
 * Walkie-Talkie on either hiker. What giving won't move, a trade won't.
 */
import { ownerOf } from '../coop';
import { boundItemReason, fireGive, keepsItemsReason, tradesAnywhere } from '../effects';
import { bagSlots, resourceCount, resourceLimit } from '../inventory';
import { pushEvent } from '../log';
import { tileDistance } from '../map';
import type { Action, GameState, Hiker, ItemInstance, ResourceId, TradeSide } from '../types';
import { findHiker, mustFindHiker, notActiveReason } from './common';

type SwapAction = Extract<Action, { type: 'swap' }>;

/** Can these two trade where they stand? */
export function canTrade(state: GameState, a: Hiker, b: Hiker): boolean {
  return a.tileId === b.tileId || tradesAnywhere(state, a) || tradesAnywhere(state, b);
}

const resourcesOf = (side: TradeSide): [ResourceId, number][] =>
  Object.entries(side.resources).flatMap(([r, n]) => (n ? [[r as ResourceId, n]] : []));

export const isEmptySide = (side: TradeSide): boolean =>
  side.items.length === 0 && resourcesOf(side).length === 0;

/** Is all of this still `from`'s to hand over? */
function hasReason(state: GameState, from: Hiker, side: TradeSide): string | undefined {
  const lacks = `${from.name} doesn’t have that.`;
  if (new Set(side.items).size !== side.items.length) return lacks;
  for (const uid of side.items) {
    const item = from.inventory.bag.find((i) => i.uid === uid);
    if (!item) return lacks;
    const stays = keepsItemsReason(state, from, item) ?? boundItemReason(state, from, item);
    if (stays) return stays;
  }
  for (const [r, n] of Object.entries(side.resources)) {
    if (n === undefined || n === 0) continue;
    if (!Number.isInteger(n) || n < 0) return 'Pick how many to trade.';
    if ((from.inventory.resources[r as ResourceId] ?? 0) < n) return lacks;
  }
  return undefined;
}

/** This hiker's pack once the trade is done. */
function packAfter(
  h: Hiker,
  out: TradeSide,
  into: TradeSide,
  from: Hiker,
): Pick<Hiker['inventory'], 'bag' | 'resources'> {
  const bag: ItemInstance[] = [
    ...h.inventory.bag.filter((i) => !out.items.includes(i.uid)),
    ...into.items.flatMap((uid) => from.inventory.bag.filter((i) => i.uid === uid)),
  ];
  const resources = { ...h.inventory.resources };
  const add = (r: ResourceId, n: number) => {
    const now = (resources[r] ?? 0) + n;
    if (now) resources[r] = now;
    else delete resources[r];
  };
  for (const [r, n] of resourcesOf(out)) add(r, -n);
  for (const [r, n] of resourcesOf(into)) add(r, n);
  return { bag, resources };
}

/** Does it all fit? One who's over their room already (Weak) can trade as long as they end no fuller. */
function fitReason(state: GameState, h: Hiker, out: TradeSide, into: TradeSide, from: Hiker) {
  const after: Hiker = { ...h, inventory: { ...h.inventory, ...packAfter(h, out, into, from) } };
  const then = { ...state, hikers: state.hikers.map((x) => (x.id === h.id ? after : x)) };
  const items = after.inventory.bag.length;
  if (items > h.inventory.bag.length && items > bagSlots(then, after).total) {
    return `${h.name}’s bag is full.`;
  }
  const count = resourceCount(after);
  if (count > resourceCount(h) && count > resourceLimit(then, after)) {
    return `${h.name}’s resources are full.`;
  }
  return undefined;
}

export function validateSwap(state: GameState, action: SwapAction): string | undefined {
  if (!state.coop) return 'Only in co-op.';
  const a = findHiker(state, action.hikerId);
  const b = findHiker(state, action.withId);
  const atStation = !!state.station && a?.status === 'checkedIn' && b?.status === 'checkedIn';
  const reason = atStation ? undefined : (notActiveReason(a) ?? notActiveReason(b));
  if (reason || !a || !b) return reason ?? 'Pick a hiker.';
  if (ownerOf(state, a.id) === ownerOf(state, b.id)) return 'Pick another player’s hiker.';
  if (!atStation && !canTrade(state, a, b)) return `${b.name} isn’t on this tile.`;
  if (isEmptySide(action.gives) && isEmptySide(action.gets)) return 'Pick at least one thing.';
  return (
    hasReason(state, a, action.gives) ??
    hasReason(state, b, action.gets) ??
    fitReason(state, a, action.gives, action.gets, b) ??
    fitReason(state, b, action.gets, action.gives, a)
  );
}

/**
 * Why these packs can't change hands like this, or null: whoever's turn it is,
 * and whatever windows are open (`validateAction` minds those).
 */
export const swapReason = (state: GameState, action: SwapAction): string | null =>
  validateSwap(state, action) ?? null;

export function applySwap(state: GameState, action: SwapAction): void {
  const a = mustFindHiker(state, action.hikerId);
  const b = mustFindHiker(state, action.withId);
  const { gives, gets } = action;
  const idsOf = (h: Hiker, side: TradeSide) =>
    side.items.flatMap((uid) => h.inventory.bag.filter((i) => i.uid === uid).map((i) => i.itemId));
  const said = {
    gives: { items: idsOf(a, gives), resources: Object.fromEntries(resourcesOf(gives)) },
    gets: { items: idsOf(b, gets), resources: Object.fromEntries(resourcesOf(gets)) },
  };
  const packA = packAfter(a, gives, gets, b);
  const packB = packAfter(b, gets, gives, a);
  Object.assign(a.inventory, packA);
  Object.assign(b.inventory, packB);
  pushEvent(state, { kind: 'swap', fromId: a.id, toId: b.id, ...said });
  // Each side that handed something over gave.
  const away = tileDistance(state.section, a.tileId, b.tileId);
  if (!isEmptySide(gives)) fireGive(state, a, b.id, away);
  if (!isEmptySide(gets)) fireGive(state, b, a.id, away);
}
