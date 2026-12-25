/** Supply Line's picture each frame (89-co-op-games.md, section 6): the canyon round the basket, the same for everyone. */
import {
  metersIn,
  soon,
  waysFor,
  type SupplyState,
} from '../../../../minigames/coopGames/supplyLine/logic';
import { reach } from '../../../../minigames/coopGames/supplyLine/course';
import type { Way } from '../../../../minigames/coopGames/walk';
import { g, RED } from '../../../../minigames/greens';
import { mixHex } from '../../../../minigames/hikerColor';
import { layer, line, px, type Paint } from '../pixelCanvas';
import {
  BLOCK,
  drawBasket,
  drawCamp,
  drawClock,
  drawPost,
  drawThing,
  rockBlock,
} from './supplyArt';

export const VIEW = { w: 320, h: 240 };
/** Where the basket sits on the screen, between the bar and the names. */
const MIDDLE = { x: 150, y: 124 };
/** The whole course, small, in the bottom corner behind the basket, so it never hides what’s ahead. */
const SMALL = { w: 60, h: 58, y: 162, right: 254, left: 6 };

/** What's drawn once, kept with the course. */
export interface SupplyLayers {
  of: object;
  blocks: Map<string, Paint>;
  small: Paint;
  at(x: number, y: number): { x: number; y: number };
}
export function layersOf(s: SupplyState): SupplyLayers {
  const { legs } = s.course;
  const xs = legs.flatMap((l) => [l.x0, l.x1]);
  const ys = legs.flatMap((l) => [l.y0, l.y1]);
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  const [w, h] = [Math.max(...xs) - x0, Math.max(...ys) - y0];
  const k = Math.min((SMALL.w - 10) / w, (SMALL.h - 10) / h);
  const [ox, oy] = [(SMALL.w - w * k) / 2, (SMALL.h - h * k) / 2];
  const at = (x: number, y: number) => ({
    x: Math.round(ox + (x - x0) * k),
    y: Math.round(oy + (y - y0) * k),
  });
  const small = layer(SMALL.w, SMALL.h);
  px(small, 0, 0, SMALL.w, SMALL.h, g(1));
  px(small, 1, 1, SMALL.w - 2, SMALL.h - 2, g(2));
  for (const l of legs) {
    const [a, b] = [at(l.x0, l.y0), at(l.x1, l.y1)];
    line(small, a.x, a.y, b.x, b.y, g(6));
  }
  return { of: s.course, blocks: new Map(), small, at };
}

/** Where the camera's middle is: on the basket, a little ahead of it. */
export function lookAt(s: SupplyState): { x: number; y: number } {
  return { x: s.x + s.vx * 0.35, y: s.y + s.vy * 0.3 };
}

export interface SupplyPicture {
  game: SupplyState;
  me: number;
  colorOf(place: number): string;
  layers: SupplyLayers;
  calm: boolean;
  look: { x: number; y: number };
}

export function drawSupplyScene(c: Paint, p: SupplyPicture): void {
  const { game: s, layers, calm } = p;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  const ox = Math.round(MIDDLE.x - p.look.x);
  const oy = Math.round(MIDDLE.y - p.look.y);
  c.translate(ox, oy);
  const [x0, y0] = [-ox, -oy];
  for (let by = Math.floor(y0 / BLOCK.h); by * BLOCK.h < y0 + VIEW.h; by++)
    for (let bx = Math.floor(x0 / BLOCK.w); bx * BLOCK.w < x0 + VIEW.w; bx++) {
      const key = `${bx},${by}`;
      let pic = layers.blocks.get(key);
      if (!pic) layers.blocks.set(key, (pic = rockBlock(s.course, bx, by)));
      c.drawImage(pic.canvas, bx * BLOCK.w, by * BLOCK.h);
    }
  const seen = (x: number, y: number, by = 50) =>
    x > x0 - by && x < x0 + VIEW.w + by && y > y0 - by && y < y0 + VIEW.h + by;

  s.course.posts.forEach((o, i) => {
    if (seen(o.x, o.y)) drawPost(c, Math.round(o.x), Math.round(o.y), i <= s.post);
  });
  const end = s.course.legs[s.course.legs.length - 1]!;
  if (seen(end.x1, end.y1)) drawCamp(c, Math.round(end.x1), Math.round(end.y1));

  const time = s.time;
  const nearby = s.course.legs.filter((_, i) => Math.abs(i - s.leg) <= 4);
  for (const o of s.course.things) {
    const b = reach(o);
    if (seen(b.x + b.w / 2, b.y + b.h / 2, 110)) drawThing(c, o, time, calm, nearby);
  }
  s.course.clocks.forEach((o, i) => {
    if (!s.taken[i] && seen(o.x, o.y)) drawClock(c, o.x, o.y);
  });

  // The line, from the last post, and the basket on it.
  const [x, y] = [Math.round(s.x), Math.round(s.y)];
  const post = s.course.posts[s.post]!;
  // It follows the canyon round its corners.
  let [fromX, fromY] = [Math.round(post.x), Math.round(post.y) - 12];
  s.course.legs.forEach((l, i) => {
    if (i > s.leg || l.at <= post.at || l.at >= s.at) return;
    const [toX, toY] = [Math.round(l.x0), Math.round(l.y0) - 12];
    line(c, fromX, fromY, toX, toY, g(3));
    [fromX, fromY] = [toX, toY];
  });
  line(c, fromX, fromY, x, y - 12, g(3));
  const hurt = s.time - s.hitAt < 0.5 && !s.back;
  const shake = hurt && !calm ? (Math.floor(s.time * 30) % 2 ? 1 : -1) : 0;
  drawBasket(c, x + shake, y);
  if (hurt) {
    for (const [dx, dy] of [
      [-4, -3],
      [3, -4],
      [4, 3],
      [-3, 4],
    ] as const)
      px(c, s.hitX + dx, s.hitY + dy, 2, 2, RED);
  }
  if (!s.end && !s.back) drawWays(c, p, x, y);

  c.setTransform(1, 0, 0, 1, 0, 0);
  drawSmall(c, s, layers);
}

/** Everyone's directions round the basket, in their color: lit while they're held, and yours bigger. */
function drawWays(c: Paint, p: SupplyPicture, x: number, y: number): void {
  const { game: s } = p;
  s.held.forEach((held, place) => {
    const color = p.colorOf(place);
    for (const way of waysFor(s.held.length, place)) {
      const on = held.includes(way);
      const far = 16 + (on ? 2 : 0);
      const [dx, dy] = [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ][way]!;
      arrow(
        c,
        x + dx! * far,
        y - 2 + dy! * far,
        way,
        place === p.me ? 4 : 3,
        on ? color : mixHex(color, g(8), 0.3),
        on ? g(1) : g(4),
      );
    }
  });
}
function arrow(
  c: Paint,
  x: number,
  y: number,
  way: Way,
  size: number,
  fill: string,
  edge: string,
): void {
  for (let pass = 0; pass < 2; pass++) {
    const grow = pass ? 0 : 1;
    for (let k = -grow; k < size + grow; k++) {
      const half = Math.max(0, k + grow);
      const col = pass ? fill : edge;
      if (way === 0) px(c, x - half, y - size + k + 1, 2 * half + 1, 1, col);
      if (way === 2) px(c, x - half, y + size - k - 1, 2 * half + 1, 1, col);
      if (way === 1) px(c, x + size - k - 1, y - half, 1, 2 * half + 1, col);
      if (way === 3) px(c, x - size + k + 1, y - half, 1, 2 * half + 1, col);
    }
  }
}

/** Is the canyon going back to the west here? Up and down goes with the last stretch that went across. */
function headsWest(s: SupplyState): boolean {
  for (let i = s.leg; i >= 0; i--) {
    const l = s.course.legs[i]!;
    if (Math.abs(l.x1 - l.x0) > 1) return l.x1 < l.x0;
  }
  return false;
}

/** The whole course in the corner: what's done, camp, and the basket. */
function drawSmall(c: Paint, s: SupplyState, layers: SupplyLayers): void {
  const X = headsWest(s) ? SMALL.right : SMALL.left;
  const Y = SMALL.y;
  c.drawImage(layers.small.canvas, X, Y);
  const dot = (x: number, y: number) => {
    const p = layers.at(x, y);
    return { x: X + p.x, y: Y + p.y };
  };
  for (const l of s.course.legs) {
    if (l.at >= s.at) break;
    const k = Math.min(1, (s.at - l.at) / l.len);
    const [a, b] = [dot(l.x0, l.y0), dot(l.x0 + (l.x1 - l.x0) * k, l.y0 + (l.y1 - l.y0) * k)];
    line(c, a.x, a.y, b.x, b.y, g(9));
  }
  const last = s.course.legs[s.course.legs.length - 1]!;
  const camp = dot(last.x1, last.y1);
  px(c, camp.x - 1, camp.y - 2, 3, 3, g(9));
  const me = dot(s.x, s.y);
  px(c, me.x - 2, me.y - 2, 5, 5, g(1));
  px(c, me.x - 1, me.y - 1, 3, 3, '#E9B44C');
}

/** For its sounds: is a gust about to blow on the basket? */
export const windNear = (s: SupplyState): boolean =>
  s.course.things.some(
    (o) =>
      o.k === 'gust' &&
      soon(o, s.time, 0.3) &&
      s.x > o.x - 30 &&
      s.x < o.x + o.w + 30 &&
      s.y > o.y - 30 &&
      s.y < o.y + o.h + 30,
  );
/** Meters to go, for the bar. */
export const toCamp = (s: SupplyState): number => metersIn(s);
