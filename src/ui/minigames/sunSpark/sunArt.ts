/**
 * Sun Spark's picture (98-new-games.md, section 2; mock-up
 * 98-sun-spark.png): the board at sunset, one pixel a scene unit, in the
 * GPS greens.
 */
import { BALANCE } from '../../../config/balance';
import { g } from '../../../minigames/greens';
import {
  beamOf,
  canMove,
  cloudAt,
  DX,
  DY,
  hinting,
  isLit,
  smoke,
  WAYS,
  type Move,
  type Piece,
  type SunSparkState,
  type Way,
} from '../../../minigames/sunSpark/logic';
import { answerOf, puzzleOf } from '../../../minigames/sunSpark/logic';
import { blob, layer, line, px, shape, type Paint } from '../coopGames/pixelCanvas';

const SS = BALANCE.minigames.sunSpark;

export interface Frame {
  /** A square's side, and the board's top left. */
  T: number;
  x: number;
  y: number;
}

/** The board as big as fits between the HUD and the foot, with room for the sun beside it. */
export function frameOf(s: Pick<SunSparkState, 'cols' | 'rows'>): Frame {
  const T = Math.min(36, Math.floor(194 / s.rows), Math.floor(272 / s.cols));
  return {
    T,
    x: Math.round(160 - (s.cols * T) / 2),
    y: Math.round(122 - (s.rows * T) / 2),
  };
}

const mid = (f: Frame, c: number, r: number) => ({
  x: Math.round(f.x + (c + 0.5) * f.T),
  y: Math.round(f.y + (r + 0.5) * f.T),
});

/** The field and the board, drawn once a board. */
export function groundLayer(s: SunSparkState, f: Frame): Paint {
  const c = layer(320, 240);
  px(c, 0, 0, 320, 240, g(6));
  let seed = 31;
  const rnd = (n: number) => {
    seed = (seed * 16807) % 2147483647;
    return seed % n;
  };
  for (let i = 0; i < 260; i++) px(c, rnd(320), rnd(240), 1, 2, rnd(2) ? g(5) : g(7));
  const [w, h] = [s.cols * f.T, s.rows * f.T];
  px(c, f.x - 3, f.y - 3, w + 6, h + 6, g(1));
  px(c, f.x, f.y, w, h, g(3));
  for (let i = 0; i < (w * h) / 100; i++)
    px(c, f.x + rnd(w - 2), f.y + rnd(h - 1), rnd(3) ? 1 : 2, 1, rnd(2) ? g(2) : g(4));
  for (let i = 1; i < s.cols; i++) px(c, f.x + i * f.T, f.y, 1, h, g(2));
  for (let j = 1; j < s.rows; j++) px(c, f.x, f.y + j * f.T, w, 1, g(2));
  for (const r of s.rocks) {
    const at = mid(f, r.c, r.r);
    const k = Math.round(f.T * 0.38);
    px(c, at.x - k + 1, at.y + k - 3, k * 2, 3, g(2));
    blob(c, at.x, at.y, k, k - 2, { o: g(1), f: g(5), s: g(4), h: g(7) });
    px(c, at.x - 4, at.y - 4, 3, 1, g(8));
  }
  return c;
}

/** The sun, by its row. It's bigger where there's room, and sinks into the ground as it sets. */
function drawSun(c: Paint, s: SunSparkState, f: Frame, time: number, calm: boolean): void {
  const [side, row] = s.sun;
  const room = f.x - 3;
  const big = Math.min(10, Math.floor(room / 2) - 4);
  const x = side === 'left' ? Math.round(room / 2) : 320 - Math.round(room / 2);
  const { y } = mid(f, 0, row);
  const spin = calm ? 0 : time * 0.25;
  for (let a = 0; a < 8; a++) {
    const [u, v] = [Math.cos((a * Math.PI) / 4 + spin), Math.sin((a * Math.PI) / 4 + spin)];
    line(c, x + u * (big + 2), y + v * (big + 2), x + u * (big + 4), y + v * (big + 4), g(9), 1);
  }
  blob(c, x, y, big, big, { o: g(8), f: g(9) });
  // Its light, to the board's edge.
  const [from, to] = side === 'left' ? [x + big, f.x] : [320 - f.x, x - big];
  px(c, from, y - 2, to - from, 5, g(8));
  px(c, from, y - 1, to - from, 3, g(9));
}

function drawBeam(c: Paint, s: SunSparkState, f: Frame, time: number, calm: boolean): void {
  for (const ray of beamOf(s).rays) {
    const clampC = (v: number) => Math.max(-0.5, Math.min(s.cols - 0.5, v));
    const a = mid(f, clampC(ray.c0), ray.r0);
    const b = mid(f, clampC(ray.c1), ray.r1);
    const [x0, x1] = [Math.min(a.x, b.x), Math.max(a.x, b.x)];
    const [y0, y1] = [Math.min(a.y, b.y), Math.max(a.y, b.y)];
    const flat = ray.way % 2 === 1;
    const bar = (wide: number, fill: string) =>
      flat
        ? px(c, x0, y0 - (wide >> 1), x1 - x0 + 1, wide, fill)
        : px(c, x0 - (wide >> 1), y0, wide, y1 - y0 + 1, fill);
    if (ray.hot) {
      // Thin and bright, with a shimmer along it.
      bar(5, 'rgba(211, 223, 175, 0.28)');
      bar(3, g(9));
      bar(1, '#f4f8dc');
      if (!calm) {
        const long = flat ? x1 - x0 : y1 - y0;
        for (let k = Math.floor(time * 40) % 9; k < long; k += 9) {
          const on = ray.way === 1 || ray.way === 2 ? k : long - k;
          px(c, flat ? x0 + on : a.x - 2, flat ? a.y - 2 : y0 + on, 1, 1, '#f4f8dc');
          px(c, flat ? x0 + on : a.x + 2, flat ? a.y + 2 : y0 + on, 1, 1, '#f4f8dc');
        }
      }
    } else {
      bar(7, 'rgba(186, 201, 149, 0.25)');
      bar(5, g(8));
      bar(3, g(9));
    }
    if (!ray.stopped) continue;
    // A flare where something stops it.
    const k = calm ? 0 : Math.floor(time * 8) % 2;
    for (const [dx, dy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const)
      px(c, b.x + dx * (3 + k), b.y + dy * (3 + k), 1, 1, g(9));
    px(c, b.x - 1, b.y - 1, 3, 3, '#f4f8dc');
  }
}

function drawTinder(c: Paint, s: SunSparkState, f: Frame, i: number, time: number, calm: boolean) {
  const { x, y } = mid(f, s.tinder[i]!.c, s.tinder[i]!.r);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    blob(c, Math.round(x + Math.cos(a) * 9), Math.round(y + 3 + Math.sin(a) * 5), 2, 2, {
      o: g(1),
      f: g(6),
      s: g(5),
    });
  }
  line(c, x - 5, y + 4, x + 5, y, g(1), 2);
  line(c, x - 5, y, x + 5, y + 4, g(1), 2);
  line(c, x - 4, y + 3, x + 4, y + 1, g(4));
  const near = smoke(s, i);
  if (!near) return;
  const t = calm ? 0 : time;
  if (isLit(s, i)) {
    const since = s.age - s.litAt[i]!;
    const tall = Math.round(22 * Math.min(1, 0.4 + since * 3)) + (Math.floor(t * 7 + i) % 2);
    const flame = (w: number, h: number, fill: string, outline?: string) =>
      shape(
        c,
        x - (w >> 1),
        y + 5 - h,
        w,
        h,
        (u, v) =>
          Math.abs(u + Math.sin(v * 3 + t * 9) * 0.15) <
          0.85 * ((v + 1) / 2) ** 0.8 * (v > 0.7 ? 0.8 : 1),
        fill,
        outline,
      );
    flame(18, tall, g(8), g(1));
    flame(9, Math.round(tall * 0.55), '#f4f8dc');
  }
  // Smoke: a wisp that grows as it's about to catch, then three puffs.
  const lit = isLit(s, i);
  for (let k = 0; k < 3; k++) {
    if (!lit && near < (k + 1) / 4) break;
    const rise = (t * 6 + k * 8) % 24;
    const r = Math.max(1, Math.round((lit ? 2 : 1) + rise / 9));
    blob(
      c,
      Math.round(x + Math.sin(rise / 4 + k) * 2),
      Math.round(y - (lit ? 15 : 3) - rise),
      r,
      r,
      { o: g(5), f: g(7) },
    );
  }
}

function drawPiece(c: Paint, p: Piece, f: Frame, x: number, y: number): void {
  const { T } = f;
  const h = Math.floor(T / 2);
  switch (p.kind) {
    case 'mirror': {
      const k = h - 7;
      px(c, x - 4, y + h - 6, 8, 3, g(1));
      const [x0, y0, x1, y1] = p.back ? [-k, -k, k, k] : [k, -k, -k, k];
      line(c, x + x0 - 2, y + y0 - 2, x + x1 - 2, y + y1 - 2, g(1), 5);
      line(c, x + x0 - 1, y + y0 - 1, x + x1 - 1, y + y1 - 1, g(4), 3);
      line(c, x + x0 - 1, y + y0 - 1, x + x1 - 1, y + y1 - 1, '#f4f8dc', 2);
      if (p.fixed) {
        // Its bolts.
        for (const [bx, by] of [
          [-h + 5, h - 5],
          [h - 5, h - 5],
        ] as const) {
          blob(c, x + bx, y + by, 2, 2, { o: g(1), f: g(7) });
          px(c, x + bx, y + by, 1, 1, g(1));
        }
      }
      return;
    }
    case 'glass':
      line(c, x + 6, y + 6, x + 10, y + 10, g(1), 3);
      line(c, x + 7, y + 7, x + 9, y + 9, g(5), 1);
      blob(c, x, y, 8, 8, { o: g(1), f: g(8) });
      blob(c, x, y, 6, 6, { o: g(3), f: g(8), h: g(9) });
      px(c, x - 3, y - 4, 2, 2, '#f4f8dc');
      if (p.fixed) {
        px(c, x - 5, y + h - 4, 10, 2, g(1));
        px(c, x - 1, y + 8, 2, h - 11, g(1));
      }
      return;
    case 'prism':
      shape(
        c,
        x - h + 4,
        y - h + 4,
        T - 8,
        T - 8,
        (u, v) => v > -1 + Math.abs(u) * 1.8,
        g(8),
        g(1),
      );
      px(c, x - 2, y - 2, 2, 6, '#f4f8dc');
      return;
    case 'pack':
      px(c, x - 8, y - 9, 16, 19, g(1));
      px(c, x - 7, y - 8, 14, 17, g(4));
      px(c, x - 7, y - 8, 14, 6, g(5));
      px(c, x - 5, y - 2, 10, 1, g(1));
      px(c, x - 2, y, 4, 3, g(1));
      px(c, x - 1, y + 1, 2, 1, g(7));
      px(c, x - 4, y - 11, 8, 3, g(1));
      px(c, x - 3, y - 10, 6, 2, g(5));
      return;
    case 'log':
      px(c, x - 11, y - 5, 21, 11, g(1));
      px(c, x - 10, y - 4, 16, 9, g(5));
      px(c, x - 10, y - 4, 16, 2, g(6));
      px(c, x - 8, y, 9, 1, g(3));
      px(c, x - 4, y + 2, 8, 1, g(3));
      blob(c, x + 7, y, 4, 5, { o: g(1), f: g(8) });
      blob(c, x + 7, y, 2, 2, { o: g(5), f: g(8) });
      return;
  }
}

function drawCloud(c: Paint, f: Frame, s: SunSparkState, cloud: { c: number; r: number }): void {
  const at = cloudAt(s, cloud);
  const { y } = mid(f, 0, cloud.r);
  // Off the far side and in again from the near one.
  for (const col of [at, at - s.cols]) {
    const x = Math.round(f.x + (col + 0.5) * f.T);
    for (const [dx, dy, r] of [
      [0, 6, 10],
      [-8, 7, 6],
      [8, 7, 6],
    ] as const)
      shape(
        c,
        x + dx - r,
        y + dy - 3,
        r * 2,
        9,
        (u, v) => u * u + v * v < 1,
        'rgba(17, 26, 16, 0.3)',
      );
    for (const [dx, dy, r] of [
      [-8, 1, 6],
      [8, 1, 6],
      [-1, -3, 8],
      [4, 2, 7],
    ] as const)
      blob(c, x + dx, y + dy, r, r - 1, { o: g(5), f: g(8), s: g(7), h: g(9) });
    for (const [dx, dy, r] of [
      [-7, 1, 4],
      [-1, -2, 6],
      [6, 1, 5],
    ] as const)
      blob(c, x + dx, y + dy, r, r - 1, { o: g(8), f: g(8), s: g(8), h: g(9) });
  }
}

const ARROW: Readonly<Record<Way, readonly (readonly [number, number, number])[]>> = {
  0: [
    [0, -2, 1],
    [-1, -1, 3],
    [-2, 0, 5],
  ],
  1: [],
  2: [
    [-2, -1, 5],
    [-1, 0, 3],
    [0, 1, 1],
  ],
  3: [],
};

function drawArrow(c: Paint, x: number, y: number, way: Way, look: 'lit' | 'can' | 'no'): void {
  const fill = look === 'lit' ? '#f4f8dc' : look === 'can' ? g(6) : g(3);
  const ink = look === 'no' ? g(2) : g(1);
  blob(c, x, y, 5, 5, { o: g(1), f: fill });
  if (way % 2 === 0) {
    for (const [dx, dy, w] of ARROW[way]) px(c, x + dx, y + dy, w, 1, ink);
    return;
  }
  const dir = way === 1 ? 1 : -1;
  for (const [k, tall] of [
    [-1, 5],
    [0, 3],
    [1, 1],
  ] as const)
    px(c, x + k * dir, y - (tall >> 1), 1, tall, ink);
}

export interface Pointed {
  piece: number;
  /** What a click there does (null: nothing). */
  move: Move | null;
}

export interface SunPicture {
  game: SunSparkState;
  ground: Paint;
  frame: Frame;
  time: number;
  calm: boolean;
  /** Under the pointer, and picked with TAB. */
  over: Pointed | null;
  picked: number | null;
  /** A move that couldn't be made: the piece shakes. */
  bump: { piece: number; move: Move; since: number } | null;
  /** Online: the pieces under other players' pointers, in their colors. */
  others: readonly { piece: number; color: string }[];
}

export function drawSun98(c: Paint, p: SunPicture): void {
  const { game: s, frame: f, time, calm } = p;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(p.ground.canvas, 0, 0);
  drawSun(c, s, f, time, calm);
  s.tinder.forEach((_, i) => !isLit(s, i) && drawTinder(c, s, f, i, time, calm));
  drawBeam(c, s, f, time, calm);
  const at = (i: number) => {
    const piece = s.pieces[i]!;
    const to = mid(f, piece.c, piece.r);
    const l = s.last;
    if (l && l.piece === i && l.move !== 'flip' && !calm) {
      const k = 1 - Math.min(1, (s.time - l.at) / 0.12);
      to.x -= Math.round(DX[l.move] * k * f.T);
      to.y -= Math.round(DY[l.move] * k * f.T);
    }
    if (p.bump?.piece === i && p.bump.since < 0.24 && !calm) {
      const off = Math.round(Math.sin(p.bump.since * 52) * 2);
      if (p.bump.move === 0 || p.bump.move === 2) to.y += off;
      else to.x += off;
    }
    return to;
  };
  s.pieces.forEach((piece, i) => {
    const { x, y } = at(i);
    drawPiece(c, piece, f, x, y);
  });
  s.tinder.forEach((_, i) => isLit(s, i) && drawTinder(c, s, f, i, time, calm));
  for (const cloud of s.clouds) drawCloud(c, f, s, cloud);

  const square = (i: number, color: string, wide = 1) => {
    const { x, y } = at(i);
    const h = Math.floor(f.T / 2);
    c.strokeStyle = color;
    c.lineWidth = wide;
    c.strokeRect(x - h + wide / 2, y - h + wide / 2, f.T - wide + 1, f.T - wide + 1);
  };
  const arrows = (i: number, lit: Move | null, only = false) => {
    const { x, y } = at(i);
    const k = Math.round(f.T / 2) + 4;
    for (const way of WAYS) {
      if (only && way !== lit) continue;
      const can = canMove(s, i, way);
      if (s.pieces[i]!.fixed) continue;
      drawArrow(
        c,
        x + DX[way] * k,
        y + DY[way] * k,
        way,
        !can ? 'no' : lit === way ? 'lit' : 'can',
      );
    }
    if (lit === 'flip') drawTurn(c, x, y);
  };
  for (const o of p.others) square(o.piece, o.color, 2);
  if (hinting(s) && (calm || Math.floor(time * 3) % 2 === 0)) {
    const first = answerOf(puzzleOf(s))[0]!;
    square(first.piece, '#f4f8dc', 2);
    arrows(first.piece, first.move, true);
  }
  const shown = p.over ?? (p.picked === null ? null : { piece: p.picked, move: null });
  if (shown) {
    square(shown.piece, '#f4f8dc');
    arrows(shown.piece, shown.move);
  }
  // The sun sets: it gets dark over the last seconds.
  const left = s.answer ? SS.duskSec : s.clock;
  const dark = s.done && s.passed[s.turns.order[s.turns.at] ?? ''] ? 0 : 1 - left / SS.duskSec;
  if (dark > 0) {
    c.fillStyle = `rgba(17, 26, 16, ${(Math.min(1, dark) * 0.6).toFixed(3)})`;
    c.fillRect(0, 0, 320, 240);
  }
}

/** A ring with an arrowhead round a mirror's middle: a click flips it. */
function drawTurn(c: Paint, x: number, y: number): void {
  for (let a = 0; a < 26; a++) {
    const t = -0.6 + (a / 26) * 4.9;
    px(c, x + Math.cos(t) * 7, y + Math.sin(t) * 7, 1, 1, '#f4f8dc');
  }
  px(c, x + 4, y - 7, 4, 1, '#f4f8dc');
  px(c, x + 7, y - 9, 1, 4, '#f4f8dc');
}

/** What a point on the scene is over: a piece, and what a click there does. */
export function pointAt(s: SunSparkState, f: Frame, p: { x: number; y: number }): Pointed | null {
  const [u, v] = [(p.x - f.x) / f.T, (p.y - f.y) / f.T];
  const on = (c: number, r: number) =>
    s.pieces.findIndex((x) => x.c === c && x.r === r && (!x.fixed || x.kind === 'mirror'));
  const [c, r] = [Math.floor(u), Math.floor(v)];
  const side = (dx: number, dy: number): Way =>
    Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : dy > 0 ? 2 : 0;
  const i = on(c, r);
  if (i >= 0) {
    const [dx, dy] = [u - c - 0.5, v - r - 0.5];
    const piece = s.pieces[i]!;
    const middle = Math.max(Math.abs(dx), Math.abs(dy)) <= SS.middle / 2;
    if (middle) return { piece: i, move: piece.kind === 'mirror' ? 'flip' : null };
    // A bolted mirror has no sides to push: anywhere on it flips it.
    return { piece: i, move: piece.fixed ? 'flip' : side(dx, dy) };
  }
  // On an arrow just outside a piece's square: that arrow's.
  for (const way of WAYS) {
    const k = on(c - DX[way], r - DY[way]);
    if (k < 0 || s.pieces[k]!.fixed) continue;
    const [dx, dy] = [u - (c - DX[way]) - 0.5, v - (r - DY[way]) - 0.5];
    const [away, along] = way % 2 ? [Math.abs(dx), Math.abs(dy)] : [Math.abs(dy), Math.abs(dx)];
    if ((away - 0.5) * f.T <= 10 && along * f.T <= 7) return { piece: k, move: way };
  }
  return null;
}
