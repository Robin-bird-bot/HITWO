/**
 * Picture Puzzle (docs/design/13-minigames-puzzles-2.md, section 3): rebuild
 * a picture from pieces stacked in a tray. Pure and seeded.
 *
 * - **Pairs:** hikers play in pairs in line order (1 and 2, then 3 and 4;
 *   with 3 hikers, 1 and 2, then 3 alone). Each hiker has their own picture
 *   (never the same one twice in a game), and a pair shares one tray.
 * - **The tray:** piles with every piece of the round shuffled in. Only the
 *   top piece of a pile can be taken; taking it shows the next one.
 * - **Moving:** a pile's top piece goes onto any empty cell (onto a filled
 *   one, they swap and the cell's piece goes on top of that pile); a piece
 *   in a grid can move to another cell (swapping) or back onto any pile.
 *   Locked pieces stay put. On Tier I, a piece dropped in its own spot locks.
 * - **The clock:** seconds per piece × the round's pieces. The first time a
 *   piece lands in its own spot, the clock gains the right-spot bonus (Nov
 *   25); moving it out and back in doesn't add more.
 * - **A jigsaw** (94-practice-postcards-and-version.md, section 3): each piece
 *   has a tab or a hole on every side that's inside the picture (`shapeOf`),
 *   and flat edges go around the outside. At Tiers IV and V the pieces start
 *   turned by quarters, and one is in its own spot only when it's upright too
 *   (`turn`). The shapes are clues: a cell still takes any piece.
 * - **Done:** when every piece of a picture is in its own spot, it locks and
 *   its hiker passes. When the clock runs out, unfinished pictures fail.
 * - **Online** (88-minigames-online.md, section 6): the same rounds, and
 *   everyone moves the pieces at once, one in each player's hand
 *   (`online.hands`). A piece in someone's hand can't be taken, and nothing
 *   goes on its cell. Taken off a pile, it shows the next one, for anyone.
 */
import { BALANCE } from '../../config/balance';
import { int, nextFloat, seedRng, shuffle } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { heldByOther, holderOf, withHand, type Hands, type InHand } from '../hands';
import { passFailResult } from '../lineup';
import { seatsIn } from '../online';
import type { SharedRules } from '../shared';
import type { MinigameResult, Tier } from '../types';

const P = BALANCE.minigames.picturePuzzle;

export type { Tier };
export type PictureName = (typeof P.pictures)[number];

/** A piece: which of the round's pictures it's from, and its own cell there. */
export interface Piece {
  picture: number;
  cell: number;
}

/** One side of a piece: flat on the picture's edge, else a tab or the hole for its neighbour's. */
export type Side = 'flat' | 'tab' | 'hole';
/** A piece's sides, clockwise from the top, as it was cut (upright). */
export type Shape = readonly [top: Side, right: Side, bottom: Side, left: Side];
export type Grid = 4 | 5 | 6 | 7;

/** Where a piece can be: on a pile, or in a cell of one of the round's pictures. */
export type Spot = { kind: 'pile'; pile: number } | { kind: 'cell'; picture: number; cell: number };

/** A piece in a player's hand: where they've moved it (its middle, in scene units), or null where it lay. */
export interface HeldPiece extends InHand {
  at: { x: number; y: number } | null;
}

/** A round is over: how long it still shows before the next one (s). */
export const BETWEEN_SEC = 1.8;

export interface PicturePuzzleState {
  tier: Tier;
  grid: Grid;
  /** Pieces start turned by quarters (Tiers IV and V). */
  turns: boolean;
  secPerPiece: number;
  /** Prepare's +10 S: seconds more each round. */
  extraSec: number;
  /** Prepare's CORNERS: each picture's four corners start in place (24-challenges-reset.md, section 5). */
  corners: boolean;
  /** What a piece's first landing in its own spot adds to the clock. */
  rightSpotSec: number;
  order: string[];
  /** The pairs, in order, and which one is playing. */
  rounds: string[][];
  round: number;
  /** Each hiker's picture for the whole game. */
  pictureOf: Record<string, PictureName>;
  /** This round: its hikers' pictures (one or two), the pieces, the piles (top last) and the grids. */
  pieces: Piece[];
  /** How each of this round's pictures is cut: the seed its tabs come from. */
  cuts: number[];
  /** Each piece's quarter turns clockwise from upright, 0 to 3. */
  turned: number[];
  piles: number[][];
  grids: (number | null)[][];
  locked: boolean[];
  done: boolean[];
  /** This round's clock: what it started at, what's left, and seconds played. */
  timeSec: number;
  timeLeft: number;
  elapsed: number;
  /** This round's pieces that have already earned the right-spot bonus. */
  bonused: boolean[];
  /** The last bonus, to show over its piece ("+2 S"), and when (in `elapsed`). */
  bonusNote?: { sec: number; picture: number; cell: number; at: number };
  results: Record<string, 'passed' | 'failed'>;
  /** Playing; this round is over (between rounds); the game is over. */
  phase: 'play' | 'between' | 'over';
  /** Online: the players in it (their seats), what's in their hands, and what's left of the pause between rounds (s). */
  online?: { seats: number[]; hands: Hands<HeldPiece>; rest: number };
  rng: RngState;
}

export interface PicturePuzzleOptions {
  tier: Tier;
  grid?: 'auto' | Grid;
  /** The testing tab's Turned pieces; by tier when left out. */
  turns?: 'auto' | boolean;
  secPerPiece?: 'auto' | number;
  rightSpotSec?: 'auto' | number;
  /** The testing tab's Picture: the first hiker's photo (the others are different ones). */
  picture?: 'random' | PictureName;
  /** Prepare's +10 S: seconds more each round. */
  extraSec?: number;
  /** Prepare's CORNERS: each picture's four corners start in place. */
  corners?: boolean;
  /** Online: each hiker's player's seat. */
  seats?: Readonly<Record<string, number>>;
}

export const isPictureName = (v: unknown): v is PictureName =>
  (P.pictures as readonly unknown[]).includes(v);

export const isGrid = (v: unknown): v is Grid => v === 4 || v === 5 || v === 6 || v === 7;

/** Whether the seam between two neighbouring cells has its tab on the first one (the left, or the upper). */
function tabFirst(cut: number, grid: number, cell: number, down: boolean): boolean {
  return nextFloat(seedRng((cut + (cell * 2 + (down ? 1 : 0)) * 7919 + grid * 104729) >>> 0)) < 0.5;
}

/** A cell's sides in a picture cut this way: the same on every device. */
export function cutOf(cut: number, grid: number, cell: number): Shape {
  const col = cell % grid;
  const row = Math.floor(cell / grid);
  const first = (at: number, down: boolean): Side =>
    tabFirst(cut, grid, at, down) ? 'tab' : 'hole';
  const second = (at: number, down: boolean): Side =>
    tabFirst(cut, grid, at, down) ? 'hole' : 'tab';
  return [
    row === 0 ? 'flat' : second(cell - grid, true),
    col === grid - 1 ? 'flat' : first(cell, false),
    row === grid - 1 ? 'flat' : first(cell, true),
    col === 0 ? 'flat' : second(cell - 1, false),
  ];
}

/** A piece's sides as it was cut: clockwise from the top, before any turn. */
export function shapeOf(s: PicturePuzzleState, id: number): Shape {
  const p = s.pieces[id]!;
  return cutOf(s.cuts[p.picture]!, s.grid, p.cell);
}

/** Hikers in pairs, in line order. */
export const pairsOf = (order: readonly string[]): string[][] =>
  Array.from({ length: Math.ceil(order.length / 2) }, (_, i) => order.slice(i * 2, i * 2 + 2));

/** The hikers playing this round. */
export const playing = (s: PicturePuzzleState): string[] => s.rounds[s.round] ?? [];

function startRound(s: PicturePuzzleState, round: number): PicturePuzzleState {
  const who = s.rounds[round];
  // No more pairs: it's over, still showing the last round.
  if (!who) return { ...s, phase: 'over' };
  const rng = [...s.rng] as RngState;
  const cells = s.grid * s.grid;
  const pieces: Piece[] = who.flatMap((_, picture) =>
    Array.from({ length: cells }, (_, cell) => ({ picture, cell })),
  );
  const pileCount = P.tiers[s.tier].piles;
  const piles: number[][] = Array.from({ length: pileCount }, () => []);
  // CORNERS: each picture's four corner pieces start in their spots, locked.
  const g = s.grid;
  const cornerCells = new Set([0, g - 1, g * (g - 1), g * g - 1]);
  const placed = (id: number) => s.corners && cornerCells.has(pieces[id]!.cell);
  shuffle(
    rng,
    pieces.map((_, id) => id).filter((id) => !placed(id)),
  ).forEach((id, k) => piles[k % pileCount]!.push(id));
  const grids: (number | null)[][] = who.map(() => Array.from({ length: cells }, () => null));
  pieces.forEach((p, id) => {
    if (placed(id)) grids[p.picture]![p.cell] = id;
  });
  const cuts = who.map(() => int(rng, 0, 2 ** 31 - 1));
  const turned = pieces.map((_, id) => (s.turns && !placed(id) ? int(rng, 0, 3) : 0));
  return {
    ...s,
    rng,
    round,
    pieces,
    cuts,
    turned,
    piles,
    grids,
    locked: pieces.map((_, id) => placed(id)),
    done: who.map(() => false),
    timeSec: s.secPerPiece * pieces.length + s.extraSec,
    timeLeft: s.secPerPiece * pieces.length + s.extraSec,
    elapsed: 0,
    bonused: pieces.map((_, id) => placed(id)),
    bonusNote: undefined,
    phase: 'play',
    ...(s.online ? { online: { ...s.online, hands: {}, rest: BETWEEN_SEC } } : {}),
  };
}

export function newPicturePuzzle(
  options: PicturePuzzleOptions,
  order: readonly string[],
  seed: number,
): PicturePuzzleState {
  const rng = seedRng(seed);
  const t = P.tiers[options.tier];
  const shuffled = shuffle(rng, P.pictures);
  // A picked photo goes first; the rest stay shuffled.
  const first = options.picture && isPictureName(options.picture) ? options.picture : undefined;
  const names = first ? [first, ...shuffled.filter((n) => n !== first)] : shuffled;
  const base: PicturePuzzleState = {
    tier: options.tier,
    grid: isGrid(options.grid) ? options.grid : t.grid,
    turns: typeof options.turns === 'boolean' ? options.turns : t.turns,
    secPerPiece: typeof options.secPerPiece === 'number' ? options.secPerPiece : t.secPerPiece,
    extraSec: options.extraSec ?? 0,
    corners: !!options.corners,
    rightSpotSec: typeof options.rightSpotSec === 'number' ? options.rightSpotSec : t.rightSpotSec,
    order: [...order],
    rounds: pairsOf(order),
    round: 0,
    pictureOf: Object.fromEntries(order.map((id, i) => [id, names[i % names.length]!])),
    pieces: [],
    cuts: [],
    turned: [],
    piles: [],
    grids: [],
    locked: [],
    done: [],
    timeSec: 0,
    timeLeft: 0,
    elapsed: 0,
    bonused: [],
    results: {},
    phase: 'play',
    ...(options.seats ? { online: { seats: seatsIn(options.seats), hands: {}, rest: 0 } } : {}),
    rng,
  };
  return startRound(base, 0);
}

/** Online: whether someone has picked a piece up and moved it, so it isn't where it lay. */
export function carried(s: PicturePuzzleState, id: number): boolean {
  const seat = s.online ? holderOf(s.online.hands, id) : null;
  return seat !== null && s.online!.hands[seat]!.at !== null;
}

/** A pile as it lies: without the pieces being carried. */
export const pileNow = (s: PicturePuzzleState, pile: number): readonly number[] => {
  const all = s.piles[pile] ?? [];
  return s.online ? all.filter((id) => !carried(s, id)) : all;
};

/** The piece at a spot: a pile's top piece, or what's in a cell. */
export function pieceAt(s: PicturePuzzleState, spot: Spot): number | null {
  if (spot.kind === 'pile') return pileNow(s, spot.pile).at(-1) ?? null;
  return s.grids[spot.picture]?.[spot.cell] ?? null;
}

/** Where a piece lies: its pile, or its cell. */
export function spotOf(s: PicturePuzzleState, id: number): Spot | null {
  const pile = s.piles.findIndex((p) => p.includes(id));
  if (pile >= 0) return { kind: 'pile', pile };
  for (const [picture, g] of s.grids.entries()) {
    const cell = g.indexOf(id);
    if (cell >= 0) return { kind: 'cell', picture, cell };
  }
  return null;
}

/** Whether a piece is in its right spot here: its own cell, and upright. */
const inOwnSpot = (s: PicturePuzzleState, id: number, picture: number, cell: number) =>
  s.pieces[id]!.picture === picture && s.pieces[id]!.cell === cell && s.turned[id] === 0;

/** Whether a picture's every cell holds its own piece, upright. */
export const complete = (s: PicturePuzzleState, picture: number): boolean =>
  (s.grids[picture] ?? []).every((id, cell) => id !== null && inOwnSpot(s, id, picture, cell));

/**
 * Moves a piece from one spot to another (see the file's notes). Anything
 * that isn't allowed (a locked piece, an empty spot, a pile to a pile)
 * changes nothing.
 */
export function move(s: PicturePuzzleState, from: Spot, to: Spot): PicturePuzzleState {
  return moveId(s, pieceAt(s, from), from, to);
}

/** `move`, for a piece that may lie under others in its pile (online, one that was picked up). */
function moveId(
  s: PicturePuzzleState,
  id: number | null,
  from: Spot,
  to: Spot,
): PicturePuzzleState {
  if (s.phase !== 'play') return s;
  if (id === null || s.locked[id]) return s;
  if (from.kind === 'pile' && to.kind === 'pile') return s;
  if (
    from.kind === 'cell' &&
    to.kind === 'cell' &&
    from.picture === to.picture &&
    from.cell === to.cell
  )
    return lands(s, id);
  const piles = s.piles.map((p) => [...p]);
  const grids = s.grids.map((g) => [...g]);
  if (to.kind === 'cell') {
    const there = grids[to.picture]?.[to.cell];
    if (there === undefined || (there !== null && s.locked[there])) return s;
    if (there !== null && s.online && holderOf(s.online.hands, there) !== null) return s;
    // Take it from where it was.
    if (from.kind === 'pile') piles[from.pile] = piles[from.pile]!.filter((p) => p !== id);
    else grids[from.picture]![from.cell] = null;
    // Whatever was there goes where it came from (the top of the pile, or the other cell).
    if (there !== null) {
      if (from.kind === 'pile') piles[from.pile]!.push(there);
      else grids[from.picture]![from.cell] = there;
    }
    grids[to.picture]![to.cell] = id;
  } else {
    if (!piles[to.pile] || from.kind !== 'cell') return s;
    grids[from.picture]![from.cell] = null;
    piles[to.pile]!.push(id);
  }
  return settle({ ...s, piles, grids });
}

/**
 * Gives the right-spot bonus to every piece in its own spot for the first
 * time, locks what's right (Tier I: single pieces; any tier: finished
 * pictures) and ends the round when both are done.
 */
function settle(s0: PicturePuzzleState): PicturePuzzleState {
  let s = s0;
  const bonused = [...s.bonused];
  s.grids.forEach((g, picture) =>
    g.forEach((id, cell) => {
      if (id === null || bonused[id] || !inOwnSpot(s, id, picture, cell)) return;
      bonused[id] = true;
      if (s.rightSpotSec > 0) {
        s = {
          ...s,
          timeLeft: s.timeLeft + s.rightSpotSec,
          bonusNote: { sec: s.rightSpotSec, picture, cell, at: s.elapsed },
        };
      }
    }),
  );
  s = { ...s, bonused };
  const locked = [...s.locked];
  if (s.tier <= P.lockCorrectUpTo) {
    s.grids.forEach((g, picture) =>
      g.forEach((id, cell) => {
        if (id !== null && inOwnSpot(s, id, picture, cell)) locked[id] = true;
      }),
    );
  }
  const done = s.grids.map((_, p) => s.done[p] || complete(s, p));
  const results = { ...s.results };
  done.forEach((d, p) => {
    if (!d) return;
    for (const id of s.grids[p]!) if (id !== null) locked[id] = true;
    results[playing(s)[p]!] = 'passed';
  });
  const finished = done.every(Boolean);
  return {
    ...s,
    locked,
    done,
    results,
    phase: finished ? 'between' : s.phase,
    ...letGo(s, (id) => finished || !!locked[id]),
  };
}

/**
 * A piece put back where it lay. One turned while it was in hand counts now,
 * if that made it right; nothing else changes.
 */
export function lands(s: PicturePuzzleState, id: number): PicturePuzzleState {
  const at = spotOf(s, id);
  return at?.kind === 'cell' && !s.locked[id] && inOwnSpot(s, id, at.picture, at.cell)
    ? settle(s)
    : s;
}

/**
 * Turns a piece a quarter clockwise (94, section 3.3): a pile's top piece, one
 * in a cell, or the one in a player's hand (`inHand`), which counts only once
 * it's put down. A locked piece, or one under others, doesn't turn.
 */
export function turn(s: PicturePuzzleState, id: number, inHand = false): PicturePuzzleState {
  if (s.phase !== 'play' || !s.turns || !s.pieces[id] || s.locked[id]) return s;
  const at = spotOf(s, id);
  if (!at || (pieceAt(s, at) !== id && !carried(s, id))) return s;
  const next = { ...s, turned: s.turned.map((t, k) => (k === id ? (t + 1) % 4 : t)) };
  return inHand ? next : lands(next, id);
}

/** Online: takes these pieces out of everyone's hands (a finished picture's go back in it). */
function letGo(
  s: PicturePuzzleState,
  which: (id: number) => boolean,
): Pick<PicturePuzzleState, 'online'> {
  if (!s.online) return {};
  const kept = Object.entries(s.online.hands).filter(([, h]) => !which(h.id));
  return { online: { ...s.online, hands: Object.fromEntries(kept) } };
}

/** Time passes on the round's clock; when it runs out, unfinished pictures fail. */
export function tick(s: PicturePuzzleState, dt: number): PicturePuzzleState {
  if (s.phase !== 'play') return s;
  const next = { ...s, timeLeft: Math.max(0, s.timeLeft - dt), elapsed: s.elapsed + dt };
  return next.timeLeft <= 0 ? timeUp(next) : next;
}

/** The round's clock ran out: unfinished pictures fail. */
export function timeUp(s: PicturePuzzleState): PicturePuzzleState {
  if (s.phase !== 'play') return s;
  const results = { ...s.results };
  playing(s).forEach((id, p) => {
    if (!s.done[p]) results[id] = 'failed';
  });
  return { ...s, results, phase: 'between', ...letGo(s, () => true) };
}

/** On to the next pair, or the end. */
export const nextRound = (s: PicturePuzzleState): PicturePuzzleState =>
  s.phase === 'between' ? startRound(s, s.round + 1) : s;

/** Online: the piece in a player's hand. */
export const handOf = (s: PicturePuzzleState, seat: number): HeldPiece | null =>
  s.online?.hands[seat] ?? null;

/** Whether a player can pick a piece up: it's loose, where it can be reached, and in nobody else's hand. */
export function canGrab(s: PicturePuzzleState, id: number, seat: number): boolean {
  if (s.phase !== 'play' || !s.online?.seats.includes(seat) || !s.pieces[id]) return false;
  if (s.locked[id] || heldByOther(s.online.hands, id, seat)) return false;
  const spot = spotOf(s, id);
  return !!spot && (pieceAt(s, spot) === id || carried(s, id));
}

/**
 * What a player does online (88, section 6): picks a piece up (letting go of
 * any other), moves it (its middle), and puts it down (`to` null: back where
 * it was). Turning one works on any loose piece that's in nobody else's hand.
 */
export type PicturePuzzleAct =
  | { k: 'grab'; id: number }
  | { k: 'move'; id: number; x: number; y: number }
  | { k: 'put'; id: number; to: Spot | null }
  | { k: 'turn'; id: number };

function act(s: PicturePuzzleState, a: PicturePuzzleAct, seat: number): PicturePuzzleState {
  if (!s.online) return s;
  const holds = (h: HeldPiece | null): PicturePuzzleState => ({
    ...s,
    online: { ...s.online!, hands: withHand(s.online!.hands, seat, h) },
  });
  if (a.k === 'grab') return canGrab(s, a.id, seat) ? holds({ id: a.id, at: null }) : s;
  if (a.k === 'turn') return canGrab(s, a.id, seat) ? turn(s, a.id, carried(s, a.id)) : s;
  // A late one never moves the next piece.
  if (handOf(s, seat)?.id !== a.id) return s;
  if (a.k === 'move') return holds({ id: a.id, at: { x: a.x, y: a.y } });
  const from = spotOf(s, a.id);
  const free = holds(null);
  return a.to && from ? moveId(free, a.id, from, a.to) : lands(free, a.id);
}

/** Online: the round's clock, and the pause before the next pair. */
function goOn(s: PicturePuzzleState, dt: number): PicturePuzzleState {
  if (s.phase !== 'between' || !s.online) return tick(s, dt);
  const rest = s.online.rest - dt;
  return rest > 0 ? { ...s, online: { ...s.online, rest } } : nextRound(s);
}

export const PICTURE_PUZZLE_RULES: SharedRules<PicturePuzzleState, PicturePuzzleAct> = {
  sec: 1 / 60,
  step: goOn,
  act,
  over: (s) => s.phase === 'over',
};

export function result(s: PicturePuzzleState): MinigameResult {
  return passFailResult(s.order, (id) => s.results[id] === 'passed');
}
