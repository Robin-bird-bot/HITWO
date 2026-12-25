/**
 * Map & Compass's pictures (89-co-op-games.md, sections 8 and 12; mock-up
 * 89-map.png), in the LCD greens: nine landmarks, each drawn one way for the
 * forest and the map alike, round trees, the compass and the flag.
 */
import type { MarkKind } from '../../../../minigames/coopGames/mapCompass/forest';
import { g, RED } from '../../../../minigames/greens';
import { blob, line, px, type Paint } from '../pixelCanvas';

const SHADE = 'rgba(17, 26, 16, 0.35)';

/** One pine, its tip at (x, y). */
function pine(c: Paint, x: number, y: number): void {
  for (let j = 0; j < 14; j++) {
    const w = Math.floor(j / 2.4);
    px(c, x - w, y + j, w * 2 + 1, 1, j === 13 ? g(1) : j % 3 ? g(3) : g(2));
    px(c, x - w - 1, y + j, 1, 1, g(1));
    px(c, x + w + 1, y + j, 1, 1, g(1));
  }
}

/** A landmark, about 24 × 24 round (x, y). The pond's deer is drawn apart: it wanders. */
export function drawMark(c: Paint, kind: MarkKind, x: number, y: number): void {
  switch (kind) {
    case 'split':
      px(c, x - 1, y + 2, 3, 10, g(1));
      px(c, x, y + 3, 1, 8, g(5));
      pine(c, x - 5, y - 12);
      pine(c, x + 5, y - 14);
      line(c, x, y + 3, x - 4, y, g(1), 2);
      line(c, x, y + 3, x + 4, y - 1, g(1), 2);
      return;
    case 'pine':
      px(c, x - 1, y, 3, 12, g(1));
      px(c, x, y + 1, 1, 10, g(5));
      pine(c, x, y - 14);
      pine(c, x, y - 7);
      return;
    case 'bear': {
      const stone = { o: g(1), f: g(6), s: g(5), h: g(8) };
      blob(c, x - 1, y + 3, 10, 7, stone);
      blob(c, x + 7, y - 4, 5, 4, stone);
      blob(c, x + 4, y - 8, 2, 2, { o: g(1), f: g(6) });
      blob(c, x + 10, y - 8, 2, 2, { o: g(1), f: g(6) });
      px(c, x + 9, y - 4, 1, 1, g(1));
      px(c, x + 11, y - 2, 2, 1, g(1));
      return;
    }
    case 'birch':
      blob(c, x, y - 7, 8, 7, { o: g(1), f: g(5), s: g(4), h: g(6) });
      px(c, x - 2, y - 2, 5, 14, g(1));
      px(c, x - 1, y - 1, 3, 13, g(9));
      for (const d of [1, 5, 9]) px(c, x - 1, y + d, 2, 1, g(1));
      return;
    case 'pond':
      blob(c, x, y + 4, 12, 6, { o: g(1), f: g(5), s: g(4) });
      px(c, x - 7, y + 3, 5, 1, g(8));
      px(c, x + 2, y + 6, 4, 1, g(7));
      return;
    case 'hollow':
      px(c, x - 12, y - 4, 22, 9, g(1));
      px(c, x - 11, y - 3, 20, 7, g(4));
      for (let d = -10; d < 9; d += 4) px(c, x + d, y - 2, 2, 5, g(3));
      blob(c, x + 10, y, 3, 4, { o: g(1), f: g(8) });
      blob(c, x + 10, y, 1, 2, { o: g(0), f: g(0) });
      px(c, x - 6, y - 7, 1, 3, g(3));
      px(c, x - 7, y - 8, 3, 1, g(4));
      return;
    case 'owl':
      px(c, x - 6, y, 12, 10, g(1));
      px(c, x - 5, y + 1, 10, 8, g(5));
      px(c, x - 5, y + 1, 10, 2, g(7));
      blob(c, x, y - 5, 5, 6, { o: g(1), f: g(4), s: g(3) });
      px(c, x - 3, y - 7, 2, 2, g(9));
      px(c, x + 1, y - 7, 2, 2, g(9));
      px(c, x - 2, y - 6, 1, 1, g(0));
      px(c, x + 2, y - 6, 1, 1, g(0));
      px(c, x - 4, y - 12, 1, 2, g(1));
      px(c, x + 3, y - 12, 1, 2, g(1));
      return;
    case 'ring':
      for (let a = 0; a < 7; a++) {
        const mx = x + Math.round(Math.cos((a / 7) * Math.PI * 2) * 9);
        const my = y + Math.round(Math.sin((a / 7) * Math.PI * 2) * 6);
        px(c, mx - 1, my, 2, 3, g(1));
        blob(c, mx, my - 1, 2, 1, { o: g(1), f: g(9) });
      }
      return;
    case 'cairn':
      blob(c, x, y + 7, 8, 3, { o: g(1), f: g(6), s: g(5), h: g(8) });
      blob(c, x + 1, y + 2, 6, 3, { o: g(1), f: g(7), s: g(6), h: g(8) });
      blob(c, x - 1, y - 3, 4, 2, { o: g(1), f: g(6), s: g(5), h: g(8) });
      blob(c, x, y - 7, 2, 2, { o: g(1), f: g(8) });
      return;
    case 'arch':
      for (const [dx, dy, w, col] of [
        [0, 8, 3, g(1)],
        [1, 9, 1, g(4)],
      ] as const)
        for (let a = 0; a <= 40; a++) {
          const t = (a / 40) * Math.PI;
          px(
            c,
            x + dx + Math.round(-Math.cos(t) * 11),
            y + dy - Math.round(Math.sin(t) * 14),
            w,
            w,
            col,
          );
        }
      blob(c, x + 11, y + 9, 3, 2, { o: g(1), f: g(4) });
      return;
  }
}

/** The deer, at the top left of its pond. */
export function drawDeer(c: Paint, x: number, y: number): void {
  px(c, x - 9, y - 6, 9, 4, g(1));
  px(c, x - 8, y - 5, 7, 2, g(4));
  px(c, x - 8, y - 2, 1, 3, g(1));
  px(c, x - 3, y - 2, 1, 3, g(1));
  px(c, x - 2, y - 10, 2, 5, g(1));
  px(c, x - 1, y - 9, 2, 2, g(4));
  px(c, x - 2, y - 13, 1, 3, g(1));
  px(c, x + 1, y - 13, 1, 3, g(1));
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

/** The flag, its pole's foot at (x, y). */
export function drawFlag(c: Paint, x: number, y: number, color: string): void {
  px(c, x, y - 12, 2, 13, g(1));
  px(c, x + 2, y - 12, 9, 7, g(1));
  px(c, x + 2, y - 11, 8, 5, color);
}

/** The compass, north up. */
export function drawCompass(c: Paint, x: number, y: number): void {
  blob(c, x, y, 11, 11, { o: g(1), f: g(2) });
  blob(c, x, y, 9, 9, { o: g(4), f: g(2) });
  for (let k = 0; k < 7; k++) {
    const w = Math.floor(k / 2);
    px(c, x - w, y - 8 + k, w * 2 + 1, 1, RED);
    px(c, x - w, y + 8 - k, w * 2 + 1, 1, g(9));
  }
  px(c, x - 1, y - 1, 2, 2, g(1));
}
