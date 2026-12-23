/**
 * Free actions with resources and items (they don't use the phase):
 * - give one resource or bag item to a hiker on the same tile (an active
 *   hiker can also take things from a passed-out one: Wyatt, Nov 7; their worn
 *   clothes come off with takeOff, src/engine/actions/dress.ts);
 * - return a resource to nature, +1 Abundance.
 *
 * Shift-drag (53-dec-7, section 4) gives or returns a whole stack at once
 * (`count`). A stack goes only where any one of it could go: on the same tile
 * (or anywhere with a Walkie-Talkie). A trait's reach (Gracie, Manager,
 * Carrier Pigeon) still sends one at a time.
 */
import { BALANCE } from '../../config/balance';
import { RESOURCES } from '../../content/resources';
import { changeAbundance } from '../abundance';
import {
  boundItemReason,
  fireDrop,
  fireGive,
  giveReach,
  type GiveKind,
  keepsItemsReason,
  tradesAnywhere,
} from '../effects';
import { tileDistance } from '../map';
import { isPresent } from '../items/presents';
import { bagSlots, resourceCount, resourceLimit } from '../inventory';
import { pushEvent } from '../log';
import type { Action, GameState, Hiker, ResourceId } from '../types';
import { findHiker, mustFindHiker, notActiveReason } from './common';

type GiveAction = Extract<Action, { type: 'give' }>;
type ReturnAction = Extract<Action, { type: 'returnToNature' }>;

export function validateGive(state: GameState, action: GiveAction): string | undefined {
  const from = findHiker(state, action.fromId);
  const to = findHiker(state, action.toId);
  // A passed-out hiker's things can be taken by an active hiker beside them.
  const takeFromOut = from?.status === 'passedOut';
  // At a ranger station, everyone checked in shares their packs.
  const atStation = !!state.station && from?.status === 'checkedIn' && to?.status === 'checkedIn';
  const reason = atStation
    ? undefined
    : ((takeFromOut ? undefined : notActiveReason(from)) ?? notActiveReason(to));
  if (reason || !from || !to) return reason;
  if (from.id === to.id) return 'Pick someone else to give it to.';
  if ((action.resource ? 1 : 0) + (action.itemUid ? 1 : 0) !== 1) return 'Pick one thing to give.';
  const count = action.count ?? 1;
  if (!Number.isInteger(count) || count < 1) return 'Pick how many to give.';
  if (count > 1 && !action.resource) return 'Pick one thing to give.';
  const item = action.itemUid
    ? from.inventory.bag.find((i) => i.uid === action.itemUid)
    : undefined;
  // Two Sizes Too Small: no giving items (taking from her while she's passed out still works).
  if (item && !takeFromOut) {
    const keeps = keepsItemsReason(state, from, item);
    if (keeps) return keeps;
  }
  // Express Delivery reaches for Presents before anything else (85, section 5.3).
  const what = !action.itemUid ? 'resource' : item && isPresent(item) ? 'present' : 'item';
  if (!takeFromOut && !canHandOver(state, from, to, what)) {
    return `${to.name} isn’t on this tile.`;
  }
  if (takeFromOut && from.tileId !== to.tileId) return `${to.name} isn’t on this tile.`;

  if (count > 1 && !stackReach(state, from, to)) return `${to.name} isn’t on this tile.`;

  if (action.resource) {
    if ((from.inventory.resources[action.resource] ?? 0) < count)
      return `${from.name} doesn’t have that.`;
    if (resourceCount(to) + count > resourceLimit(state, to))
      return `${to.name}’s resources are full.`;
  }
  if (action.itemUid) {
    if (!item) return `${from.name} doesn’t have that.`;
    // Puked Nuggets stay with their maker until Nugget Puker III (44-phase-12g.md, section 13).
    const bound = boundItemReason(state, from, item);
    if (bound) return bound;
    if (to.inventory.bag.length >= bagSlots(state, to).total) return `${to.name}’s bag is full.`;
  }
  return undefined;
}

/**
 * Can `from` hand this kind of thing to `to` where they stand? On the same
 * tile always; farther with a Walkie-Talkie (either one, anywhere) or a trait
 * (Manager: items to and from the next tile; Carrier Pigeon: sending anywhere;
 * Express Delivery: Presents, then items, then resources).
 */
export function canHandOver(state: GameState, from: Hiker, to: Hiker, what: GiveKind): boolean {
  if (from.tileId === to.tileId) return true;
  if (tradesAnywhere(state, from) || tradesAnywhere(state, to)) return true;
  const reach = Math.max(
    giveReach(state, from, what, 'sender'),
    giveReach(state, to, what, 'receiver'),
  );
  return reach > 0 && tileDistance(state.section, from.tileId, to.tileId) <= reach;
}

/** Can a whole stack go from one to the other: on the same tile, or anywhere with a Walkie-Talkie? */
function stackReach(state: GameState, from: Hiker, to: Hiker): boolean {
  return from.tileId === to.tileId || tradesAnywhere(state, from) || tradesAnywhere(state, to);
}

/**
 * How many of a resource a Shift-drag gives (53-dec-7, section 4): as many as
 * `to` has room for, when the stack can reach them; otherwise 1.
 */
export function stackGiveCount(
  state: GameState,
  from: Hiker,
  to: Hiker,
  resource: ResourceId,
): number {
  const have = from.inventory.resources[resource] ?? 0;
  if (!stackReach(state, from, to)) return Math.min(1, have);
  return Math.max(0, Math.min(have, resourceLimit(state, to) - resourceCount(to)));
}

export function applyGive(state: GameState, action: GiveAction): void {
  const from = mustFindHiker(state, action.fromId);
  const to = mustFindHiker(state, action.toId);
  const taken = from.status === 'passedOut' ? { taken: true as const } : {};
  if (action.resource) {
    const r = action.resource;
    const n = action.count ?? 1;
    from.inventory.resources[r] = (from.inventory.resources[r] ?? 0) - n;
    if (!from.inventory.resources[r]) delete from.inventory.resources[r];
    to.inventory.resources[r] = (to.inventory.resources[r] ?? 0) + n;
    pushEvent(state, {
      kind: 'give',
      fromId: from.id,
      toId: to.id,
      resource: r,
      ...(n > 1 ? { count: n } : {}),
      ...taken,
    });
    fireGive(state, from, to.id, tileDistance(state.section, from.tileId, to.tileId));
    return;
  }
  const i = from.inventory.bag.findIndex((it) => it.uid === action.itemUid);
  const [item] = from.inventory.bag.splice(i, 1);
  if (!item) return;
  to.inventory.bag.push(item);
  pushEvent(state, { kind: 'give', fromId: from.id, toId: to.id, itemId: item.itemId, ...taken });
  fireGive(state, from, to.id, tileDistance(state.section, from.tileId, to.tileId));
}

export function validateReturn(state: GameState, action: ReturnAction): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  const reason = notActiveReason(hiker);
  if (reason || !hiker) return reason;
  const count = action.count ?? 1;
  if (!Number.isInteger(count) || count < 1) return 'Pick how many to return.';
  if ((hiker.inventory.resources[action.resource] ?? 0) < count)
    return `${hiker.name} doesn’t have that.`;
  if (!RESOURCES.some((r) => r.id === action.resource)) return 'That isn’t a resource.';
  return undefined;
}

export function applyReturn(state: GameState, action: ReturnAction): void {
  const hiker = mustFindHiker(state, action.hikerId);
  const r = action.resource;
  const node = RESOURCES.find((x) => x.id === r)?.node;
  if (!node) return;
  const n = action.count ?? 1;
  hiker.inventory.resources[r] = (hiker.inventory.resources[r] ?? 0) - n;
  if (!hiker.inventory.resources[r]) delete hiker.inventory.resources[r];
  changeAbundance(state, BALANCE.abundance.returnToNature * n);
  pushEvent(state, {
    kind: 'returned',
    hikerId: hiker.id,
    resource: r,
    node,
    ...(n > 1 ? { count: n } : {}),
  });
}

type DropAction = Extract<Action, { type: 'dropItem' }>;

/** Dropping a bag item for good (Weak can leave a hiker with one more than fits). */
export function validateDrop(state: GameState, action: DropAction): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  const reason = notActiveReason(hiker);
  if (reason || !hiker) return reason;
  const item = hiker.inventory.bag.find((i) => i.uid === action.itemUid);
  if (!item) return `${hiker.name} doesn’t have that.`;
  return boundItemReason(state, hiker, item);
}

export function applyDrop(state: GameState, action: DropAction): void {
  const hiker = mustFindHiker(state, action.hikerId);
  const i = hiker.inventory.bag.findIndex((it) => it.uid === action.itemUid);
  const [item] = hiker.inventory.bag.splice(i, 1);
  if (!item) return;
  pushEvent(state, {
    kind: 'lost',
    hikerId: hiker.id,
    resources: [],
    items: [item.itemId],
    cause: 'dropped',
  });
  // Long Distance Logistics: caps for what was dropped (55, section 30).
  fireDrop(state, hiker, item);
}

/** How many bag items don't fit any more (Weak). */
export function overBag(state: GameState, hiker: GameState['hikers'][number]): number {
  return Math.max(0, hiker.inventory.bag.length - bagSlots(state, hiker).total);
}
