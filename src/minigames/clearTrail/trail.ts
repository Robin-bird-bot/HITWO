/**
 * Clear the Trail's ground and pieces (98-new-games.md, section 5.1): what
 * can be pushed where. Squares count across and down from the top left of a
 * wall that goes round the trail. Pure.
 */
import { STEP, type Spot, type Way } from '../coopGames/walk';
import type { TrailPuzzle } from './puzzles';

/** What never moves. The wall's one gap is the way out. */
export interface Trail {
  /** With the wall round it. */
  w: number;
  h: number;
  /** Row after row: `#` rock, `.` ground, `~` creek, `o` a hole, `O` the big hole. */
  cells: string;
  exit: Spot;
  start: Spot;
  /** Where the water's two squares start, for each creek. */
  creeks: readonly number[];
  /** Logs slide sideways too (Tiers I to III). */
  sideways: boolean;
}

export type Kind = 'boulder' | 'log' | 'big';
export interface Piece extends Spot {
  kind: Kind;
  /** Where it came from, and when it set off: it slides with whoever pushes it. */
  fx: number;
  fy: number;
  at: number;
  /** In its hole, or a bridge. */
  done: boolean;
}

/** How many squares across and down. */
const SIZE: Readonly<Record<Kind, readonly [number, number]>> = {
  boulder: [1, 1],
  log: [2, 1],
  big: [2, 2],
};
export const squaresOf = (p: Pick<Piece, 'kind' | 'x' | 'y'>): Spot[] => {
  const [w, h] = SIZE[p.kind];
  return Array.from({ length: w * h }, (_, i) => ({
    x: p.x + (i % w),
    y: p.y + Math.floor(i / w),
  }));
};
const on = (p: Pick<Piece, 'kind' | 'x' | 'y'>, x: number, y: number): boolean => {
  const [w, h] = SIZE[p.kind];
  return x >= p.x && x < p.x + w && y >= p.y && y < p.y + h;
};

export function parseTrail(p: TrailPuzzle, sideways: boolean): { trail: Trail; pieces: Piece[] } {
  const w = p.rows[0]!.length + 2;
  const wall = '#'.repeat(w);
  const rows = [wall, ...p.rows.map((r) => `#${r}#`), wall];
  const pieces: Piece[] = [];
  let start: Spot = { x: 1, y: 1 };
  const put = (kind: Kind, x: number, y: number) =>
    pieces.push({ kind, x, y, fx: x, fy: y, at: -9, done: false });
  rows.forEach((row, y) => {
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '@') start = { x, y };
      else if (ch === '*') put('boulder', x, y);
      else if (ch === '=') put('log', x++, y);
      else if (ch === 'B' && row[x - 1] !== 'B' && rows[y - 1]![x] !== 'B') put('big', x, y);
    }
  });
  const creeks = [...rows[1]!].flatMap((ch, x) =>
    ch === '~' && rows[1]![x - 1] !== '~' ? [x] : [],
  );
  return {
    trail: {
      w,
      h: rows.length,
      cells: rows.join('').replace(/[^#~oO]/g, '.'),
      exit: { x: w - 1, y: p.exit + 1 },
      start,
      creeks,
      sideways,
    },
    pieces,
  };
}

export const cellAt = (t: Trail, x: number, y: number): string =>
  x < 0 || y < 0 || x >= t.w || y >= t.h ? '#' : t.cells[y * t.w + x]!;
/** The piece standing there. (One in its hole, or a bridge, is ground.) */
export const pieceAt = (pieces: readonly Piece[], x: number, y: number): number =>
  pieces.findIndex((p) => !p.done && on(p, x, y));
/** What's underfoot, whatever stands on it: holes that are filled and creeks that are bridged are ground. */
export function groundAt(t: Trail, pieces: readonly Piece[], x: number, y: number): string {
  const cell = cellAt(t, x, y);
  return cell === '.' || cell === '#' || !pieces.some((p) => p.done && on(p, x, y)) ? cell : '.';
}

/** How many there are to put in place: every hole, and every creek. */
export const placesOf = (t: Trail, pieces: readonly Piece[]): number =>
  pieces.filter((p) => p.kind !== 'log').length + t.creeks.length;
export const inPlace = (pieces: readonly Piece[]): number => pieces.filter((p) => p.done).length;
export const allIn = (t: Trail, pieces: readonly Piece[]): boolean =>
  inPlace(pieces) === placesOf(t, pieces);

/** Somebody could walk there, with no pushing. (The way out opens once everything's in place.) */
export function isClear(t: Trail, pieces: readonly Piece[], x: number, y: number): boolean {
  if (x === t.exit.x && y === t.exit.y) return allIn(t, pieces);
  return groundAt(t, pieces, x, y) === '.' && pieceAt(pieces, x, y) < 0;
}

/** Where a piece goes if it's pushed, or null if it won't. `stood`: a hiker's there. */
export function pushed(
  t: Trail,
  pieces: readonly Piece[],
  i: number,
  way: Way,
  stood: (x: number, y: number) => boolean = () => false,
): Piece | null {
  const p = pieces[i]!;
  const [dx, dy] = STEP[way]!;
  if (p.kind === 'log' && dy && !t.sideways) return null;
  const to = { ...p, x: p.x + dx, y: p.y + dy, fx: p.x, fy: p.y };
  const next = squaresOf(to).filter((c) => !on(p, c.x, c.y));
  if (next.some((c) => pieceAt(pieces, c.x, c.y) >= 0 || stood(c.x, c.y))) return null;
  const under = next.map((c) => groundAt(t, pieces, c.x, c.y));
  const all = (cell: string) => under.every((u) => u === cell);
  if (p.kind === 'boulder') {
    if (all('o')) return { ...to, done: true };
    return all('.') ? to : null;
  }
  if (p.kind === 'log') {
    // Only straight across the water, and never half onto it from the side.
    if (!all('.') && !(dx && all('~'))) return null;
    return { ...to, done: squaresOf(to).every((c) => groundAt(t, pieces, c.x, c.y) === '~') };
  }
  // The big one goes over its hole squarely, and drops when it's all the way there.
  if (!all('.') && !all('O')) return null;
  return { ...to, done: squaresOf(to).every((c) => cellAt(t, c.x, c.y) === 'O') };
}

/** The two squares the big boulder's pushed from. */
export function bigSide(p: Spot, way: Way): [Spot, Spot] {
  const { x, y } = p;
  const sides: readonly [Spot, Spot][] = [
    [
      { x, y: y + 2 },
      { x: x + 1, y: y + 2 },
    ],
    [
      { x: x - 1, y },
      { x: x - 1, y: y + 1 },
    ],
    [
      { x, y: y - 1 },
      { x: x + 1, y: y - 1 },
    ],
    [
      { x: x + 2, y },
      { x: x + 2, y: y + 1 },
    ],
  ];
  return sides[way]!;
}

/** The ways from one square to another without pushing anything (null: there's no way). */
export function pathTo(
  t: Trail,
  pieces: readonly Piece[],
  from: Spot,
  to: Spot,
  shut: (x: number, y: number) => boolean = () => false,
): Way[] | null {
  const key = (s: Spot) => s.y * t.w + s.x;
  const back = new Map<number, { from: number; way: Way } | null>([[key(from), null]]);
  const queue: Spot[] = [from];
  for (const q of queue) {
    if (q.x === to.x && q.y === to.y) break;
    STEP.forEach(([dx, dy], way) => {
      const n = { x: q.x + dx, y: q.y + dy };
      if (back.has(key(n)) || !isClear(t, pieces, n.x, n.y) || shut(n.x, n.y)) return;
      back.set(key(n), { from: key(q), way: way as Way });
      queue.push(n);
    });
  }
  if (!back.has(key(to))) return null;
  const out: Way[] = [];
  for (let at = back.get(key(to)); at; at = back.get(at.from)) out.push(at.way);
  return out.reverse();
}

/** Where a line of hikers stands at the start: the first on the start, each next to the one before. */
export function lineAt(t: Trail, pieces: readonly Piece[], n: number): Spot[] {
  const grow = (line: Spot[]): Spot[] | null => {
    if (line.length === n) return line;
    const { x, y } = line.at(-1)!;
    for (const [dx, dy] of STEP) {
      const s = { x: x + dx, y: y + dy };
      if (!isClear(t, pieces, s.x, s.y) || line.some((l) => l.x === s.x && l.y === s.y)) continue;
      const all = grow([...line, s]);
      if (all) return all;
    }
    return null;
  };
  return grow([t.start]) ?? Array.from({ length: n }, () => t.start);
}
