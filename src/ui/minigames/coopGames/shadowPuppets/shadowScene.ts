/**
 * Shadow Puppets' picture (89-co-op-games.md, section 9; mock-up
 * 89-shadow.png), in the LCD greens: the tent wall lit by a lantern, the
 * shape to make as a faint outline, and everyone's shadows on it in one dark
 * green. The hikers stand under their own parts of the wall.
 */
import {
  lineAt,
  rightNow,
  shownNow,
  targetNow,
  wallOf,
  type ShadowState,
  type Target,
} from '../../../../minigames/coopGames/shadowPuppets/logic';
import type { Part } from '../../../../minigames/coopGames/shadowPuppets/shapes';
import { g, RED } from '../../../../minigames/greens';
import { drawHiker, drawYou } from '../hikerArt';
import { layer, line, px, type Paint } from '../pixelCanvas';

export const VIEW = { w: 320, h: 240 };
/** The wall's foot, and the lantern in the middle of it. */
const FOOT = 150;
const LANTERN = 160;
/** The MAKE THIS card: its picture, under its words. */
export const CARD = { x: 26, y: 24, w: 104, h: 44, head: 9 };
/** They walk to their new places this fast at Tier V (s). */
const WALK_SEC = 0.7;

/** The tent wall, lit from its foot, and the ground under it. */
export function tentWall(): Paint {
  const c = layer(VIEW.w, VIEW.h);
  px(c, 0, 0, VIEW.w, VIEW.h, g(2));
  for (let y = 0; y < FOOT; y++)
    for (let x = 16; x < 304; x++) {
      const d = Math.sqrt(((x - 160) / 1.6) ** 2 + (y - FOOT) ** 2);
      const k =
        (x + y) % 2 && Math.abs(d - 104) < 2 ? 8 : d < 104 ? 9 : d < 134 ? 8 : d < 164 ? 7 : 6;
      px(c, x, y, 1, 1, g(k));
    }
  for (let k = 0; k < 9; k++) px(c, 40 + k * 30, 0, 1, FOOT, 'rgba(82, 101, 63, 0.25)');
  for (const k of [-1, 0, 1]) {
    line(c, 16 + k, FOOT, 58 + k, 0, g(1));
    line(c, 304 + k, FOOT, 262 + k, 0, g(1));
  }
  px(c, 0, FOOT, VIEW.w, VIEW.h - FOOT, g(1));
  return c;
}

const cell = (x: number, y: number): number => y * 1024 + x;
/** Each pixel of a shape, and whether it's on its edge. */
function each(all: ReadonlySet<number>, draw: (x: number, y: number, edge: boolean) => void): void {
  for (const k of all) {
    const [x, y] = [k % 1024, Math.floor(k / 1024)];
    draw(
      x,
      y,
      !(
        all.has(cell(x - 1, y)) &&
        all.has(cell(x + 1, y)) &&
        all.has(cell(x, y - 1)) &&
        all.has(cell(x, y + 1))
      ),
    );
  }
}

/** The wall's shapes: drawn once, and again when a hand changes. */
function shapesLayer(s: ShadowState): Paint {
  const c = layer(VIEW.w, FOOT);
  const t = targetNow(s);
  const lit = s.litAt !== null;
  each(wallOf(t, t.parts), (x, y, edge) => {
    if (edge ? (x + y) % 3 : (x + y) % 4 === 0) px(c, x, y, 1, 1, g(edge ? 4 : 7));
  });
  // Out of time, the answer: what wasn't there is outlined in red.
  const right = rightNow(s);
  const lost = !!s.end && !s.end.won;
  const shown: readonly (Part | null)[] = lost ? t.parts : shownNow(s);
  each(wallOf(t, shown), (x, y, edge) =>
    px(c, x, y, 1, 1, lit ? g(edge ? 1 : 9) : g(edge ? 0 : lost ? 4 : 2)),
  );
  shown.forEach((p, i) => {
    if (!p || lit) return;
    const own = wallOf(
      t,
      shown.map((o, k) => (k === i ? o : null)),
    );
    if (lost ? right[i] : !right[i]) return;
    // A right hand glows: a bright line just inside its dark edge.
    const inside = new Set<number>();
    each(own, (x, y, edge) => {
      if (!edge) inside.add(cell(x, y));
      else px(c, x, y, 1, 1, lost ? RED : g(0));
    });
    if (!lost)
      each(inside, (x, y, edge) => {
        if (edge) px(c, x, y, 1, 1, g(8));
      });
  });
  return c;
}

/** The shape to make, small and solid. */
export function cardLayer(t: Target): Paint {
  const { w } = CARD;
  const h = CARD.h - CARD.head;
  const c = layer(w, h);
  const all = wallOf(t, t.parts);
  let [x0, x1, y0, y1] = [999, 0, 999, 0];
  each(all, (x, y) => {
    x0 = Math.min(x0, x);
    x1 = Math.max(x1, x);
    y0 = Math.min(y0, y);
    y1 = Math.max(y1, y);
  });
  const k = Math.max(2, (x1 - x0 + 1) / (w - 8), (y1 - y0 + 1) / (h - 5));
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = cell(
        Math.round(cx + (x - w / 2 + 0.5) * k),
        Math.round(cy + (y - h / 2 + 0.5) * k),
      );
      if (all.has(at)) px(c, x, y, 1, 1, g(1));
    }
  return c;
}

/** Where a player stands: under the middle of their own hands, beside the lantern. */
function standsAt(t: Target, place: number): number {
  const mine = t.spots.filter((o) => o.place === place);
  const x = mine.reduce((n, o) => n + o.x, 0) / (mine.length || 1);
  const off = x - LANTERN;
  return Math.abs(off) >= 15 ? x : LANTERN + (off < 0 ? -15 : 15);
}

/** What's drawn once and kept until it changes. */
export interface ShadowLayers {
  wall: Paint;
  shapes: { of: string; paint: Paint } | null;
  card: { of: Target; paint: Paint } | null;
}
export const newLayers = (): ShadowLayers => ({ wall: tentWall(), shapes: null, card: null });

export interface ShadowPicture {
  game: ShadowState;
  me: number;
  colorOf(place: number): string;
  layers: ShadowLayers;
  calm: boolean;
}
export function drawShadowScene(c: Paint, { game: s, me, colorOf, layers, calm }: ShadowPicture) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(layers.wall.canvas, 0, 0);
  const t = targetNow(s);
  const lit = s.litAt === null ? null : s.time - s.litAt;

  if (lit !== null) {
    // The lantern dims, and the shape they've made shines.
    px(c, 16, 0, 288, FOOT, `rgba(17, 26, 16, ${Math.min(0.55, lit * 3)})`);
    const near = calm ? 14 : 8 + Math.min(1, lit / 0.5) * 14;
    const [lo, hi] = [t.spots[0]!.x - t.r, t.spots.at(-1)!.x + t.r];
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const [dx, dy] = [Math.cos(a), Math.sin(a)];
      const [rx, ry] = [(hi - lo) / 2 + near, t.r + near];
      const x = (lo + hi) / 2;
      line(c, x + dx * rx, 103 + dy * ry, x + dx * (rx + 8), 103 + dy * (ry + 8), g(9));
    }
  }
  const of = `${s.round} ${lit !== null} ${!!s.end} ${JSON.stringify(s.hands)}`;
  if (layers.shapes?.of !== of) layers.shapes = { of, paint: shapesLayer(s) };
  c.drawImage(layers.shapes.paint.canvas, 0, 0);

  if (layers.card?.of !== t) layers.card = { of: t, paint: cardLayer(t) };
  px(c, CARD.x - 2, CARD.y - 2, CARD.w + 4, CARD.h + 4, g(1));
  px(c, CARD.x, CARD.y + CARD.head, CARD.w, CARD.h - CARD.head, g(9));
  c.drawImage(layers.card.paint.canvas, CARD.x, CARD.y + CARD.head);

  // The lantern, flickering a little.
  const flick = calm ? 0 : Math.floor(s.time * 5) % 3 ? 0 : 1;
  px(c, LANTERN - 6, FOOT - 15, 12, 14, g(1));
  px(c, LANTERN - 4, FOOT - 13, 8, 10, g(flick ? 8 : 9));
  px(c, LANTERN - 2, FOOT - 18, 4, 3, g(1));

  // A line on the ground under each hand's part of the wall, and the hikers.
  const go = s.round && !calm ? Math.min(1, (s.time - s.since) / WALK_SEC) : 1;
  const was = s.targets[s.round - 1];
  for (const o of t.spots) px(c, o.x - 8, FOOT + 1, 16, 2, colorOf(o.place));
  for (const place of lineAt(t)) {
    const to = standsAt(t, place);
    const from = was ? standsAt(was, place) : to;
    const x = Math.round(from + (to - from) * go);
    const bob = go < 1 && from !== to && Math.floor(s.time * 8) % 2 ? 1 : 0;
    drawHiker(c, x - 6, FOOT - 11 - bob, colorOf(place));
    if (place === me && !s.end) drawYou(c, x - 6, FOOT - 13 - bob, colorOf(place));
  }
}
