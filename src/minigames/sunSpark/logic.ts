/**
 * Sun Spark (98-new-games.md, section 2): bounce the sun off mirror shards,
 * through the magnifying glass and onto the tinder, before it sets.
 *
 * - **The beam** comes in from the sun along a row. A mirror turns it, a prism
 *   sends it both ways at right angles, and rocks, packs, logs and clouds stop
 *   it. Through the glass it's hot, and only a hot beam lights tinder: after
 *   [1.5] s of it, unbroken. A lit fire stays lit.
 * - **Moving:** a mirror (or a pack, a log and, from Tier IV, the glass) goes
 *   one square at a time, onto an empty one. A mirror flips between / and \,
 *   and a bolted one only flips. The beam and the clouds don't fill a square.
 * - **UNDO** takes back the last of them, as often as you like.
 * - **Boards** come from the bank (puzzles.ts, made by
 *   tools/sun-spark/gen.mjs) with their quickest answers; run.ts deals them,
 *   keeps the clock and plays the answer after a fail.
 * - **Online** everyone's at one board. A piece under someone's pointer is
 *   theirs until they let go of it, or it has been still [4] s.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { heldByOther, withHand, type Hands, type InHand } from '../hands';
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
import { PUZZLES, type SunPuzzle } from './puzzles';

const SS = BALANCE.minigames.sunSpark;

/** Up, right, down, left. */
export type Way = 0 | 1 | 2 | 3;
export const WAYS: readonly Way[] = [0, 1, 2, 3];
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;

export type PieceKind = 'mirror' | 'glass' | 'prism' | 'pack' | 'log';

export interface Piece {
  kind: PieceKind;
  c: number;
  r: number;
  /** A mirror: lying \ (else /). */
  back?: boolean;
  /** Bolted, or a piece that never moves. */
  fixed?: boolean;
}

export interface Cell {
  c: number;
  r: number;
}

/** A piece moved one square, or a mirror flipped. */
export type Move = Way | 'flip';
export interface Did {
  piece: number;
  move: Move;
}

/** A piece under an online player's pointer, and when they last did something with it. */
export interface HeldPiece extends InHand {
  at: number;
}

export interface SunSparkState extends BankRun {
  cols: number;
  rows: number;
  sun: SunPuzzle['sun'];
  rocks: readonly Cell[];
  tinder: readonly Cell[];
  pieces: readonly Piece[];
  /** Where each cloud started. */
  clouds: readonly Cell[];
  /** How long the board has been up (s): where the clouds are. */
  age: number;
  /** Each fire: seconds of hot sun so far, and when it lit (in `age`; null: not yet). */
  heat: readonly number[];
  litAt: readonly (number | null)[];
  /** Every move so far, for UNDO, and the last one (for its glide). */
  did: readonly Did[];
  last: (Did & { at: number }) | null;
  /** Prepare's A HINT: the answer's first move flashes on each board. */
  hints: boolean;
  /** Online: what's under each player's pointer. */
  hands: Hands<HeldPiece>;
}

const LETTERS = 'urdl';

/** A board's answer: which piece, and what it does. */
export const answerOf = (p: SunPuzzle): Did[] =>
  p.answer.split(' ').map((step) => {
    const way = LETTERS.indexOf(step.slice(-1));
    return { piece: Number(step.slice(0, -1)), move: way < 0 ? 'flip' : (way as Way) };
  });

/** A board from its rows. */
export function parseSun(p: SunPuzzle) {
  const rocks: Cell[] = [];
  const tinder: Cell[] = [];
  const pieces: Piece[] = [];
  p.rows.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      const at = { c, r };
      if (ch === '#') rocks.push(at);
      else if (ch === '*') tinder.push(at);
      else if (ch === '/' || ch === '\\') pieces.push({ kind: 'mirror', ...at, back: ch === '\\' });
      else if (ch === '[' || ch === ']')
        pieces.push({ kind: 'mirror', ...at, back: ch === ']', fixed: true });
      else if (ch === 'o') pieces.push({ kind: 'glass', ...at, fixed: true });
      else if (ch === 'O') pieces.push({ kind: 'glass', ...at });
      else if (ch === '^') pieces.push({ kind: 'prism', ...at, fixed: true });
      else if (ch === 'P') pieces.push({ kind: 'pack', ...at });
      else if (ch === 'L') pieces.push({ kind: 'log', ...at });
    }),
  );
  return {
    cols: p.rows[0]!.length,
    rows: p.rows.length,
    sun: p.sun,
    rocks,
    tinder,
    pieces,
    clouds: (p.clouds ?? []).map(([c, r]) => ({ c, r })),
  };
}

export const puzzleOf = (s: Pick<SunSparkState, 'tier' | 'board'>): SunPuzzle =>
  PUZZLES[s.tier][s.board]!;

// ── The beam ────────────────────────────────────────────────────────────────

/** One straight stretch of the beam, in squares (a square's middle is a whole number). */
export interface Ray {
  c0: number;
  r0: number;
  c1: number;
  r1: number;
  way: Way;
  hot: boolean;
  /** It ends here, stopped by something: a flare shows. */
  stopped: boolean;
}

export interface Beam {
  rays: Ray[];
  /** Each fire: whether a hot beam is on it. */
  onTinder: boolean[];
  hot: boolean;
}

/** Which way a beam goes on from a mirror. */
export const turned = (way: Way, back: boolean): Way =>
  (back ? [3, 2, 1, 0] : [1, 0, 3, 2])[way] as Way;

/** Where a cloud is now, in squares, anywhere along its row (it wraps round). */
export const cloudAt = (s: Pick<SunSparkState, 'cols' | 'age'>, cloud: Cell): number =>
  (cloud.c + s.age / SS.cloudSec) % s.cols;
/** The square it's over. */
export const cloudOver = (s: Pick<SunSparkState, 'cols' | 'age'>, cloud: Cell): Cell => ({
  c: Math.round(cloudAt(s, cloud)) % s.cols,
  r: cloud.r,
});

export function beamOf(
  s: Pick<
    SunSparkState,
    'cols' | 'rows' | 'sun' | 'rocks' | 'tinder' | 'pieces' | 'clouds' | 'age'
  >,
): Beam {
  const key = (c: number, r: number) => r * s.cols + c;
  const pieces = new Map(s.pieces.map((p) => [key(p.c, p.r), p]));
  const rocks = new Set(s.rocks.map((x) => key(x.c, x.r)));
  const under = new Set(s.clouds.map((x) => cloudOver(s, x)).map((x) => key(x.c, x.r)));
  const rays: Ray[] = [];
  const onTinder = s.tinder.map(() => false);
  const seen = new Set<string>();
  let anyHot = false;
  const go = (c0: number, r0: number, way: Way, hot0: boolean) => {
    let from = { c: c0, r: r0 };
    let hot = hot0;
    let [c, r] = [c0, r0];
    const end = (stopped: boolean, back = 0) =>
      rays.push({
        c0: from.c,
        r0: from.r,
        c1: c - DX[way] * back,
        r1: r - DY[way] * back,
        way,
        hot,
        stopped,
      });
    for (;;) {
      c += DX[way];
      r += DY[way];
      if (c < 0 || c >= s.cols || r < 0 || r >= s.rows) {
        end(false, 0.5);
        return;
      }
      const k = key(c, r);
      const again = `${k},${way},${hot}`;
      if (seen.has(again)) {
        end(false);
        return;
      }
      seen.add(again);
      if (under.has(k)) return void end(true, 0.3);
      const fire = s.tinder.findIndex((x) => x.c === c && x.r === r);
      if (fire >= 0) {
        if (hot) onTinder[fire] = true;
        return void end(false, 0.1);
      }
      if (rocks.has(k)) return void end(true, 0.42);
      const p = pieces.get(k);
      if (!p) continue;
      if (p.kind === 'pack' || p.kind === 'log') return void end(true, 0.4);
      end(false);
      if (p.kind === 'prism') {
        go(c, r, ((way + 1) % 4) as Way, hot);
        go(c, r, ((way + 3) % 4) as Way, hot);
        return;
      }
      if (p.kind === 'mirror') way = turned(way, !!p.back);
      else {
        hot = true;
        anyHot = true;
      }
      from = { c, r };
    }
  };
  const [side, row] = s.sun;
  if (side === 'left') go(-1, row, 1, false);
  else go(s.cols, row, 3, false);
  return { rays, onTinder, hot: anyHot };
}

// ── Moving ──────────────────────────────────────────────────────────────────

/** Whether anything fills a square. The beam and the clouds don't. */
export const filled = (s: SunSparkState, c: number, r: number): boolean =>
  s.rocks.some((x) => x.c === c && x.r === r) ||
  s.tinder.some((x) => x.c === c && x.r === r) ||
  s.pieces.some((x) => x.c === c && x.r === r);

export const canMove = (s: SunSparkState, piece: number, move: Move): boolean => {
  const p = s.pieces[piece];
  if (!p) return false;
  if (move === 'flip') return p.kind === 'mirror';
  if (p.fixed) return false;
  const [c, r] = [p.c + DX[move], p.r + DY[move]];
  return c >= 0 && c < s.cols && r >= 0 && r < s.rows && !filled(s, c, r);
};

/** Whether a piece ever moves or flips (for TAB, and the pointer). */
export const playable = (p: Piece): boolean => !p.fixed || p.kind === 'mirror';

const moved = (s: SunSparkState, piece: number, move: Move): Piece[] =>
  s.pieces.map((p, i) =>
    i !== piece
      ? p
      : move === 'flip'
        ? { ...p, back: !p.back }
        : { ...p, c: p.c + DX[move], r: p.r + DY[move] },
  );

/** Makes a move, if it can be. */
const make = (s: SunSparkState, piece: number, move: Move): SunSparkState =>
  canMove(s, piece, move)
    ? {
        ...s,
        pieces: moved(s, piece, move),
        did: [...s.did, { piece, move }],
        last: { piece, move, at: s.time },
      }
    : s;

export const movePiece = (s: SunSparkState, piece: number, move: Move, seat = 0): SunSparkState =>
  !canPlay(s) || heldByOther(s.hands, piece, seat) ? s : make(s, piece, move);

/** Takes back the last move or flip. */
export function undo(s: SunSparkState): SunSparkState {
  const back = s.did.at(-1);
  if (!back || !canPlay(s)) return s;
  const move: Move = back.move === 'flip' ? 'flip' : (((back.move + 2) % 4) as Way);
  return {
    ...s,
    pieces: moved(s, back.piece, move),
    did: s.did.slice(0, -1),
    last: { piece: back.piece, move, at: s.time },
  };
}

// ── The game ────────────────────────────────────────────────────────────────

export const isLit = (s: Pick<SunSparkState, 'litAt'>, fire: number): boolean =>
  s.litAt[fire] !== null;

export const sunSec = (tier: Tier): number => SS.tiers[tier].sec;

const RULES: BankRules<SunSparkState> = {
  boards: (s) => PUZZLES[s.tier].length,
  deal(s) {
    const b = parseSun(puzzleOf(s));
    return {
      ...s,
      ...b,
      age: 0,
      heat: b.tinder.map(() => 0),
      litAt: b.tinder.map(() => null),
      did: [],
      last: null,
      hands: {},
    };
  },
  play(s0, dt) {
    const s = { ...s0, age: s0.age + dt };
    const { onTinder } = beamOf(s);
    if (s.tinder.every((_, i) => isLit(s, i) || (!onTinder[i] && !s.heat[i]))) return s;
    const heat = s.heat.map((h, i) => (isLit(s, i) ? h : onTinder[i] ? h + dt : 0));
    // (Steps of 1/60 don't add up to 1.5 exactly.)
    const catches = SS.catchSec - 1e-6;
    return {
      ...s,
      heat,
      litAt: s.litAt.map((at, i) => at ?? (heat[i]! >= catches ? s.age : null)),
    };
  },
  solved: (s) => s.litAt.every((at) => at !== null),
  steps: (s) => answerOf(puzzleOf(s)).length,
  step(s, k) {
    const { piece, move } = answerOf(puzzleOf(s))[k]!;
    return make(s, piece, move);
  },
};

export interface SunSparkOptions {
  tier: Tier;
  /** Prepare: LONGER DAY's seconds, and A HINT. */
  extraSec?: number;
  hint?: boolean;
  /** Online: one board for everyone. */
  together?: boolean;
}

export function newSunSpark(
  o: SunSparkOptions,
  order: readonly string[],
  seed: number,
): SunSparkState {
  const run = newBankRun({
    tier: o.tier,
    order,
    seed,
    sec: sunSec(o.tier) + (o.extraSec ?? 0),
    together: o.together ?? false,
  });
  const start: SunSparkState = {
    ...run,
    cols: 0,
    rows: 0,
    sun: ['left', 0],
    rocks: [],
    tinder: [],
    pieces: [],
    clouds: [],
    age: 0,
    heat: [],
    litAt: [],
    did: [],
    last: null,
    hints: !!o.hint,
    hands: {},
  };
  return order.length ? dealBoard(start, RULES) : start;
}

export const tick = (s: SunSparkState, dt: number): SunSparkState => tickBank(s, dt, RULES);

/** Whether A HINT's flash shows now. */
export const hinting = (s: SunSparkState): boolean =>
  s.hints && canPlay(s) && !s.did.length && s.age < SS.hintSec;

export const firesLit = (s: SunSparkState): number => s.litAt.filter((at) => at !== null).length;
/** How near a fire in the hot sun is to lighting, 0 to 1. */
export const smoke = (s: SunSparkState, fire: number): number =>
  isLit(s, fire) ? 1 : Math.min(1, s.heat[fire]! / SS.catchSec);

export const result = bankResult;

// ── Online ──────────────────────────────────────────────────────────────────

export type SunAct =
  | { k: 'move'; piece: number; move: Move }
  | { k: 'undo' }
  /** What's under this player's pointer now, or nothing. */
  | { k: 'over'; piece: number | null };

export const SUN_SPARK_RULES: SharedRules<SunSparkState, SunAct> = {
  sec: 1 / 60,
  step(s0, dt) {
    const s = tick(s0, dt);
    // A pointer that's only resting on a piece lets go of it.
    const idle = Object.entries(s.hands).filter(([, h]) => s.time - h.at > SS.holdSec);
    if (!idle.length) return s;
    return { ...s, hands: idle.reduce((h, [seat]) => withHand(h, Number(seat), null), s.hands) };
  },
  act(s, a, seat) {
    if (a.k === 'undo') return undo(s);
    if (a.k === 'over') {
      if (!canPlay(s)) return s;
      const p = a.piece === null ? undefined : s.pieces[a.piece];
      const take = p && playable(p) && !heldByOther(s.hands, a.piece!, seat);
      return { ...s, hands: withHand(s.hands, seat, take ? { id: a.piece!, at: s.time } : null) };
    }
    const out = movePiece(s, a.piece, a.move, seat);
    if (out === s || !s.hands[seat]) return out;
    return { ...out, hands: withHand(out.hands, seat, { id: a.piece, at: s.time }) };
  },
  over: (s) => s.over,
};
