/**
 * Clear the Trail (98-new-games.md, section 5): a rockslide buried the trail.
 * Push the boulders into the holes and the logs across the creeks, then walk
 * out.
 *
 * - **Pushing:** walking into a piece pushes it a square, if what's beyond is
 *   empty (trail.ts). Nobody can pull.
 * - **The way out** opens when every hole's filled and every creek's bridged.
 * - **UNDO** takes back the last push and the steps since, and **RESTART**
 *   puts the trail back. Both are free.
 * - **One hiker at a time,** each with a trail and a clock of their own.
 *   Trails come from the bank (puzzles.ts, made by tools/clear-trail/gen.mjs)
 *   with their quickest answers; run.ts plays the answer after a fail.
 * - **Online** (section 8) it's one trail with a hiker for each player, and
 *   everyone has to walk out. From Tier III there's a big boulder that takes
 *   two, pushing the same way within [0.4] s. There's no UNDO: anyone can
 *   hold RESTART for [2] s to put the trail back.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import {
  bankResult,
  canPlay,
  answerMoveSec,
  dealBoard,
  newBankRun,
  tickBank,
  type BankRules,
  type BankRun,
} from '../bank/run';
import { samePlace, standing, toward, type OnFoot, type Spot, type Way } from '../coopGames/walk';
import { current } from '../quick/turns';
import type { SharedRules } from '../shared';
import type { Tier } from '../types';
import { PUZZLES, type TrailPuzzle } from './puzzles';
import {
  allIn,
  bigSide,
  isClear,
  lineAt,
  parseTrail,
  pieceAt,
  pushed,
  type Piece,
  type Trail,
} from './trail';

const CT = BALANCE.minigames.clearTrail;
/** While the answer plays, a push takes this long (s), so it can be seen. */
const ANSWER_PUSH_SEC = 0.16;
const LETTERS = 'URDL';

export interface Walker extends OnFoot {
  /** Whose hiker it is: the player's seat (0 on one device). */
  seat: number;
  /** Which hiker it is. */
  hiker: string;
  /** Out of the trail. */
  out: boolean;
  /** When the ways they hold last changed, and whether they've stepped since. */
  wantAt: number;
  stepped: boolean;
  /** How long this step takes (s). */
  sec: number;
  /** They're pushing the big boulder this way, last at this time. */
  lean: { way: Way; at: number } | null;
}

/** Before a push, for UNDO. */
interface Before {
  pieces: readonly Piece[];
  at: Spot;
  face: Way;
  steps: number;
}

export interface ClearTrailState extends BankRun {
  trail: Trail;
  pieces: readonly Piece[];
  walkers: readonly Walker[];
  /** How long the trail has been up (s). */
  age: number;
  before: readonly Before[];
  /** How many steps the first hiker has taken since the start. */
  steps: number;
  pushes: number;
  /** When the way out opened. */
  clearAt: number | null;
  /** Prepare's hint: the answer's first push. */
  hint: { piece: number; way: Way } | null;
  hasHint: boolean;
  /** Online: who's holding RESTART, and since when. */
  back: Readonly<Record<number, number>>;
  /** Online: every hiker's player's seat. */
  seats: Readonly<Record<string, number>> | null;
}

const EMPTY: Trail = {
  w: 0,
  h: 0,
  cells: '',
  exit: { x: 0, y: 0 },
  start: { x: 0, y: 0 },
  creeks: [],
  sideways: true,
};

/** A hiker for each player online (the first of theirs in line); on one device, whoever's trail it is. */
export function whoWalks(
  s: Pick<ClearTrailState, 'seats' | 'turns'>,
): { seat: number; hiker: string }[] {
  if (!s.seats) return [{ seat: 0, hiker: current(s.turns) ?? '' }];
  const out: { seat: number; hiker: string }[] = [];
  for (const id of s.turns.order) {
    const seat = s.seats[id] ?? 0;
    if (!out.some((w) => w.seat === seat)) out.push({ seat, hiker: id });
  }
  return out;
}
/** Several players on the one trail: no UNDO, and the big boulder. */
export const several = (s: Pick<ClearTrailState, 'walkers'>): boolean => s.walkers.length > 1;

export const bankFor = (tier: Tier, players: number): readonly TrailPuzzle[] =>
  PUZZLES[Math.max(1, Math.min(4, players)) as 1 | 2 | 3 | 4][tier];
export const puzzleOf = (
  s: Pick<ClearTrailState, 'tier' | 'board' | 'seats' | 'turns'>,
): TrailPuzzle => bankFor(s.tier, whoWalks(s).length)[s.board]!;
export const answerOf = (p: TrailPuzzle): Way[] =>
  [...p.answer].map((ch) => LETTERS.indexOf(ch) as Way);

/** The trail as it starts. */
function setTrail(s: ClearTrailState): ClearTrailState {
  const { trail, pieces } = parseTrail(puzzleOf(s), CT.tiers[s.tier].sideways);
  const who = whoWalks(s);
  const line = lineAt(trail, pieces, who.length);
  return {
    ...s,
    trail,
    pieces,
    walkers: who.map((w, i) => ({
      ...standing(line[i]!),
      ...w,
      want: [],
      face: 2,
      out: false,
      wantAt: s.age,
      stepped: false,
      sec: 1 / CT.perSec,
      lean: null,
    })),
    before: [],
    steps: 0,
    pushes: 0,
    clearAt: null,
    hint: null,
    back: {},
  };
}

/** The answer's first push: which piece, and which way. */
function firstPush(s: ClearTrailState): ClearTrailState['hint'] {
  let at: Spot = s.trail.start;
  for (const way of answerOf(puzzleOf(s))) {
    at = toward(at, way);
    const piece = pieceAt(s.pieces, at.x, at.y);
    if (piece >= 0) return { piece, way };
  }
  return null;
}

const change = <T>(list: readonly T[], i: number, item: T): T[] =>
  list.map((x, k) => (k === i ? item : x));

/** Somebody's there, or on their way off it. */
const stoodOn =
  (s: ClearTrailState, but: readonly number[]) =>
  (x: number, y: number): boolean =>
    s.walkers.some(
      (w, k) =>
        !but.includes(k) &&
        !w.out &&
        ((w.x === x && w.y === y) || (w.t < 1 && w.fx === x && w.fy === y)),
    );

const off = (w: Walker, to: Spot, way: Way, sec: number): Walker => ({
  ...w,
  face: way,
  fx: w.x,
  fy: w.y,
  x: to.x,
  y: to.y,
  t: 0,
  sec,
  stepped: true,
  lean: null,
});

/** The pieces after a push; the way out opens with the last one in place. */
function place(s: ClearTrailState, i: number, piece: Piece): ClearTrailState {
  const pieces = change(s.pieces, i, { ...piece, at: s.age });
  const clearAt = s.clearAt ?? (allIn(s.trail, pieces) ? s.age : null);
  return { ...s, pieces, clearAt, pushes: s.pushes + 1, hint: null };
}

/** A hiker takes a step that way, pushing what's there, or gives null if it won't go. */
function stepOne(
  s: ClearTrailState,
  i: number,
  way: Way,
  sec = 1 / CT.perSec,
  pushSec = sec,
): ClearTrailState | null {
  const w = s.walkers[i]!;
  const to = toward(w, way);
  const steps = s.steps + (i === 0 ? 1 : 0);
  if (isClear(s.trail, s.pieces, to.x, to.y))
    return { ...s, steps, walkers: change(s.walkers, i, off(w, to, way, sec)) };
  const at = pieceAt(s.pieces, to.x, to.y);
  // (The big one takes two: `pushBig`.)
  if (at < 0 || s.pieces[at]!.kind === 'big') return null;
  const next = pushed(s.trail, s.pieces, at, way, stoodOn(s, [i]));
  if (!next) return null;
  const before: Before = { pieces: s.pieces, at: { x: w.x, y: w.y }, face: w.face, steps: s.steps };
  return {
    ...place(s, at, next),
    steps,
    walkers: change(s.walkers, i, off(w, to, way, pushSec)),
    before: several(s) ? [] : [...s.before, before],
  };
}

/** Which way a hiker's pushing the big boulder from where they stand, or null. */
function againstBig(s: ClearTrailState, w: Walker, way: Way): number {
  const to = toward(w, way);
  const at = pieceAt(s.pieces, to.x, to.y);
  return at >= 0 && s.pieces[at]!.kind === 'big' ? at : -1;
}

/** Two hikers side by side push the big boulder a square. */
function pushBig(
  s: ClearTrailState,
  way: Way,
  sec: number,
  by?: readonly number[],
): ClearTrailState | null {
  const at = s.pieces.findIndex((p) => p.kind === 'big' && !p.done);
  if (at < 0) return null;
  const side = bigSide(s.pieces[at]!, way);
  const who =
    by ??
    side.map((sq) =>
      s.walkers.findIndex(
        (w) =>
          !w.out &&
          w.t >= 1 &&
          samePlace(w, sq) &&
          w.lean?.way === way &&
          s.age - w.lean.at <= CT.togetherSec + 1e-6,
      ),
    );
  if (who.some((i) => i < 0)) return null;
  const next = pushed(s.trail, s.pieces, at, way, stoodOn(s, who));
  if (!next) return null;
  return {
    ...place(s, at, next),
    steps: s.steps + (who.includes(0) ? 1 : 0),
    walkers: s.walkers.map((w, i) => (who.includes(i) ? off(w, toward(w, way), way, sec) : w)),
  };
}

/** A hiker who's standing sets off the way they hold, if it goes. */
function setOff(s: ClearTrailState, i: number): ClearTrailState {
  const w = s.walkers[i]!;
  if (w.out || w.t < 1 || !w.want.length) return s;
  // One press is one square, till it's been held a moment.
  if (w.stepped && s.age - w.wantAt < CT.holdSec) return s;
  for (const way of w.want) {
    if (againstBig(s, w, way) >= 0) {
      const lean = { way, at: s.age };
      const pushing = { ...s, walkers: change(s.walkers, i, { ...w, face: way, lean }) };
      return pushBig(pushing, way, 1 / CT.perSec) ?? pushing;
    }
    const next = stepOne(s, i, way);
    if (next) return next;
  }
  const face = w.want[0]!;
  return face === w.face ? s : { ...s, walkers: change(s.walkers, i, { ...w, face }) };
}

/** A player holds these ways now, the newest first. */
export function go(s: ClearTrailState, ways: readonly Way[], seat = 0): ClearTrailState {
  const i = s.walkers.findIndex((w) => w.seat === seat);
  const w = s.walkers[i];
  if (!w || w.out || !canPlay(s) || ways.join() === w.want.join()) return s;
  // Letting go of one leaves the others as they were.
  const newer = ways.length > 0 && !(w.want.length > ways.length && w.stepped);
  const now = { ...w, want: ways, ...(newer ? { wantAt: s.age, stepped: false } : {}) };
  return setOff({ ...s, walkers: change(s.walkers, i, now) }, i);
}

export const canUndo = (s: ClearTrailState): boolean =>
  canPlay(s) && !several(s) && s.before.length > 0;
/** Takes back the last push, and the steps since. */
export function undo(s: ClearTrailState): ClearTrailState {
  const b = s.before.at(-1);
  if (!b || !canUndo(s)) return s;
  const w = s.walkers[0]!;
  return {
    ...s,
    pieces: b.pieces,
    steps: b.steps,
    pushes: s.pushes - 1,
    clearAt: null,
    before: s.before.slice(0, -1),
    walkers: [{ ...w, ...standing(b.at), face: b.face, out: false, want: [], lean: null }],
  };
}

export const canRestart = (s: ClearTrailState): boolean =>
  canPlay(s) && (s.steps > 0 || s.pushes > 0 || s.walkers.some((w) => w.stepped));
export const restart = (s: ClearTrailState): ClearTrailState =>
  canRestart(s) && !several(s) ? setTrail(s) : s;

/** Online: a player holds RESTART, or lets go. */
export function holdBack(s: ClearTrailState, seat: number, on: boolean): ClearTrailState {
  if (!canPlay(s) || on === seat in s.back) return s;
  const back = { ...s.back };
  if (on) back[seat] = s.age;
  else delete back[seat];
  return { ...s, back };
}
/** How long RESTART has been held, from 0 to 1 (it goes back at 1). */
export const heldBack = (s: ClearTrailState): number =>
  Math.min(1, Math.max(0, ...Object.values(s.back).map((at) => (s.age - at) / CT.backSec)));

/** Someone's pushing the big boulder alone, and it would go with two: who. */
export function aloneAt(s: ClearTrailState): Walker | undefined {
  const now = s.walkers.filter((w) => w.lean && !w.out && s.age - w.lean.at < CT.togetherSec);
  const at = s.pieces.findIndex((p) => p.kind === 'big' && !p.done);
  const [one] = now;
  return one && at >= 0 && now.length === 1 && pushed(s.trail, s.pieces, at, one.lean!.way)
    ? one
    : undefined;
}

/** Everyone goes on with the step they're in the middle of. */
function walkOn(s: ClearTrailState, dt: number): ClearTrailState {
  if (!s.walkers.some((w) => w.t < 1)) return s;
  return {
    ...s,
    walkers: s.walkers.map((w) => {
      if (w.t >= 1) return w;
      const t = Math.min(1, w.t + dt / w.sec);
      return { ...w, t: t > 1 - 1e-6 ? 1 : t, out: t > 1 - 1e-6 && samePlace(w, s.trail.exit) };
    }),
  };
}

/** One of the answer's steps: the first hiker's, and the others come along behind. */
function answerStep(s: ClearTrailState, k: number): ClearTrailState {
  const way = answerOf(puzzleOf(s))[k];
  const sec = Math.min(1 / CT.perSec, answerMoveSec(stepsOf(s)));
  const [lead, second] = s.walkers;
  let next = s;
  let both = false;
  if (way !== undefined && lead) {
    both = !!second && againstBig(s, lead, way) >= 0;
    next =
      (both
        ? pushBig(s, way, ANSWER_PUSH_SEC, [0, 1])
        : stepOne(s, 0, way, sec, ANSWER_PUSH_SEC)) ?? s;
  }
  return {
    ...next,
    walkers: next.walkers.map((w, i) => {
      if (i === 0 || w.out || (both && i === 1)) return w;
      const ahead = s.walkers[i - 1]!;
      const to = wayTo(w, ahead);
      return to === null ? w : off(w, ahead, to, sec);
    }),
  };
}
/** The way from one square to the one next to it. */
function wayTo(a: Spot, b: Spot): Way | null {
  const way = ([0, 1, 2, 3] as const).find((d) => samePlace(toward(a, d), b));
  return way ?? null;
}
const stepsOf = (s: ClearTrailState): number => puzzleOf(s).answer.length + s.walkers.length - 1;

const RULES: BankRules<ClearTrailState> = {
  boards: (s) => bankFor(s.tier, whoWalks(s).length).length,
  deal(s0) {
    const s = setTrail({ ...s0, age: 0 });
    return s.hasHint && !s.answer ? { ...s, hint: firstPush(s) } : s;
  },
  play(s0, dt) {
    let s = walkOn({ ...s0, age: s0.age + dt }, dt);
    if (s.answer || s.done) return s;
    if (heldBack(s) >= 1) return setTrail(s);
    for (let i = 0; i < s.walkers.length; i++) s = setOff(s, i);
    return s;
  },
  solved: (s) => s.walkers.every((w) => w.out),
  busy: (s) => s.walkers.some((w) => w.t < 1),
  steps: stepsOf,
  step: answerStep,
};

export interface ClearTrailOptions {
  tier: Tier;
  /** Prepare: MORE TIME's seconds, and A HINT. */
  extraSec?: number;
  hint?: boolean;
  /** Online: each hiker's player's seat. Everyone's on one trail. */
  seats?: Readonly<Record<string, number>> | undefined;
}

export function newClearTrail(
  o: ClearTrailOptions,
  order: readonly string[],
  seed: number,
): ClearTrailState {
  const start: ClearTrailState = {
    ...newBankRun({
      tier: o.tier,
      order,
      seed,
      sec: CT.tiers[o.tier].sec + (o.extraSec ?? 0),
      together: !!o.seats,
    }),
    trail: EMPTY,
    pieces: [],
    walkers: [],
    age: 0,
    before: [],
    steps: 0,
    pushes: 0,
    clearAt: null,
    hint: null,
    hasHint: !!o.hint,
    back: {},
    seats: o.seats ?? null,
  };
  return order.length ? dealBoard(start, RULES) : start;
}

export const tick = (s: ClearTrailState, dt: number): ClearTrailState => tickBank(s, dt, RULES);

export const result = bankResult;

// ── Online ──────────────────────────────────────────────────────────────────

export type TrailAct =
  { k: 'go'; ways: readonly Way[] } | { k: 'undo' } | { k: 'restart' } | { k: 'back'; on: boolean };

export const CLEAR_TRAIL_RULES: SharedRules<ClearTrailState, TrailAct> = {
  sec: 1 / 60,
  step: tick,
  act: (s, a, seat) =>
    a.k === 'go'
      ? go(s, a.ways, seat)
      : a.k === 'undo'
        ? undo(s)
        : a.k === 'restart'
          ? restart(s)
          : holdBack(s, seat, a.on),
  over: (s) => s.over,
};
