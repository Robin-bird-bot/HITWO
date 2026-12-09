/**
 * Snagged Pack (docs/design/30-quick-minigames.md, section 4): each hiker's
 * pack is snagged. Colored ropes run from socket to socket; drag each rope
 * to its matching socket without crossing another. Like the puzzle game Flow.
 *
 * - One hiker at a time, in line order, each with a new board (`boards.ts`)
 *   and their own clock. A hiker passes when every pair is joined in time.
 * - Dragging from a socket starts its rope there (clearing what was there);
 *   the rope follows cell by cell (up, down, left, right). It won't go into a
 *   cell another rope or another color's socket is in: it stops at the edge.
 * - Dragging back along the rope shortens it; grabbing a rope's cell picks it
 *   up from there. Reaching the matching socket joins it. Tapping a rope
 *   clears it. The cells don't all have to be filled.
 * - Prepare: FOOD adds seconds, SORTED starts a pair joined for every hiker
 *   (along its answer, so it meets its rules), a LUCKY CHARM gives each
 *   hiker one hint (a rope's path, for a moment), and a SACK takes a pair
 *   away (with its spots and tags).
 * - Harder rules (Dec 8, 57-minigame-changes.md, section 9): rings (some
 *   rope through each), diamonds (that color's rope through each), MAX and
 *   MIN tags on a pair (a MAX rope stops growing at its number; a MIN rope
 *   joined shorter doesn't count) and, from Tier III (Dec 9,
 *   58-hikers-unlocks-and-crafters.md, section 21; rings only at I and II),
 *   every cell filled. A hiker's pack is done when every pair is joined and
 *   every rule is met; until then, once every pair is joined, `problem` says
 *   what's wrong.
 * - The answer after a fail (58, section 21): a hiker out of time sees how
 *   it goes. Their ropes fade and the board's own answer draws in, rope by
 *   rope ([0.25] s each), and stays [2] s; then the next hiker's board.
 *   Not after a pass. The bot's fails show it too.
 *
 * Pure and seeded. Cells are numbered row by row (`boards.ts`).
 */
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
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
import { makeBoard, nextTo, xy, type Board, type BoardRules, type Pair, type Spot } from './boards';

const SP = BALANCE.minigames.snaggedPack;

export interface SnaggedOptions {
  tier: Tier;
  /** The Clock setting, seconds per hiker ("auto": the tier's). */
  clockSec?: number | 'auto';
  /** Prepare: seconds added, pairs started joined, hints, pairs taken away. */
  extraSec?: number;
  sorted?: number;
  hints?: number;
  fewer?: number;
}

export interface SnaggedState {
  tier: Tier;
  size: number;
  pairCount: number;
  clockSec: number;
  sorted: number;
  hints: number;
  /** The tier's spots and tags for each board (and the pairs a SACK took away), and whether every cell needs a rope. */
  rules: BoardRules;
  fill: boolean;
  turns: Turns;
  /** This hiker's board, and their ropes by color (from the socket they started at). */
  board: Board;
  ropes: Readonly<Record<number, readonly number[]>>;
  /** The rope being dragged now. */
  drag: number | null;
  timeLeft: number;
  hintsLeft: number;
  /** A rope's path showing (a hint), until then. */
  hint: { color: number; until: number } | null;
  /**
   * After a fail (58, section 21): the board's answer drawing in since
   * `since`, until `until`; then the next hiker's board. Nothing can be
   * played meanwhile.
   */
  answer: { since: number; until: number } | null;
  lastJoin?: { at: number; color: number };
  /** Each hiker's pairs joined, once done. */
  record: Readonly<Record<string, number>>;
  time: number;
  over: boolean;
  rng: RngState;
}

export const pairOf = (s: SnaggedState, color: number): Pair | undefined =>
  s.board.pairs.find((p) => p.color === color);

/** The socket in a cell (its pair), if any. */
export const socketAt = (s: SnaggedState, cell: number): Pair | undefined =>
  s.board.pairs.find((p) => p.a === cell || p.b === cell);

/** The rope going through a cell (its color), if any. */
export function ropeAt(s: SnaggedState, cell: number): number | null {
  for (const [c, cells] of Object.entries(s.ropes)) if (cells.includes(cell)) return Number(c);
  return null;
}

/** Whether a color's rope runs from one of its sockets to the other. */
export function joined(s: SnaggedState, color: number): boolean {
  const p = pairOf(s, color);
  const r = s.ropes[color];
  if (!p || !r || r.length < 2) return false;
  const ends = [r[0], r[r.length - 1]];
  return ends.includes(p.a) && ends.includes(p.b);
}

/** The cells a color's rope covers, its sockets included. */
export const ropeLength = (s: SnaggedState, color: number): number => s.ropes[color]?.length ?? 0;

/** A joined rope shorter than its MIN (or longer than its MAX): its tag turns red. */
export function tagWrong(s: SnaggedState, color: number): boolean {
  const p = pairOf(s, color);
  if (!p || !joined(s, color)) return false;
  const n = ropeLength(s, color);
  return (p.min !== undefined && n < p.min) || (p.max !== undefined && n > p.max);
}

/** A rope at its MAX: it can't grow. */
export function atMax(s: SnaggedState, color: number): boolean {
  const max = pairOf(s, color)?.max;
  return max !== undefined && ropeLength(s, color) >= max;
}

/** A pair that counts: joined, its length within its tags. */
export const counts = (s: SnaggedState, color: number): boolean =>
  joined(s, color) && !tagWrong(s, color);

/** The pairs that count (PAIRS on screen). */
export const joinedCount = (s: SnaggedState): number =>
  s.board.pairs.filter((p) => counts(s, p.color)).length;

/** Every pair joined, whether or not it counts yet. */
export const allJoined = (s: SnaggedState): boolean =>
  s.board.pairs.length > 0 && s.board.pairs.every((p) => joined(s, p.color));

/** A ring has some rope through it; a diamond has its color's rope. */
export function covered(s: SnaggedState, spot: Spot): boolean {
  if (spot.color !== null) return s.ropes[spot.color]?.includes(spot.cell) ?? false;
  return ropeAt(s, spot.cell) !== null;
}

/** Cells with no rope and no socket in them (from Tier III every cell needs a rope). */
export function emptyCells(s: SnaggedState): number {
  let n = 0;
  for (let c = 0; c < s.size * s.size; c++) if (ropeAt(s, c) === null && !socketAt(s, c)) n++;
  return n;
}

/** What's still wrong once every pair is joined (the first of these), or null. */
export type SnagProblem =
  | { kind: 'ring' }
  | { kind: 'diamond'; color: number }
  | { kind: 'short'; color: number }
  | { kind: 'empty'; cells: number };

export function problem(s: SnaggedState): SnagProblem | null {
  if (!allJoined(s)) return null;
  if (s.board.spots.some((sp) => sp.color === null && !covered(s, sp))) return { kind: 'ring' };
  const diamond = s.board.spots.find((sp) => sp.color !== null && !covered(s, sp));
  if (diamond) return { kind: 'diamond', color: diamond.color! };
  const short = s.board.pairs.find((p) => tagWrong(s, p.color));
  if (short) return { kind: 'short', color: short.color };
  const empty = s.fill ? emptyCells(s) : 0;
  if (empty > 0) return { kind: 'empty', cells: empty };
  return null;
}

/** The pack is done: every pair joined, every rule met. */
export const packDone = (s: SnaggedState): boolean => allJoined(s) && problem(s) === null;

/**
 * A spot that pulses: a diamond whose color's rope is joined but misses it;
 * a ring with no rope through it once every pair is joined.
 */
export function pulsing(s: SnaggedState, spot: Spot): boolean {
  if (covered(s, spot)) return false;
  return spot.color !== null ? joined(s, spot.color) : allJoined(s);
}

function startTurn(s: SnaggedState): SnaggedState {
  const rng: RngState = [...s.rng];
  const board = makeBoard(s.size, s.pairCount, rng, s.rules);
  // SORTED: the first pairs start joined (their answer drawn in).
  const ropes: Record<number, readonly number[]> = {};
  for (const p of board.pairs.slice(0, Math.min(s.sorted, board.pairs.length - 1)))
    ropes[p.color] = p.path;
  return {
    ...s,
    board,
    ropes,
    drag: null,
    timeLeft: s.clockSec,
    hintsLeft: s.hints,
    hint: null,
    answer: null,
    lastJoin: undefined,
    rng,
  };
}

export function newSnaggedPack(
  options: SnaggedOptions,
  order: readonly string[],
  seed: number,
): SnaggedState {
  const t = SP.tiers[options.tier];
  const pairCount = Math.max(2, t.pairs - Math.max(0, options.fewer ?? 0));
  const clockSec =
    (typeof options.clockSec === 'number' ? options.clockSec : t.clockSec) +
    Math.max(0, options.extraSec ?? 0);
  const s: SnaggedState = {
    tier: options.tier,
    size: t.size,
    pairCount,
    clockSec,
    sorted: Math.max(0, options.sorted ?? 0),
    hints: Math.max(0, options.hints ?? 0),
    rules: {
      rings: t.rings,
      diamonds: t.diamonds,
      max: t.max,
      min: t.min,
      sacked: t.pairs - pairCount,
    },
    fill: t.fill,
    turns: newTurns(order),
    board: { size: t.size, pairs: [], spots: [] },
    ropes: {},
    drag: null,
    timeLeft: clockSec,
    hintsLeft: 0,
    hint: null,
    answer: null,
    record: {},
    time: 0,
    over: order.length === 0,
    rng: seedRng(seed),
  };
  return s.over ? s : startTurn(s);
}

function finish(s: SnaggedState, passed: boolean): SnaggedState {
  const id = current(s.turns);
  const record = id ? { ...s.record, [id]: joinedCount(s) } : s.record;
  const turns = endTurn(s.turns, passed);
  const next = { ...s, record, turns, drag: null };
  if (allDone(turns)) return { ...next, over: true };
  return startTurn(next);
}

/** How long the answer shows after a fail: every pair's rope drawing in, then the hold. */
export const answerSec = (s: SnaggedState): number =>
  s.board.pairs.length * SP.answer.ropeSec + SP.answer.holdSec;

/**
 * How far each pair's answer has drawn in (0–1, by color), `sec` after it
 * started: one rope after another, [0.25] s each, in the board's order.
 */
export function answerDrawn(s: SnaggedState, sec: number): Readonly<Record<number, number>> {
  return Object.fromEntries(
    s.board.pairs.map((p, i) => [p.color, Math.max(0, Math.min(1, sec / SP.answer.ropeSec - i))]),
  );
}

/** A hiker out of time: their board's answer shows (their turn ends when it's done). */
function showAnswer(s: SnaggedState): SnaggedState {
  return { ...s, drag: null, hint: null, answer: { since: s.time, until: s.time + answerSec(s) } };
}

const canPlay = (s: SnaggedState) => !s.over && playing(s.turns) && !s.answer;

/**
 * Pointer down on a cell. On a socket: its rope starts there (or, with a hint
 * waiting, the hint shows that rope's path instead). On a rope: it's picked
 * up from that cell. Anywhere else: nothing.
 */
export function grab(s: SnaggedState, cell: number): SnaggedState {
  if (!canPlay(s)) return s;
  const socket = socketAt(s, cell);
  if (socket) return { ...s, ropes: { ...s.ropes, [socket.color]: [cell] }, drag: socket.color };
  const color = ropeAt(s, cell);
  if (color === null) return s;
  const r = s.ropes[color]!;
  return { ...s, ropes: { ...s.ropes, [color]: r.slice(0, r.indexOf(cell) + 1) }, drag: color };
}

/** One step of the rope being dragged, into a cell next to its end. */
function step(s: SnaggedState, cell: number): SnaggedState {
  const color = s.drag;
  if (color === null) return s;
  const r = s.ropes[color] ?? [];
  const head = r[r.length - 1];
  if (head === undefined || !nextTo(s.size, head, cell)) return s;
  // Back along the rope: it shortens.
  const back = r.indexOf(cell);
  if (back >= 0) return { ...s, ropes: { ...s.ropes, [color]: r.slice(0, back + 1) } };
  // At its MAX, it stops growing.
  if (atMax(s, color)) return s;
  const socket = socketAt(s, cell);
  if (socket) {
    if (socket.color !== color) return s;
    // The matching socket: it joins, with a click.
    const out: SnaggedState = {
      ...s,
      ropes: { ...s.ropes, [color]: [...r, cell] },
      drag: null,
      lastJoin: { at: s.time, color },
    };
    return packDone(out) ? finish(out, true) : out;
  }
  if (ropeAt(s, cell) !== null) return s;
  return { ...s, ropes: { ...s.ropes, [color]: [...r, cell] } };
}

/**
 * The pointer moves over a cell while dragging: the rope steps toward it a
 * cell at a time (along the longer way first), stopping where it can't go.
 */
export function dragTo(s0: SnaggedState, cell: number): SnaggedState {
  let s = s0;
  for (let guard = 0; guard < s0.size * 2 && s.drag !== null; guard++) {
    const r = s.ropes[s.drag] ?? [];
    const head = r[r.length - 1];
    if (head === undefined || head === cell) break;
    const a = xy(s.size, head);
    const b = xy(s.size, cell);
    const across = b.x !== a.x ? head + Math.sign(b.x - a.x) : null;
    const down = b.y !== a.y ? head + Math.sign(b.y - a.y) * s.size : null;
    const ways = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? [across, down] : [down, across];
    let moved = false;
    for (const next of ways) {
      if (next === null) continue;
      const out = step(s, next);
      if (out !== s) {
        s = out;
        moved = true;
        break;
      }
    }
    if (!moved) break;
  }
  return s;
}

/** The pointer is let go: the rope stays where it got to (a lone socket is no rope). */
export function release(s: SnaggedState): SnaggedState {
  if (s.drag === null) return s;
  const r = s.ropes[s.drag];
  if (r && r.length > 1) return { ...s, drag: null };
  const ropes = { ...s.ropes };
  delete ropes[s.drag];
  return { ...s, ropes, drag: null };
}

/** A tap on a rope: it's cleared. */
export function clearRope(s: SnaggedState, color: number): SnaggedState {
  if (!canPlay(s) || !(color in s.ropes)) return s;
  const ropes = { ...s.ropes };
  delete ropes[color];
  return { ...s, ropes, drag: s.drag === color ? null : s.drag };
}

/** A LUCKY CHARM's hint: a rope's path shows for a moment (once each). */
export function showHint(s: SnaggedState, color: number): SnaggedState {
  if (!canPlay(s) || s.hintsLeft <= 0 || !pairOf(s, color)) return s;
  return { ...s, hintsLeft: s.hintsLeft - 1, hint: { color, until: s.time + SP.hintSec } };
}

export function tick(s0: SnaggedState, dt: number): SnaggedState {
  if (s0.over) return s0;
  const s: SnaggedState = { ...s0, time: s0.time + dt, turns: tickTurns(s0.turns, dt) };
  // The answer showing after a fail: when it's done, the hiker's turn ends.
  if (s.answer) return s.time >= s.answer.until ? finish({ ...s, answer: null }, false) : s;
  const hint = s.hint && s.time < s.hint.until ? s.hint : null;
  if (!playing(s.turns)) return { ...s, hint };
  const timeLeft = s.timeLeft - dt;
  if (timeLeft <= 0) return showAnswer({ ...s, hint, timeLeft: 0 });
  return { ...s, hint, timeLeft };
}

/** Who passed (every pair joined, every rule met, in time); those who failed lose [1] energy. */
export const result = (s: SnaggedState): MinigameResult =>
  quickResult(s.turns.order, (id) => s.turns.done[id] === true);
