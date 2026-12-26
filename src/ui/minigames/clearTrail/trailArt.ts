/**
 * Clear the Trail's picture (98-new-games.md, section 5; mock-up
 * 98-clear-the-trail.png): the trail from above in 16 px tiles, woods all
 * round it, in the GPS greens. The ground, the woods and the water are drawn
 * once for each trail, and the pieces and hikers over them.
 */
import { BALANCE } from '../../../config/balance';
import { g } from '../../../minigames/greens';
import type { ClearTrailState } from '../../../minigames/clearTrail/logic';
import { cellAt, groundAt, type Piece, type Trail } from '../../../minigames/clearTrail/trail';
import { placeNow, STEP, type Spot, type Way } from '../../../minigames/coopGames/walk';
import { drawHiker, drawYou } from '../coopGames/hikerArt';
import { blob, layer, px, type Paint } from '../coopGames/pixelCanvas';
import { drawTree } from '../coopGames/woods';

const CT = BALANCE.minigames.clearTrail;
export const T = 16;
const SHADE = 'rgba(17, 26, 16, 0.45)';
/** A piece slides as long as the hiker pushing it takes to step. */
const SLIDE_SEC = 1 / CT.perSec;
/** How long the way out's bar takes to swing up. */
const OPEN_SEC = 0.4;

/** Where the trail's top left corner is: in the middle, under the bar along the top. */
export const cornerOf = (t: Pick<Trail, 'w' | 'h'>): Spot => ({
  x: Math.floor((320 - t.w * T) / 2),
  y: Math.max(17, 17 + Math.floor((208 - t.h * T) / 2)),
});
/** A square's middle, on the screen. */
export const middleOf = (t: Trail, at: Spot): Spot => {
  const { x, y } = cornerOf(t);
  return { x: x + (at.x + 0.5) * T, y: y + (at.y + 0.5) * T };
};

/** The ground, the water, the holes and the woods, out to the screen's edges. */
export function groundLayer(t: Trail): Paint {
  const c = layer(320, 240);
  const at = cornerOf(t);
  const [x0, y0] = [-Math.ceil(at.x / T), -Math.ceil(at.y / T)];
  const [x1, y1] = [Math.ceil((320 - at.x) / T), Math.ceil((240 - at.y) / T)];
  // The trail goes on past its way out.
  const cell = (x: number, y: number) =>
    y === t.exit.y && x >= t.exit.x ? '.' : cellAt(t, x, y) === '#' ? '#' : cellAt(t, x, y);
  let n = 7919;
  const next = (of: number) => (n = (n * 16807) % 2147483647) % of;
  const each = (paint: (ch: string, X: number, Y: number, x: number, y: number) => void) => {
    for (let y = y0; y < y1; y++)
      for (let x = x0; x < x1; x++) paint(cell(x, y), at.x + x * T, at.y + y * T, x, y);
  };
  each((ch, X, Y, x, y) => {
    if (ch === '~') {
      px(c, X, Y, T, T, g(4));
      for (let k = 0; k < 3; k++)
        px(c, X + ((((x * 5 + k * 6 + y * 3) % 12) + 12) % 12), Y + 3 + k * 5, 4, 1, g(6));
      // Its banks.
      if (cell(x - 1, y) !== '~') px(c, X, Y, 1, T, g(3));
      if (cell(x + 1, y) !== '~') px(c, X + T - 1, Y, 1, T, g(3));
      return;
    }
    px(c, X, Y, T, T, g(ch === '#' ? 3 : 6));
    for (let k = 0; k < (ch === '#' ? 4 : 7); k++)
      px(c, X + next(15), Y + next(15), k % 3 ? 1 : 2, 1, g(ch === '#' ? 5 : k % 2 ? 5 : 7));
    // Dark along the foot of the woods.
    if (ch !== '#' && cell(x, y - 1) === '#') px(c, X, Y, T, 2, g(5));
  });
  each((ch, X, Y) => {
    if (ch === 'o') hole(c, X + 8, Y + 8, 6);
  });
  for (let y = 0; y < t.h; y++)
    for (let x = 0; x < t.w; x++)
      if (cell(x, y) === 'O' && cell(x - 1, y) !== 'O' && cell(x, y - 1) !== 'O')
        hole(c, at.x + (x + 1) * T, at.y + (y + 1) * T, 13);
  each((ch, X, Y, x, y) => {
    if (ch !== '#') return;
    if ((x + y) % 2 === 0) drawTree(c, X + 8, Y + 7, 7);
    else {
      px(c, X + 4, Y + 11, 9, 2, SHADE);
      blob(c, X + 8, Y + 8, 5, 4, { o: g(1), f: g(4), s: g(3), h: g(5) });
    }
  });
  return c;
}

/** A hole in the ground, with a ring of light round it. */
function hole(c: Paint, x: number, y: number, r: number): void {
  blob(c, x, y, r, r - 1, { o: g(0), f: g(1), h: g(2) });
  for (let a = 0; a < 16; a += 2) {
    const [cos, sin] = [Math.cos((a / 16) * 2 * Math.PI), Math.sin((a / 16) * 2 * Math.PI)];
    px(c, x + cos * (r + 2) - 1, y + sin * (r + 1), 2, 1, g(9));
  }
}

function boulder(c: Paint, x: number, y: number, r: number, done: boolean): void {
  if (done) {
    // Level with the ground: somewhere to walk.
    blob(c, x, y, r, r - 1, { o: g(4), f: g(7), s: g(6), h: g(8) });
    px(c, x - r / 2, y - 1, r - 1, 1, g(6));
    return;
  }
  px(c, x - r + 2, y + r - 2, r * 2, 3, SHADE);
  blob(c, x, y, r, r - 1, { o: g(1), f: g(8), s: g(7), h: g(9) });
  px(c, x - r / 2, y - r / 2, 3, 1, g(9));
  px(c, x + 1, y + 1, Math.max(2, r / 3), 1, g(6));
}

function log(c: Paint, x: number, y: number, done: boolean): void {
  if (!done) px(c, x + 1, y + 13, 2 * T - 1, 2, SHADE);
  px(c, x - 1, y + 3, 2 * T + 2, 11, g(1));
  px(c, x, y + 4, 2 * T, 9, g(done ? 6 : 4));
  px(c, x, y + 5, 2 * T - 3, 1, g(done ? 8 : 6));
  px(c, x + 2, y + 8, 2 * T - 8, 1, g(done ? 5 : 3));
  px(c, x + 7, y + 11, 2 * T - 16, 1, g(done ? 5 : 3));
  blob(c, x + 2 * T - 2, y + 8, 3, 4, { o: g(1), f: g(8), s: g(6) });
  px(c, x + 2 * T - 2, y + 8, 1, 1, g(4));
}

/** Where a piece's top left corner is now, in tiles. */
export function pieceNow(p: Piece, age: number): Spot {
  const k = Math.max(0, Math.min(1, (age - p.at) / SLIDE_SEC));
  return { x: p.fx + (p.x - p.fx) * k, y: p.fy + (p.y - p.fy) * k };
}

function drawPiece(c: Paint, at: Spot, p: Piece, age: number): void {
  const now = pieceNow(p, age);
  const [x, y] = [Math.round(at.x + now.x * T), Math.round(at.y + now.y * T)];
  const done = p.done && age - p.at >= SLIDE_SEC;
  if (p.kind === 'log') log(c, x, y, done);
  else if (p.kind === 'big') boulder(c, x + T, y + T, done ? 13 : 14, done);
  else boulder(c, x + 8, y + 8, done ? 6 : 7, done);
}

/** The creek a log would cross from where it lies, for the light dashes there (or none). */
export function crossingOf(s: Pick<ClearTrailState, 'trail' | 'pieces'>, p: Piece): Spot | null {
  if (p.kind !== 'log' || p.done) return null;
  const { trail, pieces } = s;
  const open = trail.creeks.filter((x) => groundAt(trail, pieces, x, p.y) === '~');
  const by = (x: number) => Math.abs(x - p.x) + (x > p.x ? 0 : trail.w);
  const x = [...open].sort((a, b) => by(a) - by(b))[0];
  return x === undefined ? null : { x, y: p.y };
}

/** The way out: a sign, and a bar across it until everything's in place. */
function drawExit(c: Paint, at: Spot, t: Trail, open: number): void {
  const [x, y] = [at.x + t.exit.x * T, at.y + t.exit.y * T];
  if (open < 1) {
    // The bar swings up on its post.
    const up = Math.round(open * 12);
    px(c, x + 3, y + 1, 3, 15, g(1));
    px(c, x + 4, y + 2, 1, 13, g(7));
    for (let k = 0; k < 3; k++) {
      const by = y + 4 + k * 5 - up;
      if (by < y - 6) continue;
      px(c, x - 1, by - 1, T + 1, 4, g(1));
      px(c, x, by, T - 1, 2, g(8));
    }
  }
  // The sign, over the woods above it.
  px(c, x + 7, y - 8, 2, 9, g(1));
  px(c, x, y - 15, 15, 9, g(1));
  px(c, x + 1, y - 14, 13, 7, g(open >= 1 ? 9 : 6));
  px(c, x + 3, y - 11, 7, 1, g(1));
  px(c, x + 8, y - 13, 1, 5, g(1));
  px(c, x + 9, y - 12, 1, 3, g(1));
}

/** An arrowhead over a piece: the hint's push. */
function drawPush(c: Paint, x: number, y: number, way: Way): void {
  const [dx, dy] = STEP[way]!;
  for (const [grow, fill] of [
    [1, g(9)],
    [0, g(1)],
  ] as const)
    for (let k = -grow; k <= 5 + grow; k++) {
      const half = 5 - k + grow;
      if (dx) px(c, x + dx * (k - 2), y - half, 1, half * 2 + 1, fill);
      else px(c, x - half, y + dy * (k - 2), half * 2 + 1, 1, fill);
    }
}

export interface TrailPicture {
  game: ClearTrailState;
  ground: Paint;
  /** Each walker's color, and whose hiker this player's is (-1: none to point out). */
  colors: readonly string[];
  mine: number;
  calm: boolean;
}

export function drawTrail(c: Paint, { game: s, ground, colors, mine, calm }: TrailPicture): void {
  c.drawImage(ground.canvas, 0, 0);
  const { trail: t, pieces, age } = s;
  const at = cornerOf(t);
  const under = pieces.filter((p) => p.done);
  const over = pieces.filter((p) => !p.done);
  for (const p of over) {
    const to = crossingOf(s, p);
    if (!to) continue;
    for (let k = 0; k < 2 * T; k += 4) {
      px(c, at.x + to.x * T + k, at.y + to.y * T + 2, 2, 1, g(9));
      px(c, at.x + to.x * T + k, at.y + to.y * T + 13, 2, 1, g(9));
    }
  }
  for (const p of under) drawPiece(c, at, p, age);
  const open = s.clearAt === null ? 0 : calm ? 1 : Math.min(1, (age - s.clearAt) / OPEN_SEC);
  // Farther up the screen first, so whoever's nearer stands in front.
  const draws = [
    ...over.map((p) => {
      const y = pieceNow(p, age).y + (p.kind === 'big' ? 1 : 0);
      return { y, draw: () => drawPiece(c, at, p, age) };
    }),
    ...s.walkers.flatMap((w, i) => {
      if (w.out) return [];
      const now = placeNow(w);
      const [x, y] = [at.x + now.x * T + 2, at.y + now.y * T + 1];
      const bob = w.t < 1 && !calm && w.t > 0.25 && w.t < 0.75 ? 1 : 0;
      return [
        {
          y: now.y + 0.1,
          draw: () => {
            drawHiker(c, x, y - bob, colors[i] ?? g(8));
            if (i === mine) drawYou(c, x, y - 2, colors[i] ?? g(8));
          },
        },
      ];
    }),
  ].sort((a, b) => a.y - b.y);
  for (const d of draws) d.draw();
  drawExit(c, at, t, open);
  const hinted = s.hint && pieces[s.hint.piece];
  if (s.hint && hinted && (calm || age % 0.8 < 0.5)) {
    const half = hinted.kind === 'boulder' ? [8, 8] : hinted.kind === 'log' ? [T, 8] : [T, T];
    drawPush(c, at.x + hinted.x * T + half[0]!, at.y + hinted.y * T + half[1]!, s.hint.way);
  }
}
