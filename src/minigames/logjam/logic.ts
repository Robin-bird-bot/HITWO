/**
 * Logjam (docs/design/48-hikers-games-and-gallery.md, section 9.9): a
 * challenge, Rush Hour on a river.
 *
 * - **A 6 × 6 stretch of river** packed with logs. Each log slides only
 *   along its length. Free the canoe out of the gap on the right.
 * - **Drag a log** (or pick one with Tab and slide it with the arrows).
 * - **Each hiker gets their own jam** from the puzzle bank (puzzles.ts,
 *   made by tools/logjam/gen.mjs), harder by tier (53, section 11: [6–9]
 *   moves at Tier I up to [22–40] at Tier V, balance.ts's `moves`), and a
 *   clock ([55–95 s]). Freed in time: pass.
 * - **The answer after a fail** (83-movement-crossroads-and-logjam.md,
 *   section 3): out of time, the logs slide back to where they started and
 *   the bank's answer plays, a move at a time, until the canoe is out. Nothing
 *   can be moved meanwhile. Then the next hiker's jam comes.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { int, seedRng } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import {
  allDone,
  endTurn,
  newTurns,
  playing,
  quickResult,
  tickTurns,
  type Turns,
} from '../quick/turns';
import type { MinigameResult, Tier } from '../types';
import { PUZZLES, type LogjamPuzzle } from './puzzles';

const LJ = BALANCE.minigames.logjam;
export const SIZE = 6;
export const EXIT_ROW = 2;
/** Freed, the canoe floats this many cells on, out through the gap. */
export const OUT = 2.5;

export interface Log {
  ch: string;
  h: boolean;
  len: number;
  r: number;
  c: number;
}

export interface LogjamState {
  tier: Tier;
  turns: Turns;
  puzzle: LogjamPuzzle;
  logs: Log[];
  selected: number;
  moves: number;
  clock: number;
  done: boolean;
  doneAt: number;
  /** After a fail: the jam's answer playing since `since`; the next hiker comes at `until`. */
  answer: { since: number; until: number } | null;
  passed: Record<string, boolean>;
  time: number;
  over: boolean;
  rng: RngState;
}

/** A board string as logs; the canoe ("A") first. */
export function parse(board: string): Log[] {
  const cells = new Map<string, [number, number][]>();
  [...board].forEach((ch, i) => {
    if (ch === 'o') return;
    cells.set(ch, [...(cells.get(ch) ?? []), [Math.floor(i / SIZE), i % SIZE]]);
  });
  return [...cells.entries()]
    .sort(([a], [b]) => (a === 'A' ? -1 : b === 'A' ? 1 : a.localeCompare(b)))
    .map(([ch, cs]) => {
      const [r, c] = cs[0]!;
      return { ch, h: cs.length > 1 && cs[1]![0] === r, len: cs.length, r, c };
    });
}

function pickPuzzle(rng: RngState, tier: Tier): LogjamPuzzle {
  const list = PUZZLES[tier];
  return list[int(rng, 0, list.length - 1)]!;
}

export function newLogjam(
  options: { tier: Tier },
  order: readonly string[],
  seed: number,
): LogjamState {
  const rng = seedRng(seed);
  const puzzle = pickPuzzle(rng, options.tier);
  return {
    tier: options.tier,
    turns: newTurns(order),
    puzzle,
    logs: parse(puzzle.board),
    selected: 0,
    moves: 0,
    clock: LJ.tiers[options.tier].sec,
    done: false,
    doneAt: 0,
    answer: null,
    passed: {},
    time: 0,
    over: order.length === 0,
    rng,
  };
}

function occupied(logs: readonly Log[], skip: number): Set<number> {
  const out = new Set<number>();
  logs.forEach((l, i) => {
    if (i === skip) return;
    for (let k = 0; k < l.len; k++) out.add(l.h ? l.r * SIZE + l.c + k : (l.r + k) * SIZE + l.c);
  });
  return out;
}

/** How far a log can slide each way: [most back (≤ 0), most forward (≥ 0)]. */
export function room(logs: readonly Log[], i: number): [number, number] {
  const l = logs[i]!;
  const occ = occupied(logs, i);
  const free = (p: number) => {
    if (p < 0 || p >= SIZE) return false;
    return !occ.has(l.h ? l.r * SIZE + p : p * SIZE + l.c);
  };
  const at = l.h ? l.c : l.r;
  let back = 0;
  while (free(at + back - 1)) back--;
  let fwd = 0;
  while (free(at + l.len + fwd)) fwd++;
  return [back, fwd];
}

/** Slide a log by `delta` cells (clamped to its room). */
export function slide(s: LogjamState, i: number, delta: number): LogjamState {
  if (s.over || !playing(s.turns) || s.done || !s.logs[i] || !delta) return s;
  const [back, fwd] = room(s.logs, i);
  const d = Math.max(back, Math.min(fwd, delta));
  if (!d) return s;
  const logs = s.logs.map((l, k) =>
    k === i ? (l.h ? { ...l, c: l.c + d } : { ...l, r: l.r + d }) : l,
  );
  const out = { ...s, logs, selected: i, moves: s.moves + 1 };
  return logs[0]!.c === SIZE - 2 ? finish(out, true) : out;
}

export function select(s: LogjamState, i: number): LogjamState {
  return s.over || s.done
    ? s
    : { ...s, selected: ((i % s.logs.length) + s.logs.length) % s.logs.length };
}

function finish(s: LogjamState, passed: boolean): LogjamState {
  const id = s.turns.order[s.turns.at]!;
  return { ...s, done: true, doneAt: s.time, passed: { ...s.passed, [id]: passed } };
}

/** How long one of the answer's moves takes: the usual, or less so they all fit `maxSec`. */
export const answerMoveSec = (s: LogjamState): number =>
  Math.min(LJ.answer.moveSec, LJ.answer.maxSec / s.puzzle.solution.length);

/** How long the answer takes: back to the start, its moves, then the hold. */
export const answerSec = (s: LogjamState): number =>
  LJ.answer.resetSec + s.puzzle.solution.length * answerMoveSec(s) + LJ.answer.holdSec;

/** The move being played `sec` into the answer (1 is the first; 0 while the logs slide back). */
export const answerMove = (s: LogjamState, sec: number): number =>
  Math.max(
    0,
    Math.min(
      s.puzzle.solution.length,
      Math.floor((sec - LJ.answer.resetSec) / answerMoveSec(s)) + 1,
    ),
  );

/**
 * Where every log is `sec` into the answer (parts of a cell while it glides):
 * from where the hiker left them back to the jam's start, then move by move,
 * the last taking the canoe out through the gap. `glide` off (reduced
 * motion): each move jumps into place, in turn.
 */
export function answerLogs(s: LogjamState, sec: number, glide = true): Log[] {
  const ease = (f: number) =>
    !glide ? 1 : Math.max(0, Math.min(1, f)) ** 2 * (3 - 2 * Math.max(0, Math.min(1, f)));
  const start = parse(s.puzzle.board);
  if (sec < LJ.answer.resetSec) {
    const k = ease(sec / LJ.answer.resetSec);
    return start.map((to, i) => {
      const from = s.logs[i] ?? to;
      return { ...to, r: from.r + (to.r - from.r) * k, c: from.c + (to.c - from.c) * k };
    });
  }
  const moveSec = answerMoveSec(s);
  const { solution } = s.puzzle;
  const logs = start;
  for (let n = 0; n < solution.length; n++) {
    const f = (sec - LJ.answer.resetSec) / moveSec - n;
    if (f < 0) break;
    const [ch, cells] = solution[n]!;
    const i = logs.findIndex((l) => l.ch === ch);
    const l = logs[i]!;
    const d = (cells + (n === solution.length - 1 ? OUT : 0)) * ease(f);
    logs[i] = l.h ? { ...l, c: l.c + d } : { ...l, r: l.r + d };
  }
  return logs;
}

function nextTurn(s: LogjamState): LogjamState {
  const id = s.turns.order[s.turns.at]!;
  const turns = endTurn(s.turns, s.passed[id] ?? false);
  if (allDone(turns)) return { ...s, turns, over: true };
  const rng: RngState = [...s.rng];
  const puzzle = pickPuzzle(rng, s.tier);
  return {
    ...s,
    rng,
    turns,
    puzzle,
    logs: parse(puzzle.board),
    selected: 0,
    moves: 0,
    clock: LJ.tiers[s.tier].sec,
    done: false,
    answer: null,
  };
}

export function tick(s0: LogjamState, dt: number): LogjamState {
  if (s0.over) return s0;
  const s = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  if (!playing(s.turns)) return s;
  if (s.answer) return s.time >= s.answer.until ? nextTurn(s) : s;
  if (s.done) {
    const since = s.time - s.doneAt;
    if (s.passed[s.turns.order[s.turns.at]!]) return since >= 1.6 ? nextTurn(s) : s;
    // Out of time: STILL JAMMED for a moment, then the answer.
    if (since < LJ.answer.showFailSec) return s;
    return { ...s, answer: { since: s.time, until: s.time + answerSec(s) } };
  }
  const clock = s.clock - dt;
  return clock <= 0 ? finish({ ...s, clock: 0 }, false) : { ...s, clock };
}

export const result = (s: LogjamState): MinigameResult =>
  quickResult(s.turns.order, (id) => s.passed[id] === true);
