/**
 * Walking tile by tile, for the co-op games on a grid (Build-a-Tent, Trail
 * Crew and the maze games; 89-co-op-games.md). Pure.
 *
 * - A hiker takes the first of the ways held that's open, the newest first.
 * - A quick tap still walks a whole tile.
 * - A way that isn't open turns them to face it.
 */
export interface Spot {
  x: number;
  y: number;
}

/** 0 up, 1 right, 2 down, 3 left. */
export type Way = 0 | 1 | 2 | 3;
export const STEP: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export const toward = (p: Spot, way: Way): Spot => ({
  x: p.x + STEP[way]![0],
  y: p.y + STEP[way]![1],
});
export const samePlace = (a: Spot, b: Spot): boolean => a.x === b.x && a.y === b.y;

/** Something walking from one tile (`fx`, `fy`) to the next (`x`, `y`); `t` is how far along (1: there). */
export interface Mover extends Spot {
  fx: number;
  fy: number;
  t: number;
}
/** A hiker walking by the ways held, the newest first. */
export interface OnFoot extends Mover {
  want: readonly Way[];
  face: Way;
}

/** Standing on a tile. */
export const standing = (p: Spot): Mover => ({ x: p.x, y: p.y, fx: p.x, fy: p.y, t: 1 });
/** Where something is right now, in tiles. */
export const placeNow = (m: Mover): Spot => ({
  x: m.fx + (m.x - m.fx) * m.t,
  y: m.fy + (m.y - m.fy) * m.t,
});

/** They set off the way they hold, if they're standing and it's open; else they turn to it. */
export function setOff<W extends OnFoot>(
  w: W,
  open: (x: number, y: number) => boolean,
  along = 0,
): W {
  if (w.t < 1 || !w.want.length) return w;
  const way = w.want.find((d) => open(w.x + STEP[d]![0], w.y + STEP[d]![1]));
  if (way === undefined) return w.want[0] === w.face ? w : { ...w, face: w.want[0]! };
  return { ...w, face: way, fx: w.x, fy: w.y, ...toward(w, way), t: along };
}
