/**
 * Lost in the Maze's pictures (89-co-op-games.md, sections 7 and 12; mock-up
 * 89-lost.png), in the LCD greens: a stone garden with hedges, its fountain
 * and landmarks, and the gardener. A tile is 10 to 14 pixels: the whole
 * garden is always on one screen.
 */
import type { FindKind } from '../../../../minigames/coopGames/lostMaze/finds';
import type { Garden, MarkKind } from '../../../../minigames/coopGames/lostMaze/garden';
import { unturnSpot, turnGarden, type Turn } from '../../../../minigames/coopGames/lostMaze/turns';
import { isPath } from '../../../../minigames/coopGames/grid';
import { g } from '../../../../minigames/greens';
import { mixHex } from '../../../../minigames/hikerColor';
import { blob, layer, paintArt, px, type Paint } from '../pixelCanvas';

const SHADE = 'rgba(17, 26, 16, 0.35)';

/** The garden as this screen has it, drawn once: the lawn and its trees, the stone paths, the hedges and the landmarks. */
export function gardenLayer(
  map: Garden,
  turn: Turn,
  view: { w: number; h: number },
  o: { x: number; y: number },
  T: number,
  alike: boolean,
): Paint {
  const m = turnGarden(map, turn);
  const c = layer(view.w, view.h);
  px(c, 0, 0, view.w, view.h, g(6));
  for (let k = 0; k < 520; k++) {
    const n = (k * 7919 + 131) % 76801;
    px(c, n % view.w, Math.floor(n / view.w), 2, 1, k % 3 ? g(7) : g(5));
  }
  // Round trees on the lawn at each side.
  const side = Math.max(0, o.x - 6);
  [
    [side / 2, 44, 0.42],
    [side / 2 - 4, 120, 0.3],
    [side / 2 + 2, 198, 0.4],
  ].forEach(([x, y, by], i) => {
    const r = Math.round(Math.min(17, side * by!));
    if (r < 5) return;
    tree(c, x!, y!, r);
    tree(c, view.w - x!, y! + (i - 1) * 6, r - 1);
  });

  const wall = (x: number, y: number) => !isPath(m, x, y);
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < m.w && y < m.h;
  for (let y = 0; y < m.h; y++)
    for (let x = 0; x < m.w; x++) {
      const [X, Y] = [o.x + x * T, o.y + y * T];
      if (!wall(x, y) || (x === m.fountain.x && y === m.fountain.y)) {
        const half = T >> 1;
        px(c, X, Y, T, T, g(7));
        px(c, X, Y + half - 1, T, 1, g(6));
        px(c, X + ((x + y) % 2 ? 4 : T - 4), Y, 1, half - 1, g(6));
        px(c, X + ((x + y) % 2 ? T - 4 : 3), Y + half, 1, T - half, g(6));
        if (inside(x, y - 1) && wall(x, y - 1)) px(c, X, Y, T, 2, g(5));
      } else
        hedge(c, m, x, y, X, Y, T, alike ? 0 : quarterOf(map, unturnSpot(map, { x, y }, turn)));
    }
  for (const p of m.marks) mark(c, p.kind, o.x + p.x * T + T / 2, o.y + p.y * T + T / 2);
  drawFountain(c, o.x + m.fountain.x * T + T / 2, o.y + m.fountain.y * T + T / 2, T);
  return c;
}

/** Each quarter of the garden has a hedge of its own, the same on every screen: plain, in flower, with berries, and clipped. */
const quarterOf = (m: Garden, { x, y }: { x: number; y: number }): number =>
  (x > m.fountain.x ? 1 : 0) + (y > m.fountain.y ? 2 : 0);

function hedge(
  c: Paint,
  m: Garden,
  x: number,
  y: number,
  X: number,
  Y: number,
  T: number,
  kind: number,
): void {
  const wall = (i: number, j: number) =>
    i < 0 || j < 0 || i >= m.w || j >= m.h ? false : !isPath(m, i, j);
  const front = y < m.h - 1 && !wall(x, y + 1);
  const face = Math.round(T * 0.4);
  px(c, X, Y, T, T, g(3));
  for (let k = 0; k < 4; k++) {
    const lx = 1 + ((x * 3 + k * 5) % (T - 3));
    const ly = 1 + ((y * 5 + k * 3) % (front ? T - face - 1 : T - 3));
    px(c, X + lx, Y + ly, 2, 1, g(4));
  }
  const spot = (x * 5 + y * 7) % 4;
  const at = { x: X + 2 + (spot % (T - 5)), y: Y + 2 + ((x + y * 3) % Math.max(1, T - face - 3)) };
  if (kind === 1 && spot < 3) {
    px(c, at.x, at.y, 2, 2, g(8));
    px(c, at.x + 4, at.y + 1, 1, 1, g(9));
  }
  if (kind === 2 && spot < 3) {
    px(c, at.x, at.y, 1, 1, g(1));
    px(c, at.x + 3, at.y + 1, 1, 1, g(1));
    px(c, at.x + 1, at.y + 3, 1, 1, g(1));
  }
  if (kind === 3) px(c, X + 2, Y + 2, T - 4, 1, g(5));
  if (front) {
    px(c, X, Y + T - face, T, face, g(2));
    px(c, X, Y + T - face, T, 1, g(4));
    px(c, X, Y + T - 1, T, 1, g(1));
  }
  if (!wall(x - 1, y)) px(c, X, Y, 1, T, g(1));
  if (!wall(x + 1, y)) px(c, X + T - 1, Y, 1, T, g(1));
  if (!wall(x, y - 1)) px(c, X, Y, T, 1, g(1));
  if (!wall(x, y + 1) && !front) px(c, X, Y + T - 1, T, 1, g(1));
}

function tree(c: Paint, x: number, y: number, r: number): void {
  px(c, x - r + 2, y + r, 2 * r - 2, 2, SHADE);
  blob(c, Math.round(x), y, r, r, { o: g(1), f: g(4), s: g(3), h: g(5) });
}

export function drawFountain(c: Paint, x: number, y: number, T: number): void {
  const r = Math.round(T * 0.95);
  blob(c, x, y, r, r, { o: g(1), f: g(5), s: g(4) });
  blob(c, x, y, r - 3, r - 3, { o: g(4), f: g(6), s: g(5) });
  blob(c, x, y, 3, 3, { o: g(1), f: g(8) });
  px(c, x - 5, y - 2, 2, 1, g(9));
  px(c, x + 4, y + 2, 2, 1, g(9));
}
/** The fountain's water. */
export function drawSpray(c: Paint, x: number, y: number, time: number, calm: boolean): void {
  const k = calm ? 0 : Math.floor(time * 6) % 3;
  px(c, x - 1, y - 9 + (k === 1 ? 1 : 0), 2, 6, g(9));
  px(c, x - 3, y - 7 + k, 1, 2, g(9));
  px(c, x + 2, y - 8 + ((k + 1) % 3), 1, 2, g(9));
  px(c, x - 4, y - 4 + ((k + 2) % 3), 1, 1, g(9));
  px(c, x + 3, y - 4 + k, 1, 1, g(9));
}

function mark(c: Paint, kind: MarkKind, x: number, y: number): void {
  if (kind === 'bench') {
    px(c, x - 5, y - 3, 10, 6, g(1));
    px(c, x - 4, y - 2, 8, 2, g(5));
    px(c, x - 4, y + 1, 8, 1, g(4));
  }
  if (kind === 'statue') {
    px(c, x - 4, y - 1, 8, 5, g(1));
    px(c, x - 3, y, 6, 3, g(5));
    blob(c, x, y - 4, 2, 4, { o: g(1), f: g(9), s: g(8) });
  }
  if (kind === 'sundial') {
    blob(c, x, y, 4, 4, { o: g(1), f: g(8), s: g(7) });
    px(c, x, y - 3, 1, 4, g(1));
    px(c, x, y, 3, 1, g(2));
  }
  if (kind === 'lamp') {
    px(c, x, y - 5, 1, 9, g(1));
    blob(c, x, y - 6, 2, 2, { o: g(1), f: g(9) });
  }
}

const FINDS: Record<FindKind, readonly string[]> = {
  lantern: ['..KKK..', '..K.K..', '.KKKKK.', '.KCLCK.', '.KLLCK.', '.KCLCK.', '.KKKKK.'],
  hat: ['.......', '..KKK..', '.KLCCK.', '.KCCCK.', 'KKKKKKK', 'KCCCCCK', '.KKKKK.'],
  map: ['KKKKKK.', 'KLCLCK.', 'KCLKCKK', 'KLKCLCK', 'KCLCKLK', 'KKKLCCK', '..KKKKK'],
};
/** One of a hiker's things, glowing in their color through any fog; a wild one's palest green, with a sparkle. */
export function drawFind(
  c: Paint,
  kind: FindKind,
  x: number,
  y: number,
  color: string | null,
  time: number,
  calm: boolean,
): void {
  const at = calm ? 0 : Math.floor(time * 2 + x) % 2;
  if (color) {
    c.globalAlpha = 0.3;
    blob(c, x, y, 7 + at, 7 + at, { o: color, f: color });
    c.globalAlpha = 1;
  }
  const colors = color
    ? { K: g(1), C: color, L: mixHex(color, '#FFFFFF', 0.45) }
    : { K: g(1), C: g(9), L: '#FFFFFF' };
  paintArt(c, FINDS[kind], colors, x - 3, y - 3);
  if (color) return;
  // Four sparks round it, two at a time.
  const k = calm ? 0 : Math.floor(time * 3) % 2;
  for (const [dx, dy] of k
    ? [
        [-6, -5],
        [5, 4],
      ]
    : [
        [5, -6],
        [-6, 4],
      ]) {
    px(c, x + dx!, y + dy! - 1, 1, 3, '#FFFFFF');
    px(c, x + dx! - 1, y + dy!, 3, 1, '#FFFFFF');
  }
}

const GARDENER = [
  '..............',
  '....KKKKK.....',
  '...KWWWWWK....',
  '.KKKKKKKKKKK..',
  '....KSSSK.....',
  '...KFFFFFK.KK.',
  '..KFFKFKFFKLLK',
  '..KFFKFKFFKLLK',
  '...KFFFFFK.KK.',
  '....KFKFK.....',
  '....KK.KK.....',
];
/** The gardener: a straw hat, and a lantern. */
export function drawGardener(c: Paint, x: number, y: number): void {
  px(c, x - 4, y + 4, 8, 1, SHADE);
  paintArt(
    c,
    GARDENER,
    { K: g(1), W: g(8), S: g(7), F: g(3), L: g(9) },
    Math.round(x) - 6,
    Math.round(y) - 7,
  );
}
/** His lantern on its own, through the fog. */
export function drawLantern(c: Paint, x: number, y: number, bright: boolean): void {
  px(c, x + 3, y - 4, 1, 1, g(1));
  px(c, x + 1, y - 3, 5, 6, g(1));
  px(c, x + 2, y - 2, 3, 4, bright ? g(9) : g(7));
}
