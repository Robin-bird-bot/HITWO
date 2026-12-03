import { ownerLeft } from '../items/shelters';
import { opensOnArrival, revealTile } from '../challenges/reveal';
import { noteArrival } from '../challenges/trials';
import { moveCost } from '../costs';
import { CARDS } from '../../content/challenges';
import { canActReason, fireMove, holdsArrival, slipsPast } from '../effects';
import { freeMoveFor, spendFreeMove } from '../items/freeMoves';
import { pushEvent } from '../log';
import { checkInArrivals } from '../station/checkIn';
import { routeBetween } from '../offTrail';
import type { Action, GameState, Hiker } from '../types';
import { bringCarried, carryMoveReason } from './carry';
import {
  enterTile,
  findHiker,
  moraleCostReason,
  mustFindHiker,
  payCost,
  phaseActionReason,
  tileEntryReason,
  spendAction,
} from './common';

type MoveAction = Extract<Action, { type: 'move' }>;

export function validateMove(state: GameState, action: MoveAction): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  // Shoes can give a move that doesn't use the action (Jogging Shoes, Hiking Crocs).
  const free =
    hiker?.status === 'active' && hiker.acted && freeMoveFor(state, hiker, action.toTileId);
  const reason = free
    ? canActReason(state, hiker, { action, role: 'actor', phase: state.phase })
    : phaseActionReason(state, hiker, action);
  if (reason || !hiker) return reason;
  if (!state.section.tiles[action.toTileId]) return 'That tile isn’t on the map.';
  if (!routeBetween(state, hiker, action.toTileId, 'move')) {
    return 'That tile isn’t connected to this one.';
  }
  const entry = tileEntryReason(state, action.toTileId);
  if (entry) return entry;
  const carry = carryMoveReason(state, [hiker]);
  if (carry) return carry;
  return moraleCostReason(hiker, moveCost(state, hiker.id, action.toTileId)?.morale ?? 0);
}

export function applyMove(state: GameState, action: MoveAction): void {
  const hiker = mustFindHiker(state, action.hikerId);
  const line = routeBetween(state, hiker, action.toTileId, 'move');
  const cost = moveCost(state, hiker.id, action.toTileId);
  if (!line || !cost) throw new Error('applyMove: not adjacent');

  const from = hiker.tileId;
  // Moving on from a tile whose card waited for them (Traveller II): it stays, shown, for whoever comes next.
  if (state.waiting?.hikerId === hiker.id && state.waiting.tileId === from) {
    const left = state.section.tiles[from]?.revealedCard;
    if (left) delete left.hidden;
    delete state.waiting;
  }
  const target = state.section.tiles[action.toTileId];
  const firstHere = !target?.visited;
  // A card still waiting on a visited tile opens too (a Prepper went there alone).
  const opens = !!target && opensOnArrival(target);
  // Worked out before they leave, as the cost was (Stalker looks at who's there now).
  const free = freeMoveFor(state, hiker, action.toTileId);
  hiker.cameFrom = from;
  hiker.tileId = action.toTileId;
  // The first hiker to cross a line paints it their color (Phase 10.5).
  line.walkedBy ??= hiker.id;
  // Whoever they carry comes along.
  const carried = bringCarried(state, [hiker], from).map((c) => c.id);
  // A shelter they set up packs itself, if there's room (Phase 10.6).
  ownerLeft(state, hiker, from);
  if (free) spendFreeMove(state, hiker, free);
  else spendAction(state, hiker);
  const revealed = enterTile(state, hiker.tileId);
  pushEvent(state, {
    kind: 'move',
    hikerId: hiker.id,
    from,
    to: hiker.tileId,
    brought: [],
    ...(carried.length ? { carried } : {}),
    ...(revealed.length ? { revealed } : {}),
  });
  payCost(state, hiker, cost, 'Move');
  fireMove(state, hiker, {
    from,
    to: hiker.tileId,
    role: 'actor',
    line,
    via: 'move',
    firstVisit: firstHere,
  });
  noteArrival(state, [hiker.id, ...carried], hiker.tileId);
  // On the checkpoint, they check in (with anyone they carry).
  checkInArrivals(state, [hiker.id, ...carried], hiker.tileId);
  // The first hiker to land on a tile triggers its card, unless they slip past it (Trespasser II),
  // or it waits while they can still move on (Traveller II).
  if (opens && !slippedPast(state, hiker) && !heldForNow(state, hiker)) {
    revealTile(state, hiker.tileId, [hiker.id, ...carried]);
  }
}

/**
 * Traveller II (44-phase-12g.md, section 13): the card on the tile she
 * reached waits while she can still move on. Moving on leaves it shown for
 * whoever comes next; staying, it opens when the phase ends.
 */
function heldForNow(state: GameState, hiker: Hiker): boolean {
  const tile = state.section.tiles[hiker.tileId];
  const placed = tile?.revealedCard;
  if (!tile || !placed) return false;
  const by = holdsArrival(state, hiker, tile.id);
  if (!by) return false;
  delete placed.hidden;
  state.waiting = { hikerId: hiker.id, tileId: tile.id };
  pushEvent(state, {
    kind: 'trait',
    hikerId: hiker.id,
    trait: by,
    text: `What’s here waits: it opens if ${hiker.name} stays.`,
  });
  return true;
}

/** A card that waited (Traveller II) opens when the phase ends with its hiker still there. */
export function openWaiting(state: GameState): void {
  const w = state.waiting;
  if (!w) return;
  delete state.waiting;
  const hiker = state.hikers.find((h) => h.id === w.hikerId);
  if (!hiker || hiker.tileId !== w.tileId || hiker.status !== 'active') return;
  revealTile(state, w.tileId, [hiker.id]);
}

/**
 * Moving alone onto a challenge, a trait may keep it from going off
 * (Trespasser II). The card stays on the tile, shown, for whoever comes next.
 */
function slippedPast(state: GameState, hiker: Hiker): boolean {
  const tile = state.section.tiles[hiker.tileId];
  const placed = tile?.revealedCard;
  if (!tile || !placed || CARDS[placed.cardId]?.kind !== 'challenge') return false;
  const by = slipsPast(state, hiker, tile.id);
  if (!by) return false;
  delete placed.hidden;
  pushEvent(state, {
    kind: 'trait',
    hikerId: hiker.id,
    trait: by,
    text: `${hiker.name} slipped past the challenge here. It waits for whoever comes next.`,
  });
  return true;
}
