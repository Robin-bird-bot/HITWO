/**
 * The party's windows and votes (87-online-co-op.md, section 4.7): a window
 * for everyone closes when every player has pressed CONTINUE, ending the hike
 * takes everyone's yes, and the Woods Monster's gift is the one most tapped.
 *
 * The functions that change a state change the one they're given.
 */
import { CARDS } from '../../content/challenges';
import { ownerOf, playerAt, somethingOpenFor, type PartyVote, type PlayerIndex } from '../coop';
import type { Action, GameState } from '../types';

/** Everyone playing for themselves: not a player the host is playing for. */
export function playersHere(state: GameState): PlayerIndex[] {
  const c = state.coop;
  if (!c) return [0];
  return c.players.map((_, i) => i as PlayerIndex).filter((p) => !c.out?.includes(p));
}

/**
 * The party's own window: which one, so a CONTINUE pressed as it closed
 * doesn't count for the next. The ones only the screen knows (a night event,
 * the storm's notice) are named by `partyContinue` itself.
 */
export function partyWindow(state: GameState): string | undefined {
  if (state.station) return `station:${state.sectionIndex}`;
  if (state.coop?.camp === 'open') return `recap:${state.day}`;
  const open = state.challenge;
  const card = open && CARDS[open.cardId];
  if (open && card?.kind === 'opportunity' && !card.minigame && !open.gifts) {
    return `opportunity:${open.tileId}:${open.cardId}`;
  }
  return undefined;
}

/** The rules' own windows; the rest are ones only the screen knows. */
const RULES_OWN = /^(station|opportunity|recap):/;

/** What closes each of the party's windows, once everyone has pressed CONTINUE. */
export function closeAction(window: string): Action | undefined {
  switch (window.split(':')[0]) {
    case 'station':
      return { type: 'restAndGo' };
    case 'opportunity':
      return { type: 'closeOpportunity' };
    case 'recap':
      return { type: 'campRecap' };
    case 'storm':
      return { type: 'stormNotice' };
    case 'smog':
      return { type: 'smogNotice' };
    default:
      return undefined;
  }
}

/** Something everyone's in is open: planning waits for it. */
export function partyOpen(state: GameState): boolean {
  const c = state.coop;
  return !!(
    state.challenge ||
    state.station ||
    state.summitChoice ||
    c?.vote ||
    c?.camp === 'open' ||
    (c?.readyFor && c.readyFor !== c.closed)
  );
}

export function continueReason(
  state: GameState,
  action: Extract<Action, { type: 'partyContinue' }>,
  p: PlayerIndex,
): string | undefined {
  const c = state.coop!;
  if (action.player !== p) return `That’s for ${playerAt(c, action.player).name} to press.`;
  const window = action.window ?? partyWindow(state);
  const open = partyWindow(state);
  if (!window || window === c.closed) return 'Nothing is waiting for you.';
  // The rules' own windows have to be the one that's open.
  if (window !== open && RULES_OWN.test(window)) return 'That’s closed already.';
  if (c.readyFor === window && c.ready?.includes(p)) return 'You’ve pressed that.';
  if (somethingOpenFor(state, p)) return 'Finish what you have open first.';
  return undefined;
}

export function applyContinue(
  state: GameState,
  action: Extract<Action, { type: 'partyContinue' }>,
): void {
  const c = state.coop!;
  const window = action.window ?? partyWindow(state)!;
  if (c.readyFor !== window) {
    c.readyFor = window;
    c.ready = [];
  }
  c.ready = [...(c.ready ?? []), action.player];
}

/** Everyone has pressed CONTINUE on this window, and nobody opened something of their own since. */
export function everyoneReady(state: GameState): string | undefined {
  const c = state.coop!;
  const window = c.readyFor;
  if (!window || window === c.closed) return undefined;
  const all = playersHere(state).every((p) => c.ready?.includes(p) && !somethingOpenFor(state, p));
  return all ? window : undefined;
}

/**
 * Somebody pressed CONTINUE on a window that then closed another way (an
 * opportunity's last button): nobody waits for the rest any more.
 */
export function forgetGone(state: GameState): GameState | undefined {
  const c = state.coop!;
  const window = c.readyFor;
  if (!window || window === c.closed || !RULES_OWN.test(window)) return undefined;
  if (window === partyWindow(state)) return undefined;
  const { ready: _ready, readyFor: _window, ...coop } = c;
  void [_ready, _window];
  return { ...state, coop: { ...coop, closed: window } };
}

/** The same card opened again (another hiker landed there): it takes a new CONTINUE from everyone. */
export function openedAgain(state: GameState): GameState | undefined {
  const c = state.coop!;
  if (!c.closed || c.closed !== partyWindow(state)) return undefined;
  const { closed: _closed, ...coop } = c;
  void _closed;
  return { ...state, coop };
}

/** The window is closed: nobody is ready for the next one yet. */
export function closed(state: GameState, window: string): void {
  const c = state.coop!;
  c.closed = window;
  // Then the night ends (rounds.ts).
  if (window.startsWith('recap:')) c.camp = 'seen';
  delete c.ready;
  delete c.readyFor;
}

// --- Votes ------------------------------------------------------------------

export type VoteAction = PartyVote['action'];

export const isVoteAction = (a: Action): a is VoteAction =>
  a.type === 'keepGoing' || a.type === 'endHike' || a.type === 'abandon';

export function sameVote(a: VoteAction, b: VoteAction): boolean {
  if (a.type !== b.type) return false;
  return a.type !== 'abandon' || (b.type === 'abandon' && a.hikerId === b.hikerId);
}

export function voteReason(
  state: GameState,
  action: Extract<Action, { type: 'vote' }>,
  p: PlayerIndex,
): string | undefined {
  const c = state.coop!;
  if (action.player !== p) return `That’s for ${playerAt(c, action.player).name} to press.`;
  if (!c.vote) return 'There’s nothing to agree to.';
  if (action.yes && c.vote.yes.includes(p)) return 'You’ve agreed already.';
  return undefined;
}

/** AGREE counts; NOT YET closes it for everyone. */
export function applyVote(state: GameState, action: Extract<Action, { type: 'vote' }>): void {
  const c = state.coop!;
  if (!c.vote) return;
  if (action.yes) c.vote.yes = [...c.vote.yes, action.player];
  else delete c.vote;
}

/** The vote everyone has agreed to, if there is one. */
export function agreed(state: GameState): PartyVote | undefined {
  const vote = state.coop?.vote;
  return vote && playersHere(state).every((p) => vote.yes.includes(p)) ? vote : undefined;
}

// --- The Woods Monster's gift -----------------------------------------------

/**
 * The tome the party takes once everyone has tapped one: the one most tapped;
 * tied, the one tapped by the player whose hiker met him (or the first of the
 * tied, if theirs isn't one of them).
 */
export function giftTaken(state: GameState): number | undefined {
  const taps = state.coop?.gifts;
  const open = state.challenge;
  if (!taps || !open?.gifts) return undefined;
  const here = playersHere(state);
  if (!here.every((p) => taps[p] !== undefined)) return undefined;
  const count = open.gifts.map((_, i) => here.filter((p) => taps[p] === i).length);
  const most = Math.max(...count);
  const met = open.metBy ? taps[ownerOf(state, open.metBy)] : undefined;
  return met !== undefined && count[met] === most ? met : count.indexOf(most);
}
