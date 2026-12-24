/**
 * Planned moves (87-online-co-op.md, sections 4.3 and 4.6). A move online
 * waits for everyone's DONE: nothing moves and nothing is paid until then. A
 * Move All plans the player's own hikers, and asks for the others'.
 *
 * The functions that change a state change the one they're given.
 */
import { validateAction } from '../applyAction';
import { ownerOf, ownerReason, type CoopState, type MovePlan, type PlayerIndex } from '../coop';
import { moveAllCost, moveCost } from '../costs';
import { freeMoveFor } from '../items/freeMoves';
import type { Action, GameState, Hiker, HikerId, StatAmounts, TileId } from '../types';
import { viewFor } from './windows';

type Of<T extends Action['type']> = Extract<Action, { type: T }>;

const NOTHING: StatAmounts = { energy: 0, appetite: 0, morale: 0 };

const hikerOf = (state: GameState, id: HikerId): Hiker | undefined =>
  state.hikers.find((h) => h.id === id);

/** The move a plan stands for, as today's action. */
export function plannedAction(
  hikerId: HikerId,
  plan: Pick<MovePlan, 'path' | 'bring' | 'ride'>,
): Of<'move'> | Of<'moveAll'> {
  const toTileId = plan.path[plan.path.length - 1]!;
  return plan.bring?.length
    ? {
        type: 'moveAll',
        hikerId,
        toTileId,
        bring: plan.bring,
        ...(plan.ride ? { ride: true as const } : {}),
      }
    : { type: 'move', hikerId, toTileId };
}

/** The hikers another player has been asked to bring along with this one's Move All. */
export const askedBy = (c: CoopState, by: HikerId): HikerId[] =>
  Object.keys(c.requests ?? {}).filter((id) => c.requests?.[id]?.by === by);

/** The requests waiting for this player's answer. */
export function requestsFor(state: GameState, p: PlayerIndex): HikerId[] {
  return Object.keys(state.coop?.requests ?? {}).filter((id) => ownerOf(state, id) === p);
}

/** `Answer Wyatt first.`, while one of this player's hikers has been asked. */
export function answerFirst(state: GameState, p: PlayerIndex): string | undefined {
  const c = state.coop;
  const id = requestsFor(state, p)[0];
  const by = id && c?.requests?.[id]?.by;
  if (!c || !by) return undefined;
  return `Answer ${c.players[ownerOf(state, by)]?.name ?? 'them'} first.`;
}

/** A plan made again, or asked for again: the player isn't done any more. */
export function notDone(c: CoopState, p: PlayerIndex): void {
  c.done = c.done?.filter((q) => q !== p);
  c.end = c.end?.filter((q) => q !== p);
}

// --- Planning ---------------------------------------------------------------

export function planReason(
  state: GameState,
  action: Of<'planMove'>,
  p: PlayerIndex,
): string | undefined {
  const { hikerId, path, bring = [], ride } = action;
  if (path.length !== 1) return 'Pick a tile next to theirs.';
  const mine = ownerReason(state, [hikerId, ...bring], p);
  if (mine) return mine;
  // What's on the tile they stand on opens before they can leave it.
  if (state.challengeQueue?.some((q) => q.hikerIds.includes(hikerId))) {
    return 'What’s on this tile opens first.';
  }
  return (
    validateAction(viewFor(state, p), plannedAction(hikerId, { path, bring, ride })) ?? undefined
  );
}

export function applyPlan(state: GameState, action: Of<'planMove'>, p: PlayerIndex): void {
  const c = state.coop!;
  const { hikerId, path, bring = [], ride } = action;
  for (const id of [hikerId, ...bring]) dropPlan(c, id);
  const plans = (c.plans ??= {});
  const follow = bring.length ? undefined : followed(state, hikerId, path[0]!);
  plans[hikerId] = {
    path: [...path],
    cost: NOTHING,
    ...(bring.length ? { bring: [...bring] } : {}),
    ...(ride ? { ride: true as const } : {}),
    ...(follow ? { follow } : {}),
  };
  for (const id of bring) plans[id] = { path: [...path], cost: NOTHING, with: hikerId };
  notDone(c, p);
  priceGroup(state, hikerId);
}

/** Stalker's move is to a hiker: who's on the tile, first in party order. */
function followed(state: GameState, hikerId: HikerId, tileId: TileId): HikerId | undefined {
  const hiker = hikerOf(state, hikerId);
  if (!hiker || !freeMoveFor(state, hiker, tileId)?.trait?.follows) return undefined;
  return state.hikers.find(
    (h) => h.id !== hikerId && h.tileId === tileId && h.status !== 'abandoned',
  )?.id;
}

/** Takes a hiker's plan away: a Move All's goes with everyone in it, and with whoever was asked. */
export function dropPlan(c: CoopState, hikerId: HikerId): void {
  const plan = c.plans?.[hikerId];
  if (c.plans && plan) {
    delete c.plans[hikerId];
    for (const id of plan.bring ?? []) delete c.plans[id];
    const leader = plan.with ? c.plans[plan.with] : undefined;
    if (leader?.bring) {
      leader.bring = leader.bring.filter((id) => id !== hikerId);
      if (!leader.bring.length) delete leader.bring;
    }
    if (!Object.keys(c.plans).length) delete c.plans;
  }
  for (const id of askedBy(c, hikerId)) dropRequest(c, id);
}

function dropRequest(c: CoopState, hikerId: HikerId): void {
  if (!c.requests) return;
  delete c.requests[hikerId];
  if (!Object.keys(c.requests).length) delete c.requests;
}

/** What a plan costs as things stand: each hiker's own part, on their own plan. */
function priceGroup(state: GameState, leaderId: HikerId): void {
  const plans = state.coop?.plans;
  const plan = plans?.[leaderId];
  // A hiker who's brought along is priced with whoever leads them.
  if (!plans || !plan || plan.with) return;
  const to = plan.path[plan.path.length - 1]!;
  if (!plan.bring?.length) {
    plan.cost = moveCost(state, leaderId, to) ?? plan.cost;
    return;
  }
  for (const { hikerId, cost } of moveAllCost(state, leaderId, to, plan.bring, plan.ride) ?? []) {
    const theirs = plans[hikerId];
    if (theirs) theirs.cost = cost;
  }
}

/**
 * After anything happens: a hiker who did something else instead of moving
 * has no plan any more, nor has one who can't act; the rest are priced again.
 */
export function refreshPlans(state: GameState, before: GameState): void {
  const c = state.coop;
  if (!c) return;
  for (const id of Object.keys(c.plans ?? {})) {
    const h = hikerOf(state, id);
    const justActed = h?.acted && !hikerOf(before, id)?.acted;
    const free = h && justActed && canStillGo(state, id);
    if (!h || h.status !== 'active' || (justActed && !free)) dropPlan(c, id);
  }
  for (const id of Object.keys(c.requests ?? {})) {
    if (hikerOf(state, id)?.status !== 'active' || !c.plans?.[c.requests![id]!.by]) {
      dropRequest(c, id);
    }
  }
  for (const id of Object.keys(c.plans ?? {})) priceGroup(state, id);
}

/** They used their action, but the move they planned doesn't need it (their shoes, a trait). */
function canStillGo(state: GameState, id: HikerId): boolean {
  const plan = state.coop?.plans?.[id];
  const h = hikerOf(state, id);
  return !!plan && !!h && !plan.bring && !plan.with && !!freeMoveFor(state, h, plan.path[0]!);
}

export function cancelReason(
  state: GameState,
  action: Of<'cancelPlan'>,
  p: PlayerIndex,
): string | undefined {
  return (
    ownerReason(state, [action.hikerId], p) ??
    (state.coop?.plans?.[action.hikerId] ? undefined : 'They have no move planned.')
  );
}

export function applyCancelPlan(state: GameState, action: Of<'cancelPlan'>, p: PlayerIndex): void {
  const c = state.coop!;
  const leader = c.plans?.[action.hikerId]?.with;
  dropPlan(c, action.hikerId);
  if (leader) priceGroup(state, leader);
  notDone(c, p);
}

// --- Asking for another player's hiker (section 4.6) ------------------------

export function requestReason(
  state: GameState,
  action: Of<'requestMove'>,
  p: PlayerIndex,
): string | undefined {
  const c = state.coop!;
  const { hikerId, by, path } = action;
  const mine = ownerReason(state, [by], p);
  if (mine) return mine;
  const them = hikerOf(state, hikerId);
  if (!them) return 'That hiker isn’t in the party.';
  if (ownerOf(state, hikerId) === p) return 'Your own hikers don’t need asking.';
  const plan = c.plans?.[by];
  if (!plan || plan.with || plan.path.join() !== path.join()) return 'Plan the move first.';
  if (c.requests?.[hikerId]) return `${them.name} has been asked already.`;
  return joinReason(state, by, plan, hikerId, p);
}

/** Why this hiker can't join the Move All as it's planned, if they can't. */
function joinReason(
  state: GameState,
  by: HikerId,
  plan: MovePlan,
  hikerId: HikerId,
  p: PlayerIndex,
): string | undefined {
  const bring = [...(plan.bring ?? []).filter((id) => id !== hikerId), hikerId];
  // The mover's own windows are theirs to finish: only the move is asked about.
  const s = { ...state, coop: { ...state.coop!, as: p } };
  return validateAction(s, plannedAction(by, { ...plan, bring })) ?? undefined;
}

export function applyRequest(state: GameState, action: Of<'requestMove'>): void {
  const c = state.coop!;
  (c.requests ??= {})[action.hikerId] = { by: action.by, path: [...action.path] };
  notDone(c, ownerOf(state, action.hikerId));
}

export function answerReason(
  state: GameState,
  action: Of<'answerRequest'>,
  p: PlayerIndex,
): string | undefined {
  const c = state.coop!;
  const mine = ownerReason(state, [action.hikerId], p);
  if (mine) return mine;
  const asked = c.requests?.[action.hikerId];
  const plan = asked && c.plans?.[asked.by];
  if (!asked || !plan) return 'Nobody is asking them along.';
  if (!action.yes) return undefined;
  return joinReason(state, asked.by, plan, action.hikerId, ownerOf(state, asked.by));
}

export function applyAnswer(state: GameState, action: Of<'answerRequest'>): void {
  const c = state.coop!;
  const by = c.requests?.[action.hikerId]?.by;
  dropRequest(c, action.hikerId);
  const plan = by && c.plans?.[by];
  if (!action.yes || !by || !plan) return;
  // YES takes the place of whatever they had planned.
  dropPlan(c, action.hikerId);
  plan.bring = [...(plan.bring ?? []), action.hikerId];
  delete plan.follow;
  (c.plans ??= {})[action.hikerId] = { path: [...plan.path], cost: NOTHING, with: by };
  priceGroup(state, by);
}

export function cancelRequestReason(
  state: GameState,
  action: Of<'cancelRequest'>,
  p: PlayerIndex,
): string | undefined {
  const asked = state.coop?.requests?.[action.hikerId];
  if (!asked) return 'Nobody is asking them along.';
  return ownerReason(state, [asked.by], p);
}

export function applyCancelRequest(state: GameState, action: Of<'cancelRequest'>): void {
  dropRequest(state.coop!, action.hikerId);
}
