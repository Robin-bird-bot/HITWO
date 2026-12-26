/**
 * A puzzle box and how things slide in it (98-new-games.md, section 3.1).
 *
 * Everything loose slides at once, a square a step, till nothing can move.
 * What's nearest the side it's sliding toward goes first, so a row of them
 * stacks up against the wall. Pure: the game steps it a square at a time, and
 * the solver a whole tilt at a time.
 */
import type { TumblePuzzle } from './puzzles';

/** Up, right, down, left. */
export type Way = 0 | 1 | 2 | 3;
export const WAYS: readonly Way[] = [0, 1, 2, 3];
export const DX = [0, 1, 0, -1] as const;
export const DY = [-1, 0, 1, 0] as const;
/** An answer's letters, by way. */
export const LETTERS = 'urdl';

export type MoverKind = 'hiker' | 'crate' | 'bear';

/** What stays put. Squares are numbered along the rows, from 0. */
export interface Room {
  /** Squares a side, inside the walls. */
  n: number;
  walls: readonly number[];
  thorns: readonly number[];
  hatch: number;
  acorns: readonly number[];
  ledges: readonly number[];
  /** The hikers in line order, then crates, then bears. */
  kinds: readonly MoverKind[];
}

/** What changes as it's tilted. */
export interface Box {
  /** Each mover's square, or −1 once a hiker has dropped through the hatch. */
  at: readonly number[];
  /** Whether each acorn is still there, and each ledge. */
  acorns: readonly boolean[];
  ledges: readonly boolean[];
}

export const OUT = -1;

/** What sends the box back to its start: a hiker pricked, or a bear bumping into one. */
export interface Oops {
  kind: 'thorns' | 'bear';
  /** The hiker (their place in line). */
  who: number;
}

export interface Step {
  box: Box;
  /** What a ledge has stopped: it stays put for the rest of the tilt. */
  held: readonly number[];
  /** Something moved, so there's another step. */
  on: boolean;
  /** Anything happened at all: something moved, or a ledge gave way. */
  any: boolean;
  oops: Oops | null;
}

export function parseBox(p: TumblePuzzle): { room: Room; box: Box } {
  const find = (chars: string) =>
    [...p.rows.join('')].flatMap((ch, i) => (chars.includes(ch) ? [i] : []));
  const hikers = ['1', '2', '3', '4'].flatMap(find);
  const [crates, bears, acorns, ledges] = [find('C'), find('B'), find('o'), find('=')];
  return {
    room: {
      n: p.rows.length,
      walls: find('#'),
      thorns: find('x'),
      hatch: find('H')[0]!,
      acorns,
      ledges,
      kinds: [
        ...hikers.map(() => 'hiker' as const),
        ...crates.map(() => 'crate' as const),
        ...bears.map(() => 'bear' as const),
      ],
    },
    box: {
      at: [...hikers, ...crates, ...bears],
      acorns: acorns.map(() => true),
      ledges: ledges.map(() => true),
    },
  };
}

/** The hatch is open: every acorn has been picked up. */
export const isOpen = (box: Box): boolean => box.acorns.every((there) => !there);
/** Every hiker has dropped through. */
export const allOut = (room: Room, box: Box): boolean =>
  room.kinds.every((kind, i) => kind !== 'hiker' || box.at[i] === OUT);

/** Everything loose slides one square that way, if it can. */
export function slideStep(room: Room, box: Box, way: Way, held: readonly number[]): Step {
  const { n, kinds } = room;
  const at = [...box.at];
  let { acorns, ledges } = box;
  let stay = held;
  let on = false;
  let any = false;
  const near = (x: number) => DX[way] * (x % n) + DY[way] * Math.floor(x / n);
  const line = at.flatMap((x, i) => (x === OUT ? [] : [i]));
  line.sort((a, b) => near(at[b]!) - near(at[a]!));
  const done = (oops: Oops | null): Step => ({
    box: { at, acorns, ledges },
    held: stay,
    on: on && !oops,
    any,
    oops,
  });
  for (const i of line) {
    if (stay.includes(i)) continue;
    const from = at[i]!;
    const c = (from % n) + DX[way];
    const r = Math.floor(from / n) + DY[way];
    if (c < 0 || c >= n || r < 0 || r >= n) continue;
    const to = r * n + c;
    if (room.walls.includes(to)) continue;
    const hiker = kinds[i] === 'hiker';
    if (room.thorns.includes(to)) {
      if (hiker) return done({ kind: 'thorns', who: i });
      continue;
    }
    const ledge = room.ledges.indexOf(to);
    if (ledge >= 0 && ledges[ledge]) {
      // It stops the first thing that slides into it, then it's gone.
      ledges = ledges.map((there, k) => there && k !== ledge);
      stay = [...stay, i];
      any = true;
      continue;
    }
    const other = at.indexOf(to);
    if (other >= 0) {
      const pair = [kinds[i], kinds[other]];
      if (pair.includes('hiker') && pair.includes('bear'))
        return done({ kind: 'bear', who: hiker ? i : other });
      continue;
    }
    at[i] = to;
    on = any = true;
    const acorn = hiker ? room.acorns.indexOf(to) : -1;
    if (acorn >= 0 && acorns[acorn]) acorns = acorns.map((there, k) => there && k !== acorn);
  }
  if (acorns.every((there) => !there))
    kinds.forEach((kind, i) => {
      if (kind !== 'hiker' || at[i] !== room.hatch) return;
      at[i] = OUT;
      // What was behind them can slide on.
      on = any = true;
    });
  return done(null);
}

/** A whole tilt: the box after it, the same box if nothing could move, or null for one that starts it over. */
export function tilted(room: Room, box: Box, way: Way): Box | null {
  let now = box;
  let held: readonly number[] = [];
  let any = false;
  for (;;) {
    const step = slideStep(room, now, way, held);
    if (step.oops) return null;
    any ||= step.any;
    if (!step.on) return any ? step.box : box;
    ({ box: now, held } = step);
  }
}

/** The quickest way out from here, as ways to tilt; null if there's none within `most` boxes looked at. */
export function wayOut(room: Room, start: Box, most = 40000): Way[] | null {
  const keyOf = (b: Box) =>
    `${b.at.join()}|${b.acorns.map(Number).join('')}|${b.ledges.map(Number).join('')}`;
  const seen = new Set([keyOf(start)]);
  let front: { box: Box; ways: Way[] }[] = [{ box: start, ways: [] }];
  while (front.length && seen.size < most) {
    const next: typeof front = [];
    for (const { box, ways } of front)
      for (const way of WAYS) {
        const to = tilted(room, box, way);
        if (!to || to === box) continue;
        const key = keyOf(to);
        if (seen.has(key)) continue;
        seen.add(key);
        if (allOut(room, to)) return [...ways, way];
        next.push({ box: to, ways: [...ways, way] });
      }
    front = next;
  }
  return null;
}
