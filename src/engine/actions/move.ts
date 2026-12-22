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
import { noteMove } from '../trailRecord';
import type { Action, GameState, Hiker, TileId } from '../types';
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
  stepTo(state, mustFindHiker(state, action.hikerId), action.toTileId, { by: 'action' });
}

/** Why another hiker's ability can't move this one to that tile, if anything (Kai's Commander). */
export function movedForReason(
  state: GameState,
  hiker: Hiker,
  toTileId: string,
): string | undefined {
  if (hiker.status !== 'active') return `${hiker.name} can’t move right now.`;
  const reason = canActReason(state, hiker, {
    action: { type: 'move', hikerId: hiker.id, toTileId },
    role: 'actor',
    phase: state.phase,
  });
  if (reason) return reason;
  if (!state.section.tiles[toTileId]) return 'That tile isn’t on the map.';
  if (!routeBetween(state, hiker, toTileId, 'move')) return 'That tile isn’t connected to theirs.';
  const entry = tileEntryReason(state, toTileId);
  if (entry) return entry;
  const carry = carryMoveReason(state, [hiker]);
  if (carry) return carry;
  return moraleCostReason(hiker, moveCost(state, hiker.id, toTileId)?.morale ?? 0);
}

/**
 * A move another hiker makes for this one (Kai's Commander,
 * 48-hikers-games-and-gallery.md, section 4.1): along a line, as the Move
 * action, but it doesn't use their action. They pay its cost when `pay`.
 */
export function moveForThem(
  state: GameState,
  hiker: Hiker,
  toTileId: string,
  pay: boolean,
  cause: string,
): void {
  if (movedForReason(state, hiker, toTileId)) return;
  stepTo(state, hiker, toTileId, { by: 'other', pay, cause });
}

/** One hiker's move along a line: by their Move action, or by someone else's ability. */
function stepTo(
  state: GameState,
  hiker: Hiker,
  toTileId: string,
  how: { by: 'action' } | { by: 'other'; pay: boolean; cause: string },
): void {
  const action = { type: 'move' as const, hikerId: hiker.id, toTileId };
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
  const free = how.by === 'action' ? freeMoveFor(state, hiker, action.toTileId) : undefined;
  hiker.cameFrom = from;
  hiker.tileId = action.toTileId;
  // The first hiker to cross a line paints it their color (Phase 10.5); a
  // longer move (Shifty II) paints the lines on its way.
  line.walkedBy ??= hiker.id;
  for (const id of line.far?.lines ?? []) {
    const real = state.section.lines.find((l) => l.id === id);
    if (real) real.walkedBy ??= hiker.id;
  }
  // Whoever they carry comes along.
  const carried = bringCarried(state, [hiker], from).map((c) => c.id);
  // A shelter they set up packs itself, if there's room (Phase 10.6).
  ownerLeft(state, hiker, from);
  // Moved by someone else's ability: it doesn't use their action (Commander).
  if (how.by === 'other')
    pushEvent(state, { kind: 'freeAction', hikerId: hiker.id, cause: how.cause });
  else if (free) spendFreeMove(state, hiker, free);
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
  if (how.by === 'action' || how.pay) payCost(state, hiker, cost, 'Move');
  noteMove(state, hiker.id, from, hiker.tileId, carried, line);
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
 * Straight onto any tile, with no line and no cost, arriving as a move does
 * (Teleport; 55-medium-fixes-caps-and-the-shop.md, section 31): the tile is
 * entered, anyone carried comes along, the checkpoint checks them in, and the
 * tile's card opens unless something keeps it from them (Hidden). It isn't a
 * move along a line, so nothing that listens for moves hears of it.
 */
export function arriveAt(state: GameState, hiker: Hiker, tileId: TileId, cause: string): void {
  const target = state.section.tiles[tileId];
  const from = hiker.tileId;
  if (!target || from === tileId) return;
  if (state.waiting?.hikerId === hiker.id && state.waiting.tileId === from) {
    const left = state.section.tiles[from]?.revealedCard;
    if (left) delete left.hidden;
    delete state.waiting;
  }
  const opens = opensOnArrival(target);
  hiker.cameFrom = from;
  hiker.tileId = tileId;
  const carried = bringCarried(state, [hiker], from).map((c) => c.id);
  ownerLeft(state, hiker, from);
  const revealed = enterTile(state, tileId);
  pushEvent(state, {
    kind: 'move',
    hikerId: hiker.id,
    from,
    to: tileId,
    brought: [],
    ...(carried.length ? { carried } : {}),
    ...(revealed.length ? { revealed } : {}),
  });
  pushEvent(state, {
    kind: 'trait',
    hikerId: hiker.id,
    trait: cause,
    text: `${hiker.name} popped up on another tile.`,
  });
  noteArrival(state, [hiker.id, ...carried], tileId);
  checkInArrivals(state, [hiker.id, ...carried], tileId);
  if (opens && !slippedPast(state, hiker)) revealTile(state, tileId, [hiker.id, ...carried]);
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
