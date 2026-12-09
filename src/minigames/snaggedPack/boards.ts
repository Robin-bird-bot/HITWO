/**
 * Snagged Pack's boards (docs/design/30-quick-minigames.md, section 4,
 * "Making boards"; Claude's idea): a random path that visits every cell once
 * (a snake, randomly reshaped), cut into pieces, one per color. Each piece's
 * two ends are a pair of sockets, so every board has an answer. Boards where
 * a pair sits right next to each other, or a piece is shorter than [3]
 * cells, are thrown away.
 *
 * The harder rules (Dec 8, 57-minigame-changes.md, section 9.2) are placed
 * from the answer, so the answer always meets them:
 * - **Rings** (marked spots) on any piece's middle cells; **diamonds**
 *   (colored spots) on their own color's piece. Never on a socket.
 * - **MAX** on the pair whose answer is closest to straight (fewest cells
 *   more than its sockets' distance), **MIN** on the one that winds the
 *   furthest round. Their number is the answer's own length.
 * - **A SACK** takes a pair away, with its spots and tags: its cells go to
 *   the piece next to it along the snake, so the answer still fills every
 *   cell.
 *
 * Pure and seeded. Cells are numbered row by row: y * size + x.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';

const SP = BALANCE.minigames.snaggedPack;

export interface Pair {
  /** Its color (0, 1, 2…: the screen picks the colors). */
  color: number;
  a: number;
  b: number;
  /** The answer: the piece of the snake from a to b. */
  path: readonly number[];
  /** A MAX or MIN tag: the most or fewest cells its rope may cover, its sockets included (the answer's length). */
  max?: number;
  min?: number;
}

/** A spot in a cell: a ring (some rope, any color, must go through it) or a diamond (its color's rope must). */
export interface Spot {
  cell: number;
  /** null for a ring; a pair's color for a diamond. */
  color: number | null;
}

export interface Board {
  size: number;
  pairs: readonly Pair[];
  spots: readonly Spot[];
}

/** A board's rules: how many rings, diamonds, MAX and MIN tags, and pairs a SACK takes away. */
export interface BoardRules {
  rings?: number;
  diamonds?: number;
  max?: number;
  min?: number;
  sacked?: number;
}

export const xy = (size: number, cell: number) => ({ x: cell % size, y: Math.floor(cell / size) });

/** The cells next to one (up, down, left, right) on the board. */
export function neighbors(size: number, cell: number): number[] {
  const { x, y } = xy(size, cell);
  const out: number[] = [];
  if (y > 0) out.push(cell - size);
  if (y < size - 1) out.push(cell + size);
  if (x > 0) out.push(cell - 1);
  if (x < size - 1) out.push(cell + 1);
  return out;
}

export const nextTo = (size: number, a: number, b: number): boolean =>
  neighbors(size, a).includes(b);

const randInt = (rng: RngState, n: number) => Math.min(n - 1, Math.floor(nextFloat(rng) * n));

/**
 * A random path through every cell: a snake (row by row, back and forth),
 * reshaped many times by "backbites": an end joins a cell next to it, and the
 * stretch after that cell turns around.
 */
export function randomSnake(size: number, rng: RngState): number[] {
  let path: number[] = [];
  for (let y = 0; y < size; y++)
    for (let k = 0; k < size; k++) path.push(y * size + (y % 2 === 0 ? k : size - 1 - k));
  const moves = SP.reshapes * size * size;
  for (let m = 0; m < moves; m++) {
    if (nextFloat(rng) < 0.5) path.reverse();
    const end = path[path.length - 1]!;
    const near = neighbors(size, end).filter((c) => c !== path[path.length - 2]);
    const pick = near[randInt(rng, near.length)];
    if (pick === undefined) continue;
    const at = path.indexOf(pick);
    path = [...path.slice(0, at + 1), ...path.slice(at + 1).reverse()];
  }
  return path;
}

/** Cuts the snake into `pairs` pieces, each at least [3] long; null when the cuts don't work out. */
function cut(path: readonly number[], pairs: number, rng: RngState): number[][] | null {
  const n = path.length;
  const spare = n - pairs * SP.shortest;
  if (spare < 0) return null;
  // Each piece gets the shortest, and the spare cells go out at random.
  const lengths = Array.from({ length: pairs }, () => SP.shortest);
  for (let k = 0; k < spare; k++) lengths[randInt(rng, pairs)]! += 1;
  const pieces: number[][] = [];
  let at = 0;
  for (const len of lengths) {
    pieces.push(path.slice(at, at + len));
    at += len;
  }
  return pieces;
}

/** A piece of the snake while a board is made, with the rules on it. */
interface Piece {
  path: number[];
  rings: number[];
  diamonds: number[];
  tag: 'max' | 'min' | null;
}

function shuffled<T>(items: readonly T[], rng: RngState): T[] {
  const out = [...items];
  for (let c = out.length - 1; c > 0; c--) {
    const j = randInt(rng, c + 1);
    [out[c], out[j]] = [out[j]!, out[c]!];
  }
  return out;
}

/** How many cells longer than the shortest way between its ends a piece is. */
function slack(size: number, path: readonly number[]): number {
  const a = xy(size, path[0]!);
  const b = xy(size, path[path.length - 1]!);
  return path.length - (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + 1);
}

/** The spots and tags, from the answer. */
function placeRules(size: number, paths: number[][], rules: BoardRules, rng: RngState): Piece[] {
  const pieces: Piece[] = paths.map((path) => ({ path, rings: [], diamonds: [], tag: null }));
  const used = new Set<number>();
  const middle = (p: Piece) => p.path.slice(1, -1).filter((c) => !used.has(c));
  // Diamonds: each on a different piece, on that piece's middle cells.
  let left = rules.diamonds ?? 0;
  if (left > 0)
    for (const p of shuffled(pieces, rng)) {
      if (left <= 0) break;
      const free = middle(p);
      if (!free.length) continue;
      const cell = free[randInt(rng, free.length)]!;
      p.diamonds.push(cell);
      used.add(cell);
      left--;
    }
  // Rings: on any piece's middle cells.
  for (let n = 0; n < (rules.rings ?? 0); n++) {
    const free = pieces.flatMap((p) => middle(p).map((cell) => ({ p, cell })));
    if (!free.length) break;
    const { p, cell } = free[randInt(rng, free.length)]!;
    p.rings.push(cell);
    used.add(cell);
  }
  // MAX on the straightest, MIN on the most winding (ties at random).
  const max = rules.max ?? 0;
  const min = rules.min ?? 0;
  if (max + min > 0) {
    const bySlack = shuffled(pieces, rng).sort((x, y) => slack(size, x.path) - slack(size, y.path));
    for (const p of bySlack.slice(0, max)) p.tag = 'max';
    const untagged = bySlack.filter((x) => x.tag === null);
    for (const p of min > 0 ? untagged.slice(-min) : []) p.tag = 'min';
  }
  return pieces;
}

/**
 * A SACK: a piece goes, with its spots and tags; its cells join the piece
 * next to it along the snake (whose tag, if any, follows its new length).
 * Null when no piece can go without leaving a pair side by side.
 */
function sack(size: number, pieces0: Piece[], rng: RngState): Piece[] | null {
  for (const k of shuffled([...pieces0.keys()], rng)) {
    for (const j of [k - 1, k + 1]) {
      const near = pieces0[j];
      const gone = pieces0[k]!;
      if (!near) continue;
      const path = j < k ? [...near.path, ...gone.path] : [...gone.path, ...near.path];
      if (nextTo(size, path[0]!, path[path.length - 1]!)) continue;
      const pieces = [...pieces0];
      pieces[j] = { ...near, path };
      pieces.splice(k, 1);
      return pieces;
    }
  }
  return null;
}

/**
 * A board with a pair per color, an answer, no pair side by side, and no
 * piece shorter than [3]; with its rules (spots and tags) placed from the
 * answer, and the pairs a SACK took away gone.
 */
export function makeBoard(
  size: number,
  pairs: number,
  rng: RngState,
  rules: BoardRules = {},
): Board {
  const sacked = Math.max(0, rules.sacked ?? 0);
  for (let tries = 0; tries < 200; tries++) {
    const snake = randomSnake(size, rng);
    for (let k = 0; k < 20; k++) {
      const paths = cut(snake, pairs + sacked, rng);
      if (!paths) break;
      if (paths.some((p) => nextTo(size, p[0]!, p[p.length - 1]!))) continue;
      let pieces: Piece[] | null = placeRules(size, paths, rules, rng);
      for (let n = 0; n < sacked && pieces; n++) pieces = sack(size, pieces, rng);
      if (!pieces) continue;
      // Colors in a random order, so the answer isn't in color order.
      const colors = shuffled([...pieces.keys()], rng);
      const spots: Spot[] = pieces.flatMap((p, i) => [
        ...p.rings.map((cell) => ({ cell, color: null })),
        ...p.diamonds.map((cell) => ({ cell, color: colors[i]! })),
      ]);
      return {
        size,
        pairs: pieces
          .map((p, i) => ({
            color: colors[i]!,
            a: p.path[0]!,
            b: p.path[p.path.length - 1]!,
            path: p.path,
            ...(p.tag ? { [p.tag]: p.path.length } : {}),
          }))
          .sort((x, y) => x.color - y.color),
        spots: spots.sort((x, y) => x.cell - y.cell),
      };
    }
  }
  throw new Error(`No ${size} × ${size} board with ${pairs} pairs`);
}
