/**
 * A phase online (87-online-co-op.md, sections 4.3 to 4.5):
 *
 * 1. Everyone plans their moves and does what's done at once, and presses DONE.
 * 2. The last DONE moves every hiker, one after another in party order.
 * 3. What they landed on opens, one at a time.
 * 4. Hikers who still have their action get another round, a few at most.
 * 5. Then the phase ends. It never ends with a window open. A night first shows
 *    its recap, until everyone has pressed CONTINUE.
 *
 * `settle` takes the hike as far as it goes by itself after each action.
 */
import { BALANCE } from '../../config/balance';
import { applyAction, validateAction } from '../applyAction';
import {
  ableHikers,
  anyoneBusy,
  ownerOf,
  playerAt,
  somethingOpenFor,
  type PlayerIndex,
} from '../coop';
import { isHikeOver } from '../health';
import { pushEvent } from '../log';
import type { Action, GameState, Hiker, HikerId } from '../types';
import {
  agreed,
  closeAction,
  closed,
  everyoneReady,
  forgetGone,
  giftTaken,
  openedAgain,
  partyOpen,
  playersHere,
} from './party';
import { answerFirst, plannedAction } from './plans';
import { putBack } from './windows';

const phaseKey = (s: GameState) => `${s.day}-${s.phase}`;

/** The game's own step: nobody's windows are in front of it. `as`: whose hiker does it. */
function step(state: GameState, action: Action, as?: PlayerIndex): GameState {
  const from = as === undefined ? state : { ...state, coop: { ...state.coop!, as } };
  const next = applyAction(from, action);
  putBack(next, as);
  // A hiker who got their action back can use it, whatever their player pressed (section 4.5).
  if (phaseKey(next) === phaseKey(state)) {
    for (const h of next.hikers) {
      const was = state.hikers.find((x) => x.id === h.id);
      if (was?.acted && !h.acted) wantsMore(next, h.id);
    }
  }
  return next;
}

/** This hiker's player isn't finished for the phase after all. */
function wantsMore(state: GameState, hikerId: HikerId): void {
  const c = state.coop!;
  c.busy = true;
  c.end = c.end?.filter((p) => p !== ownerOf(state, hikerId));
}

/** This round of planning: another with each extra round, phase and day. */
export const roundKey = (state: GameState): string =>
  `${state.day}-${state.phase}-${state.coop?.round ?? 0}`;

/** Why a DONE or an END is too late: the round it was pressed in is over. */
export const lateReason = (state: GameState, round: string | undefined): string | undefined =>
  round === undefined || round === roundKey(state) ? undefined : 'That round is over.';

const hasAction = (h: Hiker) => !h.acted;

/**
 * Who the round waits for: everyone with a hiker on the trail, and in an extra
 * round only those with a hiker who still has an action, or a move planned.
 */
export function playersPlanning(state: GameState): PlayerIndex[] {
  const c = state.coop!;
  const here = playersHere(state);
  const able = here.filter((p) => ableHikers(state, p).length > 0);
  // Nobody is on the trail (the night at an Endless loop's end): everyone ends the phase.
  if (!able.length) return here;
  if (!c.round) return able;
  return able.filter((p) => ableHikers(state, p).some((h) => hasAction(h) || !!c.plans?.[h.id]));
}

/** Who the round is still waiting for. */
export function waitingFor(state: GameState): PlayerIndex[] {
  const c = state.coop!;
  return playersPlanning(state).filter((p) => !c.done?.includes(p));
}

/** Why this player can't be done yet (DONE, or END). */
export function doneReason(state: GameState, p: PlayerIndex, who: PlayerIndex): string | undefined {
  const c = state.coop!;
  if (who !== p) return `That’s for ${playerAt(c, who).name} to press.`;
  if (partyOpen(state) || c.flow === 'open') return 'Something is still open.';
  if (somethingOpenFor(state, p)) return 'Finish what you have open first.';
  return answerFirst(state, p);
}

export function applyDone(state: GameState, p: PlayerIndex, end: boolean): void {
  const c = state.coop!;
  c.done = [...(c.done ?? []).filter((q) => q !== p), p];
  if (end) c.end = [...(c.end ?? []).filter((q) => q !== p), p];
}

/** A new phase: nothing is planned and nobody is done. What the night brought opens first. */
function startPhase(state: GameState): GameState {
  const c = { ...state.coop! };
  delete c.plans;
  delete c.requests;
  delete c.done;
  delete c.end;
  delete c.round;
  delete c.busy;
  delete c.ran;
  delete c.camp;
  return {
    ...state,
    coop: { ...c, flow: 'open', turn: { player: 0, first: 0, at: phaseKey(state) } },
  };
}

function nextRound(state: GameState): GameState {
  const c = { ...state.coop! };
  delete c.plans;
  delete c.requests;
  delete c.busy;
  delete c.ran;
  // Whoever pressed END is still done.
  c.done = [...(c.end ?? [])];
  return { ...state, coop: { ...c, flow: 'plan', round: (c.round ?? 0) + 1 } };
}

/** Whether the phase is over once a round's moves and what they opened are done. */
function phaseOver(state: GameState): boolean {
  const c = state.coop!;
  const left = playersHere(state).filter((p) => ableHikers(state, p).some(hasAction));
  if (!left.length || left.every((p) => c.end?.includes(p))) return true;
  const round = c.round ?? 0;
  // An extra round where nobody did anything is the last too.
  return round >= BALANCE.online.extraRounds || (round > 0 && !c.busy);
}

/** Every planned move, in party order, each checked again as its turn comes. */
function runMoves(state: GameState): GameState {
  let s: GameState = { ...state, coop: { ...state.coop! } };
  for (const { id } of state.hikers) {
    const plan = s.coop!.plans?.[id];
    // A hiker who's brought along goes with whoever leads them.
    if (!plan || plan.with) continue;
    const as = ownerOf(s, id);
    const off = (who: HikerId, why: string) => {
      s = structuredClone(s);
      const acted = s.hikers.find((h) => h.id === who)?.acted;
      pushEvent(s, {
        kind: 'calledOff',
        hikerId: who,
        why,
        ...(acted ? { acted: true as const } : {}),
      });
      if (!acted) wantsMore(s, who);
    };
    const why = (bring: HikerId[]) =>
      validateAction(
        { ...s, coop: { ...s.coop!, as } },
        plannedAction(id, { ...plan, bring, path: [whereTo(s, id)] }),
      );
    // Stalker follows; and if they've come to them, there's nowhere to go.
    const here = s.hikers.find((h) => h.id === id)!;
    if (plan.follow && whereTo(s, id) === here.tileId) {
      off(id, `${s.hikers.find((h) => h.id === plan.follow)?.name ?? 'They'} came to them.`);
      continue;
    }
    // Whoever can't come any more stays, and the rest go.
    let bring: HikerId[] = [];
    const staying: [HikerId, string][] = [];
    for (const b of plan.bring ?? []) {
      const reason = why([...bring, b]);
      if (reason) staying.push([b, reason]);
      else bring = [...bring, b];
    }
    const reason = why(bring);
    if (reason) off(id, reason);
    for (const [who, theirs] of staying) off(who, theirs);
    if (reason) {
      for (const who of bring) off(who, reason);
      continue;
    }
    s = step(s, plannedAction(id, { ...plan, bring, path: [whereTo(s, id)] }), as);
    s.coop!.busy = true;
    if (isHikeOver(s)) break;
  }
  const coop = { ...s.coop! };
  delete coop.plans;
  delete coop.requests;
  return { ...s, coop: { ...coop, flow: 'open', ran: true } };
}

/** Where a planned move goes now: Stalker's, to wherever the hiker they follow is. */
function whereTo(state: GameState, id: HikerId): string {
  const plan = state.coop!.plans![id]!;
  const them = plan.follow && state.hikers.find((h) => h.id === plan.follow);
  return them && them.status !== 'abandoned' ? them.tileId : plan.path[plan.path.length - 1]!;
}

/** Everything that happens by itself after an action: closing, moving, opening, ending the phase. */
export function settle(state: GameState): GameState {
  let s = state;
  // Each pass does one thing; a phase is far under this many.
  for (let guard = 0; guard < 200; guard++) {
    const next = settleOnce(s);
    if (!next) return s;
    s = next;
  }
  return s;
}

function settleOnce(state: GameState): GameState | undefined {
  if (isHikeOver(state)) return undefined;
  const vote = agreed(state);
  if (vote) {
    const { vote: _done, ...coop } = state.coop!;
    void _done;
    const s = { ...state, coop };
    // It may not hold any more (they passed out, or left another way).
    return validateAction({ ...s, coop: { ...coop, as: vote.by } }, vote.action)
      ? s
      : step(s, vote.action, vote.by);
  }
  const gift = giftTaken(state);
  if (gift !== undefined) {
    const { gifts: _taps, ...coop } = state.coop!;
    void _taps;
    return step({ ...state, coop }, { type: 'takeMonsterGift', pick: gift });
  }
  const changed = forgetGone(state) ?? openedAgain(state);
  if (changed) return changed;
  const window = everyoneReady(state);
  if (window) {
    const action = closeAction(window);
    const s = action ? step(state, action) : structuredClone(state);
    closed(s, window);
    return s;
  }
  if (state.coop!.turn.at !== phaseKey(state)) return startPhase(state);
  if (partyOpen(state) || anyoneBusy(state)) return undefined;
  const c = state.coop!;
  if (c.flow === 'open') {
    if (state.challengeQueue?.length) return step(state, { type: 'openLanded' });
    if (!c.ran) return { ...state, coop: { ...c, flow: 'plan' } };
    if (!phaseOver(state)) return nextRound(state);
    // The camp's recap first, with its level-ups to roll and points to spend.
    if (state.phase === 'night' && !c.camp) return { ...state, coop: { ...c, camp: 'open' } };
    return step(state, { type: 'endPhase' });
  }
  if (Object.keys(c.requests ?? {}).length || waitingFor(state).length) return undefined;
  return runMoves(state);
}
