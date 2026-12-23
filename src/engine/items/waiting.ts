/**
 * Items waiting on a tile (85-holiday-hikers-skill-trails.md, section 2.2):
 * one a hiker gets with no room in their bag (a Present's second item, an
 * Advent Chocolate, a Black Present) stays on their tile, for them.
 *
 * - It goes in their bag as soon as there's room, while they're on the tile.
 * - Once they've gone, it's for anyone on the tile with room. The one it was
 *   for still comes first if they're back.
 *
 * Claude's call: nothing waited on a tile before this.
 */
import { bagSlots } from '../inventory';
import { pushEvent } from '../log';
import type { GameState, Hiker, ItemInstance } from '../types';

const hasRoom = (state: GameState, h: Hiker): boolean =>
  h.inventory.bag.length < bagSlots(state, h).total;

/** Puts an item in the hiker's bag, or leaves it on their tile when it's full. True when it fit. */
export function giveOrLeave(
  state: GameState,
  hiker: Hiker,
  item: ItemInstance,
  cause: string,
): boolean {
  if (hasRoom(state, hiker)) {
    hiker.inventory.bag.push(item);
    return true;
  }
  const tile = state.section.tiles[hiker.tileId];
  if (!tile) return false;
  (tile.waiting ??= []).push({ item, for: hiker.id });
  pushEvent(state, {
    kind: 'leftHere',
    hikerId: hiker.id,
    tileId: tile.id,
    itemId: item.itemId,
    cause,
  });
  return false;
}

const here = (h: Hiker, tileId: string): boolean =>
  h.tileId === tileId && (h.status === 'active' || h.status === 'checkedIn');

/** After every action: hikers with room pick up what's waiting on their tile. */
export function pickUpWaiting(state: GameState): void {
  for (const tileId of new Set(state.hikers.map((h) => h.tileId))) {
    const tile = state.section.tiles[tileId];
    if (!tile?.waiting?.length) continue;
    const left: NonNullable<typeof tile.waiting> = [];
    for (const w of tile.waiting) {
      const owner = state.hikers.find((h) => h.id === w.for && here(h, tileId));
      const who = owner
        ? hasRoom(state, owner)
          ? owner
          : undefined
        : state.hikers.find((h) => here(h, tileId) && hasRoom(state, h));
      if (!who) {
        left.push(w);
        continue;
      }
      who.inventory.bag.push(w.item);
      pushEvent(state, { kind: 'pickedUp', hikerId: who.id, tileId, itemId: w.item.itemId });
    }
    if (left.length) tile.waiting = left;
    else delete tile.waiting;
  }
}
