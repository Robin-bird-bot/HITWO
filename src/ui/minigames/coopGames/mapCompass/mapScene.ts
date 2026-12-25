/**
 * Map & Compass's two pictures (89-co-op-games.md, section 8.1): a walker's,
 * close up round their own hiker, and a map reader's, the whole forest on
 * paper. The map never shows where anyone is until it's over; then everyone
 * sees it, with the ways they walked.
 */
import { BALANCE } from '../../../../config/balance';
import type { Forest } from '../../../../minigames/coopGames/mapCompass/forest';
import {
  deerAt,
  halfOf,
  walkerAt,
  type MapState,
} from '../../../../minigames/coopGames/mapCompass/logic';
import type { Spot } from '../../../../minigames/coopGames/walk';
import { g } from '../../../../minigames/greens';
import { mixHex } from '../../../../minigames/hikerColor';
import { drawHiker, drawYou } from '../hikerArt';
import { blob, layer, line, px, type Paint } from '../pixelCanvas';
import { drawCompass, drawDeer, drawFlag, drawMark, drawTree } from './mapArt';

const MC = BALANCE.coopGames.mapCompass;

export const VIEW = { w: 320, h: 240 };
/** The middle of what's between the bar and the names. */
const MIDDLE = { x: 160, y: 123 };
/** A tile, close up. */
const Z = 24;
/** Forest past each edge, so a walker never sees where it stops. */
const PAST = { x: 9, y: 7 };
const COMPASS = { x: 303, y: 208 };

const at = (p: Spot): Spot => ({
  x: Math.round((p.x + PAST.x) * Z),
  y: Math.round((p.y + PAST.y) * Z),
});

/** Everything standing in the forest, from the back to the front. */
interface Thing extends Spot {
  draw(c: Paint, x: number, y: number): void;
}
export interface MapLayers {
  of: Forest;
  ground: Paint;
  things: readonly Thing[];
}
export function layersOf(s: MapState): MapLayers {
  const f = s.forest;
  const [w, h] = [(f.w + 2 * PAST.x) * Z, (f.h + 2 * PAST.y) * Z];
  const ground = layer(w, h);
  px(ground, 0, 0, w, h, g(7));
  // Tufts of grass, scattered evenly: nothing on the ground shows the trail.
  let n = 7919;
  const next = (of: number) => (n = (n * 16807) % 2147483647) % of;
  for (let k = 0; k < (w * h) / 60; k++) {
    const [x, y] = [next(w), next(h)];
    px(ground, x, y, 1, 2, g(6));
    px(ground, x - 1, y + 1, 1, 1, g(6));
    px(ground, x + 1, y + 1, 1, 1, g(6));
  }
  const things: Thing[] = [
    ...f.trees.map((t) => ({
      ...at(t),
      draw: (c: Paint, x: number, y: number) => drawTree(c, x, y, 10 + t.r),
    })),
    ...f.marks.map((m) => ({
      ...at(m),
      draw: (c: Paint, x: number, y: number) => drawMark(c, m.kind, x, y),
    })),
  ].sort((a, b) => a.y - b.y);
  for (const t of things) t.draw(ground, t.x, t.y);
  return { of: f, ground, things };
}

interface MapPicture {
  game: MapState;
  me: number;
  colorOf(place: number): string;
  layers: MapLayers;
}

/** A walker's own view. */
export function drawWalk(c: Paint, p: MapPicture): void {
  const { game: s, me, layers } = p;
  const mine = walkerAt(me)!;
  const w = s.walkers[mine]!;
  const here = at(w);
  const cam = { x: here.x - MIDDLE.x, y: here.y - MIDDLE.y };
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(layers.ground.canvas, cam.x, cam.y, VIEW.w, VIEW.h, 0, 0, VIEW.w, VIEW.h);

  const deer = deerAt(s.forest, s.time);
  if (deer) {
    const q = at(deer);
    drawDeer(c, q.x - cam.x, q.y - cam.y);
  }
  s.forest.trails.forEach((trail, i) => {
    const q = at(trail[trail.length - 1]!);
    drawFlag(c, q.x - cam.x, q.y - cam.y, flagColor(s, p.colorOf(i * 2)));
  });
  // Everyone walking, and whatever stands in front of them.
  s.walkers
    .map((o, i) => ({ ...at(o), i, steps: o.walking }))
    .sort((a, b) => a.y - b.y)
    .forEach((o) => {
      const [x, y] = [o.x - cam.x, o.y - cam.y];
      if (x < -20 || y < -20 || x > VIEW.w + 20 || y > VIEW.h + 20) return;
      const bob = o.steps && Math.floor(s.time * 8) % 2 ? 1 : 0;
      drawHiker(c, x - 6, y - 9 - bob, p.colorOf(o.i * 2));
      for (const t of layers.things)
        if (t.y > o.y && t.y - o.y < 22 && Math.abs(t.x - o.x) < 26) {
          // Thin enough to see who's behind it.
          c.globalAlpha = 0.45;
          t.draw(c, t.x - cam.x, t.y - cam.y);
          c.globalAlpha = 1;
        }
    });
  drawYou(c, MIDDLE.x - 6, MIDDLE.y - 11, p.colorOf(me));

  const { sees } = MC.tiers[s.tier];
  if (sees) c.drawImage(duskOf(sees * Z).canvas, 0, 0);
  drawCompass(c, COMPASS.x, COMPASS.y);
}
/** With two trails, each one is its walker's color. */
const flagColor = (s: MapState, color: string): string =>
  s.walkers.length > 1 ? mixHex(color, g(0), 0.15) : g(5);

/** The dark past what a walker sees: made once. */
const dusks = new Map<number, Paint>();
function duskOf(r: number): Paint {
  let d = dusks.get(r);
  if (d) return d;
  d = layer(VIEW.w, VIEW.h);
  for (let y = 0; y < VIEW.h; y += 2)
    for (let x = 0; x < VIEW.w; x += 2) {
      const far = Math.sqrt((x + 1 - MIDDLE.x) ** 2 + (y + 1 - MIDDLE.y) ** 2) / r;
      const a = far < 0.72 ? 0.12 : far < 0.86 ? 0.4 : far < 1 ? 0.7 : 1;
      px(d, x, y, 2, 2, `rgba(17, 26, 16, ${a})`);
    }
  dusks.set(r, d);
  return d;
}

// ── The map ─────────────────────────────────────────────────────────────────

/** The paper: a tile on the map, and its top left on the scene. */
const MS = 14;
const PAPER = { x: 6, y: 24 };
const onMap = (p: Spot): Spot => ({
  x: Math.round(PAPER.x + p.x * MS),
  y: Math.round(PAPER.y + p.y * MS),
});

function dashes(c: Paint, a: Spot, b: Spot, color: string, w: number, on: number, of: number) {
  const n = Math.max(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  for (let k = 0; k <= n; k++)
    if (k % of < on)
      px(
        c,
        a.x + ((b.x - a.x) * k) / n - (w >> 1),
        a.y + ((b.y - a.y) * k) / n - (w >> 1),
        w,
        w,
        color,
      );
}

/** The map on its paper: all of it, or one reader's half. Drawn once. */
export function sheetOf(
  s: MapState,
  players: number,
  place: number,
  colorOf: (place: number) => string,
): Paint {
  const f = s.forest;
  const c = layer(VIEW.w, VIEW.h);
  const half = s.end ? null : halfOf(players, place);
  px(c, 0, 0, VIEW.w, VIEW.h, g(9));
  for (let k = 0; k < 500; k++) {
    const n = (k * 7919 + 131) % 76801;
    px(c, n % VIEW.w, Math.floor(n / VIEW.w), 1, 1, g(8));
  }
  for (const t of f.trees) {
    if (t.x < 0.2 || t.y < 0.2 || t.x > f.w - 0.2 || t.y > f.h - 0.2) continue;
    const q = onMap(t);
    blob(c, q.x, q.y, 3, 3, { o: g(8), f: g(8) });
  }
  const two = f.trails.length > 1;
  f.trails.forEach((trail, i) => {
    // A walker's own color, dark enough to read on paper.
    const color = two ? mixHex(colorOf(i * 2), g(0), 0.3) : g(4);
    for (let k = 1; k < trail.length; k++)
      dashes(c, onMap(trail[k - 1]!), onMap(trail[k]!), color, 2, 4, 6);
  });
  for (const m of [...f.marks].sort((a, b) => a.y - b.y)) {
    const q = onMap(m);
    drawMark(c, m.kind, q.x, q.y);
  }
  // On paper the deer stays where it was drawn.
  const deer = deerAt(f, 0);
  if (deer) drawDeer(c, onMap(deer).x, onMap(deer).y);
  f.trails.forEach((trail, i) => {
    const [from, to] = [onMap(trail[0]!), onMap(trail[trail.length - 1]!)];
    const color = two ? mixHex(colorOf(i * 2), g(0), 0.3) : g(1);
    line(c, from.x - 4, from.y - 4, from.x + 3, from.y + 3, color, 2);
    line(c, from.x - 4, from.y + 3, from.x + 3, from.y - 4, color, 2);
    drawFlag(c, to.x, to.y, two ? colorOf(i * 2) : g(5));
  });
  for (const [x, y, w, h] of [
    [2, 22, 316, 1],
    [2, 222, 316, 1],
    [2, 22, 1, 200],
    [317, 22, 1, 201],
  ] as const)
    px(c, x, y, w, h, g(6));
  if (half !== null) {
    // Torn down the middle: the other reader has the rest.
    for (let y = 0; y < VIEW.h; y++) {
      const edge = VIEW.w / 2 + [0, 1, 3, 2, 4, 3, 1, 2, -1, 0, -2, -1][Math.floor(y / 3) % 12]!;
      if (half === 0) px(c, edge, y, VIEW.w - edge, 1, g(2));
      else px(c, 0, y, edge, 1, g(2));
      px(c, half === 0 ? edge : edge - 1, y, 1, 1, g(1));
    }
  }
  return c;
}
/** Where START goes on the paper, for each trail. */
export function startsOf(s: MapState): Spot[] {
  return s.forest.trails.map(([p]) => {
    const q = onMap(p!);
    return { x: Math.max(18, Math.min(VIEW.w - 18, q.x)), y: q.y > 190 ? q.y - 15 : q.y + 8 };
  });
}

/** A reader's own view, and everyone's once it's over. */
export function drawMap(
  c: Paint,
  s: MapState,
  sheet: Paint,
  colorOf: (place: number) => string,
): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(sheet.canvas, 0, 0);
  if (s.end)
    s.walkers.forEach((w, i) => {
      const color = colorOf(i * 2);
      for (let k = 1; k < w.steps.length; k++) {
        const [a, b] = [w.steps[k - 1]!, w.steps[k]!];
        // Taken back to a landmark isn't walked.
        if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 1.2) continue;
        const [q, r] = [onMap({ x: a[0], y: a[1] }), onMap({ x: b[0], y: b[1] })];
        line(c, q.x, q.y, r.x, r.y, color, 2);
      }
      const q = onMap(w);
      drawHiker(c, q.x - 6, q.y - 8, color);
    });
  drawCompass(c, COMPASS.x, COMPASS.y);
}

/** The small map a bot hands a walker: their trail and the landmarks, in the corner. */
export const HANDED = { x: 5, y: 154, w: 98, h: 66 };
export function drawHanded(c: Paint, s: MapState, me: number, color: string): void {
  const k = 4;
  const { x: X, y: Y, w, h } = HANDED;
  px(c, X - 1, Y - 1, w + 2, h + 2, g(1));
  px(c, X, Y, w, h, g(9));
  const to = (p: Spot): Spot => ({
    x: Math.round(X + 5 + p.x * k),
    y: Math.round(Y + 5 + p.y * k),
  });
  const trail = s.forest.trails[walkerAt(me)!]!;
  for (let i = 1; i < trail.length; i++) dashes(c, to(trail[i - 1]!), to(trail[i]!), g(4), 1, 2, 3);
  for (const m of s.forest.marks) {
    const q = to(m);
    px(c, q.x - 1, q.y - 1, 3, 3, g(1));
    px(c, q.x, q.y, 1, 1, g(6));
  }
  const [from, end] = [to(trail[0]!), to(trail[trail.length - 1]!)];
  line(c, from.x - 2, from.y - 2, from.x + 2, from.y + 2, g(1));
  line(c, from.x - 2, from.y + 2, from.x + 2, from.y - 2, g(1));
  px(c, end.x, end.y - 6, 1, 7, g(1));
  px(c, end.x + 1, end.y - 6, 4, 3, color);
}
