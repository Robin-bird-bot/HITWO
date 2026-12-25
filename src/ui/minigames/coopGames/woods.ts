/** What grows in more than one co-op game: grass, round trees and rocks, in the LCD greens. */
import { g } from '../../../minigames/greens';
import { blob, px, type Paint } from './pixelCanvas';

const SHADE = 'rgba(17, 26, 16, 0.35)';

/** Grass, its tufts scattered evenly. */
export function drawGrass(c: Paint, w: number, h: number): void {
  px(c, 0, 0, w, h, g(7));
  let n = 7919;
  const next = (of: number) => (n = (n * 16807) % 2147483647) % of;
  for (let k = 0; k < (w * h) / 60; k++) {
    const [x, y] = [next(w), next(h)];
    px(c, x, y, 1, 2, g(6));
    px(c, x - 1, y + 1, 1, 1, g(6));
    px(c, x + 1, y + 1, 1, 1, g(6));
  }
}

/** A round tree, its middle at (x, y). */
export function drawTree(c: Paint, x: number, y: number, r: number): void {
  px(c, x - r + 2, y + r - 1, r * 2, 3, SHADE);
  blob(c, x, y, r, r, { o: g(1), f: g(3), s: g(2), h: g(4) });
  for (let k = 0; k < r; k++)
    px(
      c,
      x - r + 2 + ((k * 7) % (r * 2 - 3)),
      y - r + 3 + ((k * 5) % (r * 2 - 4)),
      2,
      1,
      k % 2 ? g(4) : g(2),
    );
}

/** A rock, its middle at (x, y). */
export function drawRock(c: Paint, x: number, y: number, r: number): void {
  px(c, x - r + 2, y + r - 2, r * 2 - 1, 3, SHADE);
  blob(c, x, y, r, r - 1, { o: g(1), f: g(5), s: g(4), h: g(8) });
}
