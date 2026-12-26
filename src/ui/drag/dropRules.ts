/**
 * Which drops are valid, and what each does (Nov 14 update, section 6).
 * Pure, so it's tested; the screens ask these while something is dragged.
 * Each one asks the engine (validateAction) whether the action a drop would
 * make can happen, so a spot only glows when the drop would work.
 */
import { ITEMS } from '../../content';
import {
  giveTag,
  bagSlots,
  findOffer,
  mapTargets,
  resourceCount,
  resourceLimit,
  stackGiveCount,
  validateAction,
  type Action,
  type EquipSlot,
  type GameState,
  type Hiker,
  type HikerId,
  type TileId,
} from '../../engine';
import { BALANCE } from '../../config/balance';
import { ownerOf } from '../../engine/coop';
import { traderOf, tradersFor, tradeReach, type TradeThing } from '../trade/draft';
import { TRADE } from '../trade/tradeWords';
import { moveTargets } from '../game/movePlan';
import { packClick, verbFor, type PackClick } from '../game/packClick';
import type { DragPayload } from './drag';

const ok = (state: GameState, action: Action) => validateAction(state, action) === null;
const hikerOf = (state: GameState, id: HikerId) => state.hikers.find((h) => h.id === id);
const itemOf = (state: GameState, p: DragPayload) =>
  p.kind === 'item'
    ? hikerOf(state, p.hikerId)?.inventory.bag.find((i) => i.uid === p.itemUid)
    : undefined;
const defOf = (state: GameState, p: DragPayload) => ITEMS[itemOf(state, p)?.itemId ?? ''];

/**
 * How many of a dragged resource go: 1, or the whole stack held now when
 * Shift was down as the drag started (53-dec-7, section 4).
 */
export function dragCount(state: GameState, p: DragPayload): number {
  if (p.kind !== 'resource') return 1;
  const have = hikerOf(state, p.hikerId)?.inventory.resources[p.resource] ?? 0;
  return p.all ? have : Math.min(1, have);
}

/** A count only when it's more than 1, so a single give or return is the same action as before. */
const countOf = (n: number) => (n > 1 ? { count: n } : {});

// ── Hikers ───────────────────────────────────────────────────────────────────

/** A hiker can be picked up off the map while they're on the trail and awake. */
export function canDragHiker(hiker: Hiker | undefined): boolean {
  return hiker?.status === 'active';
}

/** The tiles a dragged hiker can be dropped on: every connected tile they can move to now. */
export function hikerDropTiles(state: GameState, hikerId: HikerId): ReadonlySet<TileId> {
  const hiker = hikerOf(state, hikerId);
  if (!canDragHiker(hiker) || !hiker) return new Set();
  return new Set(
    moveTargets(state, hiker, { kind: 'move' })
      .filter((t) => t.reason === null)
      .map((t) => t.tileId),
  );
}

// ── Items and resources on the trail ─────────────────────────────────────────

/**
 * What a pack thing dropped on a hiker's party frame (or their token) does
 * (42-phase-12e.md, section 7): no questions. On someone else, it's given at
 * once when it can be; when it can't, the frame says why. On their own frame,
 * food is eaten and a Present opened.
 */
export type PortraitDrop =
  | { kind: 'give'; action: Action }
  | { kind: 'eat'; action: Action }
  | { kind: 'open'; action: Action }
  /** Another player's thing, on one of this player's hikers: it's asked for (97, section 5.1). */
  | { kind: 'trade'; thing: TradeThing }
  /** It can't be given: the frame shows why ("Not on the same tile"). */
  | { kind: 'no'; why: string };

/** The engine's reason, short enough for a frame. */
function shortWhy(reason: string): string {
  if (/isn’t on this tile/.test(reason)) return 'Not on the same tile';
  if (/bag is full/.test(reason)) return 'Bag full';
  if (/resources are full/.test(reason)) return 'No room';
  return reason;
}

export function portraitDrop(state: GameState, p: DragPayload, toId: HikerId): PortraitDrop | null {
  if (p.kind !== 'resource' && p.kind !== 'item') return null;
  if (p.hikerId === toId) {
    if (p.kind !== 'item') return null;
    if (defOf(state, p)?.type === 'present') {
      const open: Action = { type: 'openPresent', hikerId: toId, itemUid: p.itemUid };
      return ok(state, open) ? { kind: 'open', action: open } : null;
    }
    const eat: Action = { type: 'eat', hikerId: toId, itemUid: p.itemUid };
    return defOf(state, p)?.type === 'food' && ok(state, eat) ? { kind: 'eat', action: eat } : null;
  }
  // From another player's hiker to one of this player's: a trade, if they're in reach.
  if (tradeReach(state, p.hikerId) !== 'no' && ownerOf(state, toId) === traderOf(state)) {
    if (!tradersFor(state, p.hikerId, traderOf(state)).some((h) => h.id === toId))
      return { kind: 'no', why: TRADE.tooFar };
    return {
      kind: 'trade',
      thing:
        p.kind === 'item' ? { item: p.itemUid } : { resource: p.resource, n: dragCount(state, p) },
    };
  }
  // A whole stack goes as far as it can: as many as they have room for.
  const from = hikerOf(state, p.hikerId);
  const to = hikerOf(state, toId);
  const n =
    p.kind === 'resource' && p.all && from && to ? stackGiveCount(state, from, to, p.resource) : 1;
  const give: Action =
    p.kind === 'resource'
      ? { type: 'give', fromId: p.hikerId, toId, resource: p.resource, ...countOf(n) }
      : { type: 'give', fromId: p.hikerId, toId, itemUid: p.itemUid };
  const why = validateAction(state, give);
  if (!why) return { kind: 'give', action: give };
  // A camp meal (Phase 10.6): they eat a bite straight from the owner's pack.
  if (p.kind === 'item' && defOf(state, p)?.campMeal) {
    const campEat: Action = {
      type: 'eat',
      hikerId: toId,
      itemUid: p.itemUid,
      fromHikerId: p.hikerId,
    };
    if (ok(state, campEat)) return { kind: 'eat', action: campEat };
  }
  return { kind: 'no', why: shortWhy(why) };
}

/**
 * The tag on a frame a trait reaches from another tile while something it can
 * take is dragged: EXPRESS (Express Delivery; 85, section 5.3).
 */
export function reachTag(state: GameState, p: DragPayload, toId: HikerId): string | undefined {
  if (p.kind !== 'resource' && p.kind !== 'item') return undefined;
  const from = hikerOf(state, p.hikerId);
  const to = hikerOf(state, toId);
  if (!from || !to || from.tileId === to.tileId) return undefined;
  if (portraitDrop(state, p, toId)?.kind !== 'give') return undefined;
  const what =
    p.kind === 'resource' ? 'resource' : defOf(state, p)?.type === 'present' ? 'present' : 'item';
  return giveTag(state, from, to, what);
}

/**
 * A party frame's pack count while a resource or item is dragged (55-medium-
 * fixes-caps-and-the-shop.md, section 4): resources held of the hiker's
 * resource limit (Fanny Packs included), or bag slots used of their slots.
 * Null for any other drag.
 */
export interface PackCount {
  kind: 'resource' | 'item';
  held: number;
  limit: number;
  /** Nothing more fits: the badge is red. */
  full: boolean;
}

export function packCount(state: GameState, p: DragPayload, hikerId: HikerId): PackCount | null {
  if (p.kind !== 'resource' && p.kind !== 'item') return null;
  const h = hikerOf(state, hikerId);
  if (!h) return null;
  const held = p.kind === 'resource' ? resourceCount(h) : h.inventory.bag.length;
  const limit = p.kind === 'resource' ? resourceLimit(state, h) : bagSlots(state, h).total;
  return { kind: p.kind, held, limit, full: held >= limit };
}

/** Clothes dropped on one of the wearer's slots: put them on, if it's their slot. */
export function slotDrop(state: GameState, p: DragPayload, slot: EquipSlot): Action | null {
  if (p.kind !== 'item' || defOf(state, p)?.slot !== slot) return null;
  const putOn: Action = { type: 'putOn', hikerId: p.hikerId, itemUid: p.itemUid };
  return ok(state, putOn) ? putOn : null;
}

/** What a pack thing dropped on a map tile does: a map tool's tile, or a shelter on its own tile. */
export type TileDrop = { kind: 'tool'; action: Action } | { kind: 'place'; action: Action };

export function tileDrop(state: GameState, p: DragPayload, tileId: TileId): TileDrop | null {
  if (p.kind !== 'item') return null;
  const hiker = hikerOf(state, p.hikerId);
  const def = defOf(state, p);
  if (!hiker || !def) return null;
  if (def.type === 'shelter') {
    const place: Action = { type: 'setUpShelter', hikerId: hiker.id, itemUid: p.itemUid };
    return tileId === hiker.tileId && ok(state, place) ? { kind: 'place', action: place } : null;
  }
  const map = def.use?.map;
  if (!map?.pick || !mapTargets(state, hiker, map).includes(tileId)) return null;
  const use: Action = {
    type: 'useItem',
    hikerId: hiker.id,
    itemUid: p.itemUid,
    targetId: hiker.id,
    choice: tileId,
  };
  return ok(state, use) ? { kind: 'tool', action: use } : null;
}

/**
 * What a pack thing let go over the trail map offers (42-phase-12e.md,
 * section 7), in a small menu at the drop point: an item's use (EAT, PUT ON,
 * USE…) and DROP; a resource's RETURN TO NATURE.
 */
export type MapDropOption =
  | { kind: 'use'; label: string; click: PackClick }
  | { kind: 'drop'; label: string; action: Action }
  | { kind: 'return'; label: string; action: Action };

export function mapDropOptions(state: GameState, p: DragPayload): MapDropOption[] {
  const hiker = p.kind === 'item' || p.kind === 'resource' ? hikerOf(state, p.hikerId) : undefined;
  if (!hiker || hiker.status !== 'active') return [];
  if (p.kind === 'resource') {
    const n = dragCount(state, p);
    const action: Action = {
      type: 'returnToNature',
      hikerId: hiker.id,
      resource: p.resource,
      ...countOf(n),
    };
    return ok(state, action)
      ? [
          {
            kind: 'return',
            label: `RETURN TO NATURE (+${BALANCE.abundance.returnToNature * n} Abundance)`,
            action,
          },
        ]
      : [];
  }
  if (p.kind !== 'item') return [];
  const out: MapDropOption[] = [];
  const click = packClick(state, hiker, p.itemUid);
  if (click.kind !== 'blocked' && click.kind !== 'look') {
    out.push({ kind: 'use', label: verbFor(hiker, p.itemUid), click });
  }
  const drop: Action = { type: 'dropItem', hikerId: hiker.id, itemUid: p.itemUid };
  if (ok(state, drop)) out.push({ kind: 'drop', label: 'DROP', action: drop });
  return out;
}

/** Anything to do with it over the map? */
export const mapDrop = (state: GameState, p: DragPayload): boolean =>
  mapDropOptions(state, p).length > 0;

// ── The ranger station ───────────────────────────────────────────────────────

/** A counter card can be picked up while it's for sale and the party can afford it. */
export function canPickUpOffer(state: GameState, offerId: string): boolean {
  const station = state.station;
  const offer = station ? findOffer(station, offerId) : undefined;
  if (!offer || offer.sold || offer.kind === 'special') return false;
  return state.caps >= offer.price;
}

/** A counter card dropped on a hiker's pack: they buy it, if they can take it. */
export function buyDrop(state: GameState, p: DragPayload, hikerId: HikerId): Action | null {
  if (p.kind !== 'offer' || !canPickUpOffer(state, p.offerId)) return null;
  const buy: Action = { type: 'buy', offerId: p.offerId, hikerId };
  return ok(state, buy) ? buy : null;
}

/**
 * A pack thing dropped on the sell slot: what's being sold. A resource sells
 * 1 (or the fewest worth a cap: 1 Wood isn't), or the whole stack with Shift
 * (53-dec-7, section 4); the confirm can change how many.
 */
export function sellDrop(
  state: GameState,
  p: DragPayload,
): { hikerId: HikerId; itemUid?: string; resource?: string; count?: number } | null {
  // At the station, or the Merchant's pop-up (53-dec-7, section 7): the sell action says where.
  if (p.kind === 'item') {
    return ok(state, { type: 'sell', hikerId: p.hikerId, itemUid: p.itemUid })
      ? { hikerId: p.hikerId, itemUid: p.itemUid }
      : null;
  }
  if (p.kind === 'resource') {
    const have = hikerOf(state, p.hikerId)?.inventory.resources[p.resource] ?? 0;
    const sells = (count: number) =>
      ok(state, { type: 'sell', hikerId: p.hikerId, resource: p.resource, count });
    const first = p.all ? have : Array.from({ length: have }, (_, i) => i + 1).find(sells);
    return first && sells(first)
      ? { hikerId: p.hikerId, resource: p.resource, count: first }
      : null;
  }
  return null;
}
