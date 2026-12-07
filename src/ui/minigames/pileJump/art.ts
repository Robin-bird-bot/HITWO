/**
 * Pile Jump's art in code (mock-ups `docs/mockups/dec6-evening/pile-jump.png`
 * and `cliff-dive.png`, from `tools/dec6b.py`): the birds and gulls (two
 * wing beats each), the arrows, and the walls of the shaft as one path per
 * color for the part of the world on screen.
 */
import { pxPath, type Px } from '../shell/pixelPlacement';

/** A bird, wings up and down ('a' the outline, 'b' the body). */
export const BIRD = [
  ['a.....a', 'aa...aa', '.abbba.', '..aba..'],
  ['.......', '..aaa..', 'aabbbaa', 'a.aba.a'],
] as const;

/** A gull, wings up and down. */
export const GULL = [
  ['aa.....aa', '.aa...aa.', '..aabaa..', '....a....'],
  ['.........', '..aa.aa..', 'aaaabaaaa', 'a...a...a'],
] as const;

/** The marker over the target as it comes into view (7 × 4). */
export const ARROW_DOWN = ['aaaaaaa', '.aaaaa.', '..aaa..', '...a...'];

/** The steering arrows beside the hiker (3 × 5). */
export const STEER_LEFT = ['..a', '.aa', 'aaa', '.aa', '..a'];
export const STEER_RIGHT = ['a..', 'aa.', 'aaa', 'aa.', 'a..'];

/** A steady number from 0 to 1 for a whole number (no randomness: the same every frame). */
export function hash01(k: number, seed = 0): number {
  let h = Math.imul(k ^ Math.imul(seed + 1, 0x9e3779b1), 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/**
 * Cliff Dive's rock walls: how far each wall's face stands back from the
 * shaft at a depth, from 0 to `most`, smooth between points `every` apart.
 */
export function wallBack(side: 0 | 1, y: number, seed: number, most = 14, every = 40): number {
  const k = Math.floor(y / every);
  const f = y / every - k;
  const a = hash01(k * 2 + side, seed);
  const b = hash01((k + 1) * 2 + side, seed);
  return Math.round((a + (b - a) * f) * most);
}

/**
 * The walls on screen, rows of `step` units: `rock` the wall, `edge` its
 * face, `strata` the lines across it. `toScreen` turns a depth into a
 * screen y; `from`–`to` are the depths on screen.
 */
export function cliffWalls(
  from: number,
  to: number,
  toScreen: (y: number) => number,
  left: number,
  right: number,
  seed: number,
  step = 3,
): { rock: string; edge: string; strata: string } {
  const rock: Px[] = [];
  const edge: Px[] = [];
  const strata: Px[] = [];
  const first = Math.floor(from / step) * step;
  for (let y = first; y < to; y += step) {
    const sy = toScreen(y);
    const l = left - wallBack(0, y, seed);
    const r = right + wallBack(1, y, seed);
    rock.push({ x: 0, y: sy, w: l, h: step }, { x: r, y: sy, w: 320 - r, h: step });
    edge.push({ x: l - 1, y: sy, w: 1, h: step }, { x: r, y: sy, w: 1, h: step });
    if (y % 11 < step) strata.push({ x: 10, y: sy, w: Math.max(0, l - 22), h: 1 });
    if ((y + 4) % 11 < step) strata.push({ x: r + 8, y: sy, w: 312 - r, h: 1 });
  }
  return { rock: pxPath(rock), edge: pxPath(edge), strata: pxPath(strata) };
}

/**
 * Pile Jump's cliff (the far left) and the two tree trunks either side of
 * the shaft: `cliff` and its `ledges` (the mock-up's strata and rock
 * bits), `trunk` and `bark`. From the ledge's foot (depth `below`) down.
 */
export function treeWalls(
  from: number,
  to: number,
  toScreen: (y: number) => number,
  below: number,
  trunks: readonly { x: number; w: number }[],
): { cliff: string; ledges: string; bits: string; trunk: string; bark: string } {
  const cliff: Px[] = [];
  const ledges: Px[] = [];
  const bits: Px[] = [];
  const trunk: Px[] = [];
  const bark: Px[] = [];
  const top = Math.max(from, 0);
  if (to > top) cliff.push({ x: 0, y: toScreen(top), w: 44, h: Math.ceil(to - top) });
  for (let y = Math.floor(top / 9) * 9; y < to; y += 9) {
    ledges.push({ x: 0, y: toScreen(y), w: 44, h: 1 });
    bits.push({ x: 30 + (y % 3), y: toScreen(y + 3), w: 8, h: 3 });
  }
  const tTop = Math.max(from, below);
  if (to > tTop) {
    for (const t of trunks)
      trunk.push({ x: t.x, y: toScreen(tTop), w: t.w, h: Math.ceil(to - tTop) });
    for (let y = Math.floor(tTop / 7) * 7; y < to; y += 7) {
      for (const t of trunks) bark.push({ x: t.x + 2, y: toScreen(y), w: 2, h: 3 });
    }
  }
  return {
    cliff: pxPath(cliff),
    ledges: pxPath(ledges),
    bits: pxPath(bits),
    trunk: pxPath(trunk),
    bark: pxPath(bark),
  };
}
