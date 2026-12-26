/**
 * How the puzzle-bank games of 98-new-games.md (section 1) go: Sun Spark,
 * Tumble Box and Clear the Trail. Each plays boards from a bank its
 * `tools/<game>/gen.mjs` made, every board with its quickest answer.
 *
 * - **On one device** each hiker gets their own board and clock, in line
 *   order, as in Logjam.
 * - **Online** (`together`) there's one board, one clock and one result for
 *   everyone (section 8). Water Filter is always one table, and a hiker whose
 *   own part's done passes even when time runs out (`passers`).
 * - **After a fail** what went wrong shows a moment, the board goes back to
 *   its start, and its answer plays through the game's own rules, a move at a
 *   time. Nothing can be moved meanwhile. Then the next hiker's board comes.
 *
 * A game gives its `BankRules` once, and `tickBank` does the rest. Pure.
 */
import { BALANCE } from '../../config/balance';
import { int, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  allDone,
  current,
  endTurn,
  newTurns,
  playing,
  quickResult,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier } from '../types';

const BK = BALANCE.minigames.bank;

export interface AnswerRun {
  /** The next of its moves, and when it's made. */
  step: number;
  next: number;
  /** Once it's solved: when the next hiker's board comes. */
  until: number | null;
}

/** What every one of these games keeps; its board is its own. */
export interface BankRun {
  tier: Tier;
  turns: Turns;
  /** Online: everyone's at one board. */
  together: boolean;
  /** Which of the bank's boards is up, and those that have been. */
  board: number;
  dealt: readonly number[];
  /** This board's clock: what it started at, and what's left (s). */
  sec: number;
  clock: number;
  /** Solved, or out of time, and when. */
  done: boolean;
  doneAt: number;
  answer: AnswerRun | null;
  passed: Readonly<Record<string, boolean>>;
  time: number;
  over: boolean;
  rng: RngState;
}

export interface BankRules<S extends BankRun> {
  /** How many boards this tier's bank has. */
  boards(s: S): number;
  /** Puts up a board (`s.board`) as it starts. */
  deal(s: S): S;
  /** The board's own time: clouds, fires, what's sliding. */
  play(s: S, dt: number): S;
  solved(s: S): boolean;
  /** Out of time on one board for everyone: who passes all the same (nobody, unless a game says). */
  passers?(s: S): readonly string[];
  /** Something's still moving: the answer waits for it. */
  busy?(s: S): boolean;
  /** How many moves the answer has, and one of them made. */
  steps(s: S): number;
  step(s: S, k: number): S;
}

/** Everything but the game's own board. */
export function newBankRun(options: {
  tier: Tier;
  order: readonly string[];
  seed: number;
  sec: number;
  together?: boolean;
}): BankRun {
  return {
    tier: options.tier,
    turns: newTurns(options.order),
    together: !!options.together,
    board: -1,
    dealt: [],
    sec: options.sec,
    clock: options.sec,
    done: false,
    doneAt: 0,
    answer: null,
    passed: {},
    time: 0,
    over: options.order.length === 0,
    rng: seedRng(options.seed),
  };
}

/** The next board: one that hasn't been up yet, while there are any. */
export function dealBoard<S extends BankRun>(s: S, rules: BankRules<S>): S {
  const all = Array.from({ length: rules.boards(s) }, (_, i) => i);
  const left = all.filter((i) => !s.dealt.includes(i));
  const from = left.length ? left : all;
  const rng: RngState = [...s.rng];
  const board = from[int(rng, 0, from.length - 1)]!;
  return rules.deal({
    ...s,
    rng,
    board,
    dealt: [...s.dealt, board],
    clock: s.sec,
    done: false,
    answer: null,
  });
}

/** Whether the board can be played now: not between hikers, not over, not its answer. */
export const canPlay = (s: BankRun): boolean => !s.over && !s.done && !s.answer && playing(s.turns);

/** The hiker whose board it is (online it's everyone's: the first in line). */
export const boardOf = (s: BankRun): string | undefined => current(s.turns);
/** The hiker after them, if there is one and they get a board of their own. */
export const nextOf = (s: BankRun): string | undefined =>
  s.together ? undefined : s.turns.order[s.turns.at + 1];

export function finishBoard<S extends BankRun>(
  s: S,
  passed: boolean,
  passers: readonly string[] = [],
): S {
  const who = s.together ? s.turns.order : [boardOf(s)!];
  return {
    ...s,
    done: true,
    doneAt: s.time,
    passed: {
      ...s.passed,
      ...Object.fromEntries(who.map((id) => [id, passed || passers.includes(id)])),
    },
  };
}

/** Whether the board that's up (or has just been) was solved. */
export const solvedIt = (s: BankRun): boolean =>
  s.together
    ? s.turns.order.every((id) => s.passed[id] === true)
    : s.passed[boardOf(s) ?? ''] === true;

function nextBoard<S extends BankRun>(s: S, rules: BankRules<S>): S {
  if (s.together) {
    const { order } = s.turns;
    const done = Object.fromEntries(order.map((id) => [id, s.passed[id] === true]));
    return { ...s, turns: { ...s.turns, at: order.length, done }, over: true };
  }
  const turns = endTurn(s.turns, solvedIt(s));
  return allDone(turns) ? { ...s, turns, over: true } : dealBoard({ ...s, turns }, rules);
}

/** How long one of the answer's moves takes: the usual, or less so they all fit. */
export const answerMoveSec = (steps: number): number =>
  Math.min(BK.answer.moveSec, BK.answer.maxSec / Math.max(1, steps));

function playAnswer<S extends BankRun>(s0: S, dt: number, rules: BankRules<S>): S {
  let s = rules.play(s0, dt);
  const a = s.answer!;
  if (a.until !== null) return s.time >= a.until ? nextBoard(s, rules) : s;
  if (s.time < a.next || rules.busy?.(s)) return s;
  const steps = rules.steps(s);
  if (a.step < steps && !rules.solved(s)) {
    s = rules.step(s, a.step);
    return {
      ...s,
      answer: { ...a, step: a.step + 1, next: s.time + answerMoveSec(steps) },
    };
  }
  // Its last move is made: once that has done it, it stays a while.
  if (rules.solved(s) || s.time > a.next + BK.answer.maxSec)
    return { ...s, answer: { ...a, until: s.time + BK.answer.holdSec } };
  return s;
}

export function tickBank<S extends BankRun>(s0: S, dt: number, rules: BankRules<S>): S {
  if (s0.over) return s0;
  const s: S = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.answer) return playAnswer(s, dt, rules);
  if (s.done) {
    const since = s.time - s.doneAt;
    // Solved: it goes on burning (or sliding) while everyone looks.
    if (solvedIt(s)) return since >= BK.passSec ? nextBoard(s, rules) : rules.play(s, dt);
    if (since < BK.answer.showFailSec) return s;
    return rules.deal({
      ...s,
      answer: { step: 0, next: s.time + BK.answer.resetSec, until: null },
    });
  }
  const on = rules.play({ ...s, clock: Math.max(0, s.clock - dt) }, dt);
  if (rules.solved(on)) return finishBoard(on, true);
  return on.clock <= 0 ? finishBoard(on, false, rules.passers?.(on)) : on;
}

export const bankResult = (s: BankRun): MinigameResult =>
  quickResult(s.turns.order, (id) => s.passed[id] === true);
