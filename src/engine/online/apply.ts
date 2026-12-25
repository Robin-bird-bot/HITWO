/**
 * Online co-op's one way in (87-online-co-op.md, sections 4 and 5.2):
 * `applyAs(state, action, by)` is `applyAction` for one player among several.
 * The host checks and orders the actions; every device applies them in that
 * order and has the same hike.
 *
 * Single player and pass and play go straight through to `applyAction`.
 */
import { playerColor } from '../../content/playerColors';
import { InvalidActionError, applyAction, validateAction } from '../applyAction';
import {
  andNames,
  isOnline,
  onlineOwnerReason,
  ownerOf,
  playerAt,
  somethingOpenFor,
  type PlayerIndex,
} from '../coop';
import { isHikeOver } from '../health';
import type { Action, GameState } from '../types';
import {
  applyContinue,
  applyVote,
  continueReason,
  isVoteAction,
  partyOpen,
  partyWindow,
  playersHere,
  sameVote,
  voteReason,
} from './party';
import {
  answerReason,
  applyAnswer,
  applyCancelPlan,
  applyCancelRequest,
  applyPlan,
  applyRequest,
  cancelReason,
  cancelRequestReason,
  notDone,
  planReason,
  refreshPlans,
  requestReason,
} from './plans';
import { applyDone, doneReason, lateReason, settle } from './rounds';
import { handOver, putBack, startOnline, viewFor } from './windows';

/** The host's alone: how a game went, the debug panel, and playing for someone who's gone. */
const HOST_ONLY = new Set<Action['type']>([
  'resolveChallenge',
  'resolveMinigameChallenge',
  'resolveMinigameOpportunity',
  'debug',
  'playOnAlone',
  'playFor',
  'handBack',
  'resumeOnline',
  // From the slots window, with no room open (95, section 3.1; the game store holds to that).
  'cashOut',
]);

/** What waits while a round's challenges open and someone is still picking a crate, or for the morning. */
const NEW_THINGS = new Set<Action['type']>([
  'planMove',
  'requestMove',
  'scavenge',
  'craft',
  'wrapPresent',
  'openPresent',
  'openGeoCache',
  'sleep',
  'sleepAll',
  'keepWatch',
  'sitByFire',
  'tend',
  'useAbility',
  'soak',
]);

/** Why this player can't do this now, for the UI to show, or null when they can. */
export function validateAs(state: GameState, action: Action, by: PlayerIndex): string | null {
  if (!isOnline(state)) return validateAction(state, action);
  return reasonAs(startOnline(state), action, by) ?? null;
}

function reasonAs(state: GameState, action: Action, by: PlayerIndex): string | undefined {
  const c = state.coop!;
  if (!c.players[by] || c.left?.includes(by)) return 'You’re not on this hike.';
  if (by !== 0 && HOST_ONLY.has(action.type)) return `Only ${playerAt(c, 0).name} can do that.`;
  if (c.camp === 'open' && NEW_THINGS.has(action.type)) return 'The night is over.';
  if (c.flow === 'open' && !partyOpen(state) && NEW_THINGS.has(action.type)) {
    const busy = playersHere(state).filter((p) => p !== by && somethingOpenFor(state, p));
    if (busy.length) return `Wait for ${andNames(busy.map((p) => playerAt(c, p).name))}.`;
  }
  switch (action.type) {
    case 'playFor':
      if (action.player === 0 || !c.players[action.player]) return 'Pick another player.';
      return c.out?.includes(action.player) ? 'You’re playing their hikers already.' : undefined;
    case 'handBack':
      return c.out?.includes(action.player) && !c.left?.includes(action.player)
        ? undefined
        : 'They have their hikers.';
    case 'leaveHike':
      if (action.player === 0) return 'The host can’t leave the hike.';
      if (!c.players[action.player] || c.left?.includes(action.player)) return 'They’ve left.';
      return by === action.player || by === 0 ? undefined : 'Only they can leave.';
    case 'resumeOnline':
      if (isHikeOver(state)) return 'This hike is over.';
      // The save's places stay as they are: only who plays them changes.
      if (action.players.length !== c.players.length) return 'This hike is for another party.';
      return action.here.includes(0) && action.here.every((p) => c.players[p])
        ? undefined
        : 'The host has to be here.';
    case 'openLanded':
      return 'It opens by itself.';
    case 'move':
    case 'moveAll':
      return 'Moves are planned online.';
    case 'endTurn':
    case 'passDevice':
      return 'Only in pass and play.';
    case 'cashOut':
      return validateAction(state, action) ?? undefined;
  }
  if (isHikeOver(state)) return validateAction(state, action) ?? undefined;
  switch (action.type) {
    case 'planMove':
      return planReason(state, action, by);
    case 'cancelPlan':
      return cancelReason(state, action, by);
    case 'requestMove':
      return requestReason(state, action, by);
    case 'answerRequest':
      return answerReason(state, action, by);
    case 'cancelRequest':
      return cancelRequestReason(state, action, by);
    case 'done': {
      const late = lateReason(state, action.round);
      if (late || c.done?.includes(by)) return late ?? 'You’re done already.';
      return doneReason(state, by, action.player);
    }
    case 'endPhase': {
      const late = lateReason(state, action.round);
      if (late || c.end?.includes(by)) return late ?? 'You’re done already.';
      return doneReason(state, by, by);
    }
    case 'undone':
      if (action.player !== by) return `That’s for ${playerAt(c, action.player).name} to press.`;
      if (lateReason(state, action.round)) return lateReason(state, action.round);
      return c.done?.includes(by) ? undefined : 'You’re not done yet.';
    case 'partyContinue':
      return continueReason(state, action, by);
    case 'restAndGo':
    case 'closeOpportunity': {
      // As it would be for one player, then everyone's CONTINUE.
      const reason = validateAction(viewFor(state, by), action);
      return reason ?? continueReason(state, { type: 'partyContinue', player: by }, by);
    }
    case 'vote':
      return voteReason(state, action, by);
  }
  if (isVoteAction(action) && c.vote) {
    if (!sameVote(c.vote.action, action)) return 'There’s a vote to answer first.';
    return voteReason(state, { type: 'vote', player: by, yes: true }, by);
  }
  if (action.type === 'openGeoCache') {
    const there = state.hikers.some(
      (h) => h.tileId === action.tileId && h.status === 'active' && ownerOf(state, h.id) === by,
    );
    if (!there) return 'None of your hikers are there.';
  }
  const reason = onlineOwnerReason(state, action, by);
  if (reason) return reason;
  return validateAction(viewFor(state, by), action) ?? undefined;
}

/**
 * The hike after a player's action, and after everything it sets off: the
 * moves once everyone is done, what they open, the next round, the next phase.
 * Throws InvalidActionError when it isn't allowed.
 */
export function applyAs(state: GameState, action: Action, by: PlayerIndex): GameState {
  if (!isOnline(state)) return applyAction(state, action);
  const from = startOnline(state);
  const reason = reasonAs(from, action, by);
  if (reason) throw new InvalidActionError(reason);
  const next = act(from, action, by);
  if (!isOnline(next)) return next;
  if (from.day === next.day && from.phase === next.phase) {
    refreshPlans(next, from);
    if (next.hikers.some((h) => h.acted && !from.hikers.find((x) => x.id === h.id)?.acted)) {
      next.coop!.busy = true;
    }
  }
  return settle(next);
}

/** The action itself, on a copy. */
function act(from: GameState, action: Action, by: PlayerIndex): GameState {
  if (action.type === 'playOnAlone') {
    // The hikers' windows come back in front of the one player.
    const view = viewFor(from, by);
    return applyAction(view, action);
  }
  const online = applyOnline(from, action, by);
  if (online) return online;
  const next = applyAction(viewFor(from, by), action);
  putBack(next, by);
  return next;
}

function applyOnline(from: GameState, action: Action, by: PlayerIndex): GameState | undefined {
  const s = structuredClone(from);
  const c = s.coop!;
  switch (action.type) {
    case 'planMove':
      applyPlan(s, action, by);
      return s;
    case 'cancelPlan':
      applyCancelPlan(s, action, by);
      return s;
    case 'requestMove':
      applyRequest(s, action);
      return s;
    case 'answerRequest':
      applyAnswer(s, action);
      return s;
    case 'cancelRequest':
      applyCancelRequest(s, action);
      return s;
    case 'done':
      applyDone(s, by, false);
      return s;
    case 'endPhase':
      applyDone(s, by, true);
      return s;
    case 'undone':
      notDone(c, by);
      return s;
    case 'partyContinue':
      applyContinue(s, action);
      return s;
    case 'restAndGo':
    case 'closeOpportunity':
      applyContinue(s, { type: 'partyContinue', player: by, window: partyWindow(s)! });
      return s;
    case 'keepGoing':
    case 'endHike':
    case 'abandon':
      if (c.vote) c.vote.yes = [...c.vote.yes, by];
      else c.vote = { action, by, yes: [by] };
      return s;
    case 'vote':
      applyVote(s, action);
      return s;
    case 'takeMonsterGift':
      c.gifts = { ...c.gifts, [by]: action.pick };
      return s;
    case 'playFor':
      playFor(s, action.player);
      return s;
    case 'handBack':
      handBack(s, action.player);
      return s;
    case 'leaveHike':
      if (!c.out?.includes(action.player)) playFor(s, action.player);
      c.left = [...(c.left ?? []), action.player];
      return s;
    case 'resumeOnline':
      resume(s, action);
      return s;
    default:
      return undefined;
  }
}

/** The host plays this player's hikers until they're back (section 5.3). */
function playFor(state: GameState, p: PlayerIndex): void {
  const c = state.coop!;
  c.out = [...(c.out ?? []), p];
  c.lent = { ...c.lent };
  for (const [id, owner] of Object.entries(c.owner)) {
    if (owner !== p) continue;
    c.lent[id] = p;
    c.owner[id] = 0;
  }
  // The host's own Move All doesn't have to ask the host.
  for (const [id, asked] of Object.entries(c.requests ?? {})) {
    if (ownerOf(state, id) === 0 && ownerOf(state, asked.by) === 0) {
      applyAnswer(state, { type: 'answerRequest', hikerId: id, yes: true });
    }
  }
  if (c.gifts) delete c.gifts[p];
}

/**
 * A saved hike goes on with whoever is in the room now (93, sections 2.3 and
 * 2.4): its places' names, colors and passes, their hikers in those colors,
 * and the hikers the host was playing back with a player who's here.
 */
function resume(state: GameState, a: Extract<Action, { type: 'resumeOnline' }>): void {
  const c = state.coop!;
  c.players = structuredClone(a.players);
  c.room = a.room;
  for (const h of state.hikers) {
    // A hiker the host is playing keeps their own player's color.
    const { colorId } = a.players[c.lent?.[h.id] ?? c.owner[h.id] ?? 0]!;
    h.colorId = colorId;
    h.color = playerColor(colorId).shade;
  }
  for (const p of a.here) {
    if (c.out?.includes(p) && !c.left?.includes(p)) handBack(state, p);
  }
}

/** They're back: their hikers, and whatever was open for them, are theirs again. */
function handBack(state: GameState, p: PlayerIndex): void {
  const c = state.coop!;
  c.out = c.out?.filter((q) => q !== p);
  if (!c.out?.length) delete c.out;
  for (const [id, owner] of Object.entries(c.lent ?? {})) {
    if (owner !== p) continue;
    c.owner[id] = p;
    delete c.lent![id];
  }
  if (!Object.keys(c.lent ?? {}).length) delete c.lent;
  notDone(c, p);
  handOver(state);
}
