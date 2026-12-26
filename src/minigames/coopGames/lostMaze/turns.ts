/**
 * Everyone's screen is turned a different way (97-co-op-changes.md, section
 * 9): the maze itself never moves, and only what a screen draws, hears and
 * steers by goes through here. A turn is in quarters, clockwise. Pure.
 */
import { shuffle } from '../../../engine/rng';
import type { RngState } from '../../../engine/types';
import type { Spot, Way } from '../walk';
import type { Garden } from './garden';

export type Turn = 0 | 1 | 2 | 3;

/** Player 1 sees the maze as it is; the others each see it turned, a different way each. */
export const turnsFor = (players: number, rng: RngState): Turn[] => [
  0,
  ...shuffle(rng, [1, 2, 3] as const).slice(0, players - 1),
];

type Size = Pick<Garden, 'w' | 'h'>;
/** A spot in the maze (in tiles), as this screen shows it. */
export function turnSpot({ w, h }: Size, p: Spot, turn: Turn): Spot {
  const { x, y } = p;
  if (turn === 1) return { x: h - 1 - y, y: x };
  if (turn === 2) return { x: w - 1 - x, y: h - 1 - y };
  if (turn === 3) return { x: y, y: w - 1 - x };
  return { x, y };
}
/** And back: a spot on this screen, in the maze. */
export function unturnSpot(m: Size, p: Spot, turn: Turn): Spot {
  const back = ((4 - turn) % 4) as Turn;
  return turnSpot(turn % 2 ? { w: m.h, h: m.w } : m, p, back);
}

/** A way in the maze, as it goes on this screen. */
export const turnWay = (way: Way, turn: Turn): Way => ((way + turn) % 4) as Way;
/** A way held on this screen, in the maze: up is up on their own screen. */
export const mazeWay = (way: Way, turn: Turn): Way => ((way + 4 - turn) % 4) as Way;

/** The garden as this screen draws it. */
export function turnGarden(m: Garden, turn: Turn): Garden {
  if (!turn) return m;
  const [w, h] = turn % 2 ? [m.h, m.w] : [m.w, m.h];
  const rows = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_unused, x) => {
      const p = unturnSpot(m, { x, y }, turn);
      return m.rows[p.y]![p.x]!;
    }).join(''),
  );
  const spot = (p: Spot) => turnSpot(m, p, turn);
  return {
    w,
    h,
    rows,
    fountain: spot(m.fountain),
    marks: m.marks.map((k) => ({ ...spot(k), kind: k.kind })),
    gates: m.gates.map(spot),
  };
}
