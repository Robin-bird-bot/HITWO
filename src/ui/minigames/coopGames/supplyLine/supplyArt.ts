/**
 * Supply Line's pictures (89-co-op-games.md, sections 6 and 12; mock-up
 * 89-supply.png), in the LCD greens: canyon rock in bands with the open air
 * cut through it, and what's in the way.
 */
import {
  apartSq,
  type Air,
  type Course,
  type Thing,
} from '../../../../minigames/coopGames/supplyLine/course';
import { boxNow, during, soon } from '../../../../minigames/coopGames/supplyLine/logic';
import { g } from '../../../../minigames/greens';
import { blob, layer, line, px, stamp, type Paint } from '../pixelCanvas';

/** The rock is drawn in blocks this size, each once. */
export const BLOCK = { w: 80, h: 80 };

/** A few numbers from a spot, the same every time. */
const speck = (x: number, y: number): number => {
  const n = (x * 374761393 + y * 668265263) | 0;
  return ((n ^ (n >>> 13)) * 1274126177) >>> 0;
};

/** One block of the canyon. */
export function rockBlock(course: Course, bx: number, by: number): Paint {
  const c = layer(BLOCK.w, BLOCK.h);
  const [ox, oy] = [bx * BLOCK.w, by * BLOCK.h];
  const reach = (a: Air) =>
    Math.max(a.x0, a.x1) + a.r + 4 > ox &&
    Math.min(a.x0, a.x1) - a.r - 4 < ox + BLOCK.w &&
    Math.max(a.y0, a.y1) + a.r + 4 > oy &&
    Math.min(a.y0, a.y1) - a.r - 4 < oy + BLOCK.h;
  const air = [...course.legs, ...course.pockets].filter(reach);
  const img = c.createImageData(BLOCK.w, BLOCK.h);
  const paint = (i: number, hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    img.data[i] = n >> 16;
    img.data[i + 1] = (n >> 8) & 255;
    img.data[i + 2] = n & 255;
    img.data[i + 3] = 255;
  };
  for (let y = 0; y < BLOCK.h; y++)
    for (let x = 0; x < BLOCK.w; x++) {
      const [X, Y] = [ox + x, oy + y];
      // How far into the rock: below 0 is open air.
      let deep = 99;
      for (const a of air) deep = Math.min(deep, Math.sqrt(apartSq(a, X, Y)) - a.r);
      paint((y * BLOCK.w + x) * 4, deep < 0 ? sky(X, Y, deep) : rock(X, Y, deep));
    }
  c.putImageData(img, 0, 0);
  return c;
}
/** The open air, with cliffs far off, and a lit edge by the walls. */
function sky(x: number, y: number, deep: number): string {
  if (deep > -1.5) return g(9);
  const n = speck(x >> 2, y);
  return n % 53 === 0 ? g(7) : g(8);
}
/** Rock in bands, darker at its edge. */
function rock(x: number, y: number, deep: number): string {
  if (deep < 2) return g(1);
  if (deep < 4) return g(2);
  const n = speck(x >> 2, y);
  if (n % 61 === 0) return g(2);
  if (n % 47 === 0) return g(5);
  return ((Math.floor(y / 7) % 3) + 3) % 3 === 1 ? g(4) : g(3);
}

/** A post by the line: its flag is up once it's been reached. */
export function drawPost(c: Paint, x: number, y: number, reached: boolean): void {
  px(c, x - 1, y - 14, 3, 18, g(1));
  px(c, x, y - 13, 1, 16, g(5));
  if (reached) {
    px(c, x + 2, y - 14, 7, 5, g(1));
    px(c, x + 2, y - 13, 6, 3, g(9));
  } else {
    px(c, x + 2, y - 9, 3, 6, g(1));
    px(c, x + 2, y - 9, 2, 5, g(6));
  }
}

/** Camp: a tent and a landing, at the end of the line. */
export function drawCamp(c: Paint, x: number, y: number): void {
  px(c, x - 6, y + 8, 34, 3, g(1));
  px(c, x - 5, y + 8, 32, 1, g(5));
  for (let k = 0; k < 13; k++) {
    px(c, x + 14 - k, y - 6 + k, 2 * k + 2, 1, k % 4 === 3 ? g(5) : g(6));
    px(c, x + 13 - k, y - 6 + k, 1, 1, g(1));
    px(c, x + 16 + k, y - 6 + k, 1, 1, g(1));
  }
  for (let k = 0; k < 7; k++) px(c, x + 14 - (k >> 1), y + k, 2 + 2 * (k >> 1), 1, g(1));
}

/** A clock, with its `+5` under it. */
export function drawClock(c: Paint, x: number, y: number): void {
  stamp(c, 'supply.plus5', 9, 7, x - 4, y + 7, (p) => {
    px(p, 0, 0, 9, 7, g(1));
    px(p, 1, 3, 3, 1, g(9));
    px(p, 2, 2, 1, 3, g(9));
    ['111', '100', '110', '001', '110'].forEach((r, j) =>
      [...r].forEach((on, i) => on === '1' && px(p, 5 + i, 1 + j, 1, 1, g(9))),
    );
  });
  stamp(c, 'supply.clock', 11, 11, x - 5, y - 5, (p) => {
    blob(p, 5, 5, 5, 5, { o: g(1), f: g(9), s: g(8) });
    px(p, 5, 2, 1, 4, g(1));
    px(p, 5, 5, 3, 1, g(1));
  });
}

/** The basket, its ropes and what it carries. */
export function drawBasket(c: Paint, x: number, y: number): void {
  stamp(c, 'supply.basket', 17, 20, x - 8, y - 13, (p) => {
    px(p, 7, 0, 3, 3, g(1));
    line(p, 7, 2, 2, 8, g(1));
    line(p, 9, 2, 14, 8, g(1));
    px(p, 3, 5, 5, 4, g(1));
    px(p, 4, 6, 3, 3, g(4));
    px(p, 8, 4, 5, 5, g(1));
    px(p, 9, 5, 3, 4, g(9));
    px(p, 1, 8, 15, 11, g(1));
    px(p, 2, 9, 13, 9, g(6));
    for (let k = 0; k < 3; k++) px(p, 2, 11 + k * 3, 13, 1, g(5));
    px(p, 5, 9, 1, 9, g(5));
    px(p, 11, 9, 1, 9, g(5));
  });
}

/** `air`: where the canyon’s open, so the wind stays out of the rock. */
export function drawThing(
  c: Paint,
  o: Thing,
  time: number,
  calm: boolean,
  air: readonly Air[],
): void {
  const b = boxNow(o, time);
  switch (o.k) {
    case 'branch': {
      px(c, o.x, o.y, o.w, o.h, g(1));
      px(c, o.x + 1, o.y + 1, o.w - 2, o.h - 2, g(4));
      const up = o.from === 0 || o.from === 2;
      if (up) px(c, o.x + 1, o.y + 1, 1, o.h - 2, g(5));
      else px(c, o.x + 1, o.y + 1, o.w - 2, 1, g(5));
      // Leaves at its end.
      const tip =
        o.from === 0
          ? { x: o.x + 3, y: o.y + o.h - 4 }
          : o.from === 2
            ? { x: o.x + 3, y: o.y + 3 }
            : { x: o.from === 3 ? o.x + o.w - 4 : o.x + 3, y: o.y + 3 };
      blob(c, tip.x, tip.y, 4, 3, { o: g(1), f: g(4), s: g(3), h: g(5) });
      return;
    }
    case 'bird': {
      if (!b) return;
      const [x, y] = [Math.round(b.x + 4), Math.round(b.y + 2)];
      const up = calm || Math.floor(time * 6) % 2 === 0;
      px(c, x - 1, y - 1, 3, 3, g(1));
      if (up) {
        px(c, x - 4, y - 3, 2, 1, g(1));
        px(c, x - 3, y - 2, 3, 1, g(1));
        px(c, x + 3, y - 3, 2, 1, g(1));
        px(c, x + 1, y - 2, 3, 1, g(1));
      } else {
        px(c, x - 4, y + 1, 3, 1, g(1));
        px(c, x + 2, y + 1, 3, 1, g(1));
      }
      px(c, x, y, 1, 1, g(9));
      return;
    }
    case 'swing': {
      if (!b) return;
      const [x, y] = [Math.round(b.x), Math.round(b.y)];
      const hang = Math.round((o.a.x + o.b.x) / 2);
      line(c, hang - 3, Math.round(o.top), x + 3, y, g(1));
      line(c, hang + 3, Math.round(o.top), x + 10, y, g(1));
      px(c, x, y, 14, 8, g(1));
      px(c, x + 1, y + 1, 12, 6, g(4));
      px(c, x + 1, y + 2, 10, 1, g(5));
      px(c, x + 2, y + 5, 7, 1, g(3));
      px(c, x + 11, y + 1, 2, 6, g(7));
      return;
    }
    case 'rock': {
      if (b) {
        const [x, y] = [Math.round(b.x + 4), Math.round(b.y + 4)];
        blob(c, x, y, 4, 4, { o: g(1), f: g(6), s: g(5), h: g(8) });
        if (!calm) for (const dx of [-3, 0, 3]) px(c, x + dx, y - 12 - (dx ? 0 : 3), 1, 5, g(9));
      } else if (soon(o, time)) {
        // Dust and pebbles where it's about to fall.
        const k = calm ? 0 : Math.floor(time * 12) % 3;
        px(c, o.x - 4, o.y0 + 6 + k, 2, 2, g(1));
        px(c, o.x + 1, o.y0 + 8 - k, 2, 2, g(4));
        px(c, o.x + 4, o.y0 + 6 + k * 2, 1, 1, g(1));
      }
      return;
    }
    case 'waterfall': {
      const flow = calm ? 0 : Math.floor(time * 22);
      const x = Math.round(o.x);
      if (b) {
        for (let y = Math.round(b.y); y < b.y + b.h; y++) {
          const k = (((y - flow) % 6) + 6) % 6;
          px(c, x, y, o.w, 1, k < 3 ? g(9) : g(7));
          px(c, x, y, 1, 1, g(5));
          px(c, x + o.w - 1, y, 1, 1, g(5));
          if (k === 1) px(c, x + 3, y, 3, 1, g(6));
        }
      } else {
        // A trickle; more of it when it's about to pour.
        const drops = soon(o, time) ? 5 : 1;
        for (let i = 0; i < drops; i++) {
          const y = (flow * 1.5 + i * 23) % o.h;
          px(c, x + 2 + ((i * 3) % 6), Math.round(o.y + y), 1, 4, g(5));
        }
      }
      return;
    }
    case 'gust': {
      const p = during(o, time);
      const near = p === null && soon(o, time, 0.6);
      if (p === null && !near) return;
      const [dx, dy] = [
        o.way === 1 ? 1 : o.way === 3 ? -1 : 0,
        o.way === 2 ? 1 : o.way === 0 ? -1 : 0,
      ];
      const count = near ? 4 : 11;
      const run = calm ? 0 : time * (near ? 40 : 120);
      for (let i = 0; i < count; i++) {
        const n = speck(i, Math.round(o.x));
        const sx = (n % 1000) / 1000;
        const sy = ((n >>> 10) % 1000) / 1000;
        const x = o.x + ((((sx * o.w + dx * run) % o.w) + o.w) % o.w);
        const y = o.y + ((((sy * o.h + dy * run) % o.h) + o.h) % o.h);
        const open = (px: number, py: number) =>
          air.some((a) => apartSq(a, px, py) < (a.r - 1) ** 2);
        if (!open(x, y) || !open(x + (dx ? 9 : 0), y + (dy ? 9 : 0))) continue;
        px(c, x, y, dx ? 9 : 1, dy ? 9 : 1, i % 3 ? g(5) : g(4));
      }
    }
  }
}
