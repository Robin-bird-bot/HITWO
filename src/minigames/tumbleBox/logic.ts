/**
 * Tumble Box (98-new-games.md, section 3): a ranger's puzzle box. Tilt it, and
 * everything loose slides until it hits something. Slide over every acorn,
 * then drop through the hatch.
 *
 * - **A tilt** slides everything a square every [0.12] s (`box.ts`). One made
 *   while things are still sliding comes next. A tilt that would move nothing
 *   doesn't count.
 * - **Thorns, or a bear and a hiker bumping:** OUCH or CAUGHT shows a moment,
 *   and the box starts over. The clock keeps going.
 * - **UNDO** takes back the last tilt since the box (re)started, [2] to [5]
 *   times a board. RESTART puts the box back, and is free.
 * - **Boxes** come from the bank (puzzles.ts, made by
 *   tools/tumble-box/gen.mjs) with their quickest answers; run.ts deals them,
 *   keeps the clock and plays the answer after a fail.
 * - **Online** every hiker's in the one box, and the players take turns to
 *   tilt it, in line order. Everyone has to drop through.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import {
  bankResult,
  canPlay,
  dealBoard,
  newBankRun,
  tickBank,
  type BankRules,
  type BankRun,
} from '../bank/run';
import type { SharedRules } from '../shared';
import type { Tier } from '../types';
import { allOut, isOpen, LETTERS, OUT, parseBox, slideStep } from './box';
import type { Box, Oops, Room, Way } from './box';
import { FOR_2, FOR_3, FOR_4, PUZZLES, type TumblePuzzle } from './puzzles';

const TB = BALANCE.minigames.tumbleBox;

export interface TumbleBoxState extends BankRun {
  room: Room;
  box: Box;
  /** The box before this step of the slide, for the glide between them. */
  was: Box;
  /** How long this board has been up (s): everything below is in it. */
  age: number;
  /** When this step began. */
  stepAt: number;
  slide: { way: Way; held: readonly number[] } | null;
  /** The last tilt (or one that moved nothing), for the box's lean. */
  lean: { way: Way; at: number; till: number | null } | null;
  /** A tilt asked for while things are still sliding. */
  queued: Way | null;
  /** Every tilt since the box started, as letters, and the box before each. */
  did: string;
  before: readonly Box[];
  /** UNDOs left on this board, and how many each board has. */
  undos: number;
  undosEach: number;
  /** The box is about to start over, and why. */
  oops: (Oops & { at: number }) | null;
  /** When the hatch opened, and when each hiker dropped through it. */
  openedAt: number | null;
  outAt: readonly (number | null)[];
  /** When each ledge crumbled. */
  fellAt: readonly (number | null)[];
  /** Online: the players' seats in line order, and how many tilts there have been. */
  seats: readonly number[];
  turn: number;
}

/** The bank for a box with this many hikers in it. */
export const bankFor = (hikers: number): typeof PUZZLES =>
  [PUZZLES, PUZZLES, FOR_2, FOR_3, FOR_4][Math.min(4, hikers)]!;

export const puzzleOf = (s: Pick<TumbleBoxState, 'tier' | 'board' | 'together' | 'turns'>) =>
  bankFor(s.together ? s.turns.order.length : 1)[s.tier][s.board] as TumblePuzzle;

export const answerOf = (p: TumblePuzzle): Way[] =>
  [...p.answer].map((ch) => LETTERS.indexOf(ch) as Way);

export const boxSec = (tier: Tier): number => TB.tiers[tier].sec;
/** A square of the slide (s): quicker while the answer plays. */
export const slideSec = (s: Pick<TumbleBoxState, 'answer'>): number =>
  s.answer ? TB.answerSlideSec : TB.slideSec;

/** The box as it starts. */
function setBox(s: TumbleBoxState): TumbleBoxState {
  const { room, box } = parseBox(puzzleOf(s));
  return {
    ...s,
    room,
    box,
    was: box,
    slide: null,
    queued: null,
    did: '',
    before: [],
    oops: null,
    openedAt: null,
    outAt: room.kinds.filter((k) => k === 'hiker').map(() => null),
    fellAt: room.ledges.map(() => null),
  };
}

/** One step of the slide, and what comes of it. */
function stepOn(s: TumbleBoxState, way: Way, held: readonly number[]): TumbleBoxState {
  const step = slideStep(s.room, s.box, way, held);
  const next: TumbleBoxState = {
    ...s,
    was: s.box,
    box: step.box,
    slide: step.any ? { way, held: step.held } : null,
    openedAt: s.openedAt ?? (isOpen(step.box) ? s.age : null),
    outAt: s.outAt.map((at, i) => at ?? (step.box.at[i] === OUT ? s.age : null)),
    fellAt: s.fellAt.map((at, i) => at ?? (step.box.ledges[i] ? null : s.age)),
  };
  if (step.oops) return { ...next, slide: null, queued: null, oops: { ...step.oops, at: s.age } };
  return next;
}

/** Tilts the box, if that would do anything. */
function tilt(s: TumbleBoxState, way: Way): TumbleBoxState {
  const from: TumbleBoxState = { ...s, queued: null, stepAt: s.age };
  const next = stepOn(from, way, []);
  const nothing = !next.slide && !next.oops;
  const lean = { way, at: s.age, till: nothing || next.oops ? s.age : null };
  if (nothing) return { ...from, was: s.box, lean };
  return {
    ...next,
    lean,
    did: s.did + LETTERS[way],
    before: [...s.before, s.box],
    turn: s.turn + 1,
  };
}

/** Online: the seat whose tilt it is (0 on one device). */
export const seatUp = (s: Pick<TumbleBoxState, 'seats' | 'turn'>): number =>
  s.seats[s.turn % s.seats.length] ?? 0;

const ready = (s: TumbleBoxState): boolean => canPlay(s) && !s.oops;

/** A player tilts the box: now, or as soon as everything has stopped. */
export function tiltBox(s: TumbleBoxState, way: Way, seat = 0): TumbleBoxState {
  if (!ready(s) || (s.together && seat !== seatUp(s))) return s;
  return s.slide ? { ...s, queued: way } : tilt(s, way);
}

export const canUndo = (s: TumbleBoxState): boolean =>
  ready(s) && !s.slide && s.undos > 0 && s.before.length > 0;

export function undo(s: TumbleBoxState): TumbleBoxState {
  if (!canUndo(s)) return s;
  const box = s.before.at(-1)!;
  return {
    ...s,
    box,
    was: box,
    lean: null,
    did: s.did.slice(0, -1),
    before: s.before.slice(0, -1),
    undos: s.undos - 1,
    turn: Math.max(0, s.turn - 1),
    openedAt: isOpen(box) ? s.openedAt : null,
    outAt: s.outAt.map((at, i) => (box.at[i] === OUT ? at : null)),
    fellAt: s.fellAt.map((at, i) => (box.ledges[i] ? null : at)),
  };
}

export const canRestart = (s: TumbleBoxState): boolean => ready(s) && s.did !== '';
export const restart = (s: TumbleBoxState): TumbleBoxState =>
  canRestart(s) ? { ...setBox(s), lean: null } : s;

const RULES: BankRules<TumbleBoxState> = {
  boards: (s) => bankFor(s.together ? s.turns.order.length : 1)[s.tier].length,
  deal: (s) => ({ ...setBox({ ...s, age: 0, stepAt: 0, lean: null }), undos: s.undosEach }),
  play(s0, dt) {
    let s = { ...s0, age: s0.age + dt };
    if (s.oops) return s.age - s.oops.at >= TB.oopsSec ? { ...setBox(s), lean: null } : s;
    const sec = slideSec(s);
    while (s.slide && !s.oops && s.age - s.stepAt >= sec - 1e-6) {
      s = stepOn({ ...s, stepAt: s.stepAt + sec }, s.slide.way, s.slide.held);
      if (!s.slide) s = { ...s, was: s.box, lean: s.lean && { ...s.lean, till: s.age } };
    }
    return s.queued !== null && !s.slide && !s.done ? tilt(s, s.queued) : s;
  },
  solved: (s) => allOut(s.room, s.box),
  busy: (s) => s.slide !== null || s.oops !== null,
  steps: (s) => puzzleOf(s).moves,
  step: (s, k) => tilt(s, answerOf(puzzleOf(s))[k]!),
};

export interface TumbleBoxOptions {
  tier: Tier;
  /** Prepare: MORE TIME's seconds, and TWO MORE UNDOS. */
  extraSec?: number;
  extraUndos?: number;
  /** Online: each hiker's player's seat. Everyone's in one box. */
  seats?: Readonly<Record<string, number>> | undefined;
}

export function newTumbleBox(
  o: TumbleBoxOptions,
  order: readonly string[],
  seed: number,
): TumbleBoxState {
  const undos = TB.tiers[o.tier].undos + (o.extraUndos ?? 0);
  const empty: Box = { at: [], acorns: [], ledges: [] };
  const start: TumbleBoxState = {
    ...newBankRun({
      tier: o.tier,
      order,
      seed,
      sec: boxSec(o.tier) + (o.extraSec ?? 0),
      together: !!o.seats,
    }),
    room: { n: 0, walls: [], thorns: [], hatch: 0, acorns: [], ledges: [], kinds: [] },
    box: empty,
    was: empty,
    age: 0,
    stepAt: 0,
    slide: null,
    lean: null,
    queued: null,
    did: '',
    before: [],
    undos,
    undosEach: undos,
    oops: null,
    openedAt: null,
    outAt: [],
    fellAt: [],
    seats: o.seats ? [...new Set(order.map((id) => o.seats![id] ?? 0))] : [],
    turn: 0,
  };
  return order.length ? dealBoard(start, RULES) : start;
}

export const tick = (s: TumbleBoxState, dt: number): TumbleBoxState => tickBank(s, dt, RULES);

export const acornsGot = (s: Pick<TumbleBoxState, 'box'>): number =>
  s.box.acorns.filter((there) => !there).length;

export const result = bankResult;

// ── Online ──────────────────────────────────────────────────────────────────

export type TumbleAct = { k: 'tilt'; way: Way } | { k: 'undo' } | { k: 'restart' };

export const TUMBLE_BOX_RULES: SharedRules<TumbleBoxState, TumbleAct> = {
  sec: 1 / 60,
  step: tick,
  act: (s, a, seat) =>
    a.k === 'tilt' ? tiltBox(s, a.way, seat) : a.k === 'undo' ? undo(s) : restart(s),
  over: (s) => s.over,
};
