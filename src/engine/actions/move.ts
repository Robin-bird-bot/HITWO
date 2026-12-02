import { ownerLeft } from '../items/shelters';
import { opensOnArrival, revealTile } from '../challenges/reveal';
import { noteArrival } from '../challenges/trials';
import { moveCost } from '../costs';
import { CARDS } from '../../content/challenges';
import { canActReason, fireMove, slipsPast } from '../effects';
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
  // The first hiker to land on a tile triggers its card, unless they slip past it (Trespasser II).
  if (opens && !slippedPast(state, hiker)) revealTile(state, hiker.tileId, [hiker.id, ...carried]);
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
