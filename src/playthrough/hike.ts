/**
 * The game playing itself (91-final-clean-up.md, section 7): one hike from
 * its first morning to the summit (or the end of the party), with a random
 * allowed move each step, and the rules checked after every one.
 */
import { CARDS } from '../content';
import {
  applyAction,
  deserialize,
  isHikeOver,
  serialize,
  summitReached,
  validateAction,
} from '../engine';
import { nextFloat, roll, seedRng } from '../engine/rng';
import type { Action, GameState, RngState } from '../engine/types';
import { describeLog } from '../ui/log/describeLog';
import {
  answers,
  help,
  hikerTries,
  partyTries,
  stationTries,
  toCheckpoint,
  type Try,
} from './moves';
import { planOf, startOf, type HikePlan } from './plan';
import { broken, difference, newEvents, shared } from './rules';

/** The bot gives a phase this many moves before it goes on, and this many days to a section. */
export const LIMITS = { movesAPhase: 30, daysASection: 40, moves: 20_000, loops: 2 };
/** How often it cashes out instead of its next move, whatever's open (95-injuries-and-cash-out.md, section 3). */
const CASH_OUT = 0.0002;

export interface HikeReport {
  plan: HikePlan;
  days: number;
  moves: number;
  /** The minigames met, by card. */
  games: string[];
  /** How many times it did each kind of move. */
  did: Partial<Record<Action['type'], number>>;
  /** How far it got: sections finished, past the summit too. */
  sections: number;
  end: 'summit' | 'lost' | 'outOfTime' | 'cashedOut' | 'stopped';
  /** What went wrong: the hike stops at the first. */
  problem?: string;
  /** The last moves before it. */
  last?: string[];
}

const BAD_WORDS = /undefined|NaN|\[object|\bnull\b|\{[a-z]+\}/i;

/** The moves in a random order, the ones it wants most likely first. */
export function inOrder(tries: readonly Try[], dice: RngState): Action[] {
  return tries
    .map(({ a, w }) => ({ a, key: Math.log(1 - nextFloat(dice)) / Math.max(w, 1e-6) }))
    .sort((x, y) => y.key - x.key)
    .map(({ a }) => a);
}

/** What it could do now, and how much it wants each. */
export function triesFor(state: GameState, dice: RngState, done: number, hurry: number): Try[] {
  const open = answers(state, dice);
  if (open) return open;
  if (state.station) return stationTries(state, dice);
  const party = partyTries(state);
  if (done > LIMITS.movesAPhase) return [...party, ...ends(state, 1000)];
  const far = toCheckpoint(state);
  const hikers = state.hikers.filter((h) => h.status !== 'abandoned');
  const idle = hikers.filter((h) => h.status === 'active' && !h.acted).length;
  return [
    ...party,
    ...hikers.flatMap((h) => hikerTries(state, h, dice, far, hurry)),
    ...ends(state, idle ? 0.3 : 12),
  ];
}

/** END: the turn's in pass and play, the phase's otherwise. */
const ends = (state: GameState, w: number): Try[] =>
  state.coop
    ? [
        { a: { type: 'endTurn' }, w },
        { a: { type: 'endPhase' }, w: w / 20 },
      ]
    : [{ a: { type: 'endPhase' }, w }];

const short = (a: Action): string => JSON.stringify(a).slice(0, 200);

/** What the log says about the last move, when a line of it reads wrong. */
export function wrongWords(before: GameState, after: GameState): string | undefined {
  const n = newEvents(before, after).length;
  if (!n) return undefined;
  const bad = describeLog(after, n + 2).find((l) => BAD_WORDS.test(l.text));
  return bad && `the log says “${bad.text}”`;
}

export function playHike(
  seed: number,
  plan = planOf(seed),
  watch?: (before: GameState, action: Action, after: GameState) => void,
): HikeReport {
  const dice = seedRng((seed ^ 0xb07) >>> 0);
  const report: HikeReport = {
    plan,
    days: 0,
    moves: 0,
    games: [],
    did: {},
    sections: 0,
    end: 'stopped',
  };
  const last: string[] = [];
  let state: GameState;
  const stop = (problem: string): HikeReport => ({ ...report, problem, last });
  try {
    state = startOf(plan);
  } catch (e) {
    return stop(`the hike can’t start: ${String(e)}`);
  }
  /** A copy that came back from a save, playing the same moves, and how many it still has to. */
  let twin: { state: GameState; left: number } | undefined;
  /** What the helping hand still has to give this morning. */
  const gifts: Action[] = [];
  let helpedOn = 0;
  let phase = '';
  let done = 0;
  let sectionDay = state.day;
  let section = state.sectionIndex;
  while (!isHikeOver(state)) {
    report.days = state.day;
    if (report.moves >= LIMITS.moves) return stop('it never ends');
    if (state.sectionIndex !== section) [section, sectionDay] = [state.sectionIndex, state.day];
    const days = state.day - sectionDay;
    if (days > LIMITS.daysASection) return stop(`${days} days on one section`);
    if ((state.endless?.loop ?? 0) > LIMITS.loops) break;
    const now = `${state.day}-${state.phase}-${state.coop?.turn.player ?? 0}`;
    if (now !== phase) [phase, done] = [now, 0];
    if (plan.helped && state.day !== helpedOn && state.phase === 'morning' && !waiting(state)) {
      helpedOn = state.day;
      gifts.push(...help(state, dice));
    }
    // The longer a section takes, the more it wants to get on.
    const hurry = 1 + days / 3;
    let tries: Action[];
    try {
      tries = gifts.length ? [gifts.shift()!] : inOrder(triesFor(state, dice, done, hurry), dice);
    } catch (e) {
      return stop(`thinking of a move: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
    }
    if (roll(dice, CASH_OUT)) tries.unshift({ type: 'cashOut' });
    let action: Action | undefined;
    let next: GameState;
    try {
      action = tries.find((a) => validateAction(state, a) === null);
      if (!action) return stop(`stuck: ${stuckOn(state)}`);
      if (action.type === 'endHike' && plan.endless) action = { type: 'keepGoing' };
      next = applyAction(state, action);
    } catch (e) {
      if (action) last.push(short(action));
      return stop(e instanceof Error ? (e.stack ?? e.message) : String(e));
    }
    last.push(`${now} ${short(action)}`);
    watch?.(state, action, next);
    if (last.length > 12) last.shift();
    report.moves += 1;
    report.did[action.type] = (report.did[action.type] ?? 0) + 1;
    report.sections = next.sectionIndex;
    done += 1;
    const wrong = broken(state, next)[0] ?? wrongWords(state, next);
    if (wrong) return stop(wrong);
    const card = !state.challenge && next.challenge && CARDS[next.challenge.cardId];
    if (card && card.kind !== 'trial' && card.minigame) report.games.push(card.minigame.game);

    const twice = report.moves % 5 === 0 && shared(next);
    if (twice) return stop(`the same thing in two places: ${twice}`);
    if (twin) {
      twin.state = applyAction(twin.state, action);
      twin.left -= 1;
      if (!twin.left) {
        const other = difference(next, twin.state);
        if (other) return stop(`playing on from the save went another way: ${other}`);
        twin = undefined;
      }
    } else if (roll(dice, 0.01)) {
      const back = deserialize(serialize(next));
      if (!back.ok) return stop(`the save doesn’t load: ${back.reason}`);
      const other = difference(next, back.state);
      if (other) return stop(`the save came back different: ${other}`);
      twin = { state: back.state, left: 15 };
    }
    state = next;
  }
  report.days = state.day;
  report.end = state.cashedOut
    ? 'cashedOut'
    : summitReached(state)
      ? 'summit'
      : state.outOfTime
        ? 'outOfTime'
        : 'lost';
  return report;
}

/** A window waits for its answer. */
const waiting = (s: GameState): boolean =>
  !!(
    s.summitChoice ||
    s.traitPick ||
    s.crates ||
    s.geoCache ||
    s.scavenge ||
    s.crafting ||
    s.challenge ||
    s.station
  );

/** What's in front when nothing can be pressed. */
export function stuckOn(state: GameState): string {
  const s = state;
  const open = {
    summitChoice: s.summitChoice,
    traitPick: s.traitPick,
    crates: s.crates,
    geoCache: s.geoCache,
    scavenge: s.scavenge,
    crafting: s.crafting,
    challenge: s.challenge,
    station: s.station && s.station.themeId,
  };
  const at = Object.entries(open).find(([, v]) => v);
  return at
    ? `${at[0]} ${JSON.stringify(at[1]).slice(0, 700)}`
    : `day ${s.day}, ${s.phase}, nothing open`;
}

/** A report in one line. */
export const lineOf = (r: HikeReport): string =>
  `seed ${r.plan.seed} (${r.plan.kind}, ${r.plan.size}: ${r.plan.party.join(', ')}): ` +
  `${r.end}, ${r.days} days, ${r.moves} moves`;
