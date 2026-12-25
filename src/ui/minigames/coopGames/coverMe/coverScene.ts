/**
 * Cover Me!'s picture (89-co-op-games.md, section 11; mock-up 89-cover.png),
 * in the LCD greens: the clearing and its huckleberry bushes, wasps, hornets
 * and pinecones, and a crosshair in the slingshot's own color.
 */
import { BALANCE } from '../../../../config/balance';
import type { CoverState, Wasp } from '../../../../minigames/coopGames/coverMe/logic';
import { pickerAt, shooterAt } from '../../../../minigames/coopGames/coverMe/logic';
import type { Spot } from '../../../../minigames/coopGames/walk';
import { g, RED } from '../../../../minigames/greens';
import { drawHiker, drawYou } from '../hikerArt';
import { blob, layer, line, px, stamp, type Paint } from '../pixelCanvas';
import { drawGrass, drawTree } from '../woods';

const CM = BALANCE.coopGames.coverMe;
export const VIEW = { w: 320, h: 240 };

/** The clearing, with trees round its edge. */
export function clearing(): Paint {
  const c = layer(VIEW.w, VIEW.h);
  drawGrass(c, VIEW.w, VIEW.h);
  for (const [x, y, r] of [
    [2, 52, 12],
    [-2, 118, 10],
    [4, 186, 13],
    [318, 44, 13],
    [322, 104, 11],
    [316, 168, 12],
    [100, 20, 11],
    [214, 18, 12],
  ] as const)
    drawTree(c, x, y, r);
  return c;
}

/** Where the berries hang on a bush. */
const BERRIES: readonly Spot[] = [
  { x: -4, y: -4 },
  { x: 4, y: -1 },
  { x: -1, y: 4 },
  { x: 3, y: -7 },
];
function drawBush(c: Paint, x: number, y: number, berries: number): void {
  stamp(c, `cover bush ${berries}`, 28, 28, x - 14, y - 14, (b) => {
    px(b, 5, 21, 19, 3, 'rgba(17, 26, 16, 0.35)');
    blob(b, 14, 13, 10, 9, { o: g(1), f: berries ? g(4) : g(5), s: g(3), h: g(5) });
    for (const [dx, dy] of [
      [-6, 0],
      [1, -3],
      [6, 4],
      [-2, 6],
    ] as const)
      px(b, 14 + dx, 13 + dy, 2, 1, g(3));
    for (const p of BERRIES.slice(0, berries)) {
      px(b, 13 + p.x, 12 + p.y, 3, 3, g(1));
      px(b, 13 + p.x, 12 + p.y, 2, 2, g(9));
    }
  });
}

/** A wasp, or a hornet half as big again: its head to the right, or the left. */
function drawWasp(c: Paint, w: Wasp, time: number): void {
  const big = w.hornet;
  const [rx, ry] = big ? [8, 5] : [5, 3];
  const left = w.vx < 0;
  const wing = Math.floor(time * 16 + w.id) % 2;
  stamp(c, `cover wasp ${big} ${left} ${wing} ${w.left}`, 30, 24, w.x - 15, w.y - 12, (b) => {
    const X = (x: number, n = 1) => (left ? 29 - x - (n - 1) : x);
    const [cx, cy] = [14, 13];
    // Wings, up and down.
    const lift = wing ? 3 : 0;
    blob(b, left ? 15 : 14, cy - ry - 2 + (lift ? 1 : 0), big ? 4 : 3, wing ? 1 : 3, {
      o: g(4),
      f: g(9),
    });
    blob(b, left ? 29 - cx : cx, cy, rx, ry, { o: g(1), f: g(8), h: g(9) });
    for (let k = -rx + 2; k <= rx - 3; k += 3)
      for (let y = -ry; y <= ry; y++)
        if ((k * k) / (rx + 0.5) ** 2 + (y * y) / (ry + 0.5) ** 2 <= 1)
          px(b, X(cx + k), cy + y, 1, 1, g(1));
    blob(b, X(cx + rx + 1), cy, big ? 3 : 2, big ? 3 : 2, { o: g(1), f: g(2) });
    px(b, X(cx + rx + 2), cy - 1, 1, 1, big ? RED : g(9));
    px(b, X(cx - rx - 2, 2), cy, 2, 1, big ? RED : g(1));
    if (big && w.left < 2)
      for (const k of [-3, 0, 3]) px(b, X(cx + k), cy - 2 + (k % 2), 1, 3, RED);
  });
}

const burst = (c: Paint, p: Spot, near: number, long: number, color: string): void => {
  for (let k = 0; k < 8; k++) {
    const [dx, dy] = [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)];
    line(
      c,
      p.x + dx * near,
      p.y + dy * near,
      p.x + dx * (near + long),
      p.y + dy * (near + long),
      color,
    );
  }
};
function crosshair(c: Paint, p: Spot, color: string): void {
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    px(c, p.x + Math.cos(a) * 7, p.y + Math.sin(a) * 7, 1, 1, color);
  }
  for (const [dx, dy, w, h] of [
    [-11, 0, 6, 1],
    [6, 0, 6, 1],
    [0, -11, 1, 6],
    [0, 6, 1, 6],
  ] as const)
    px(c, p.x + dx, p.y + dy, w, h, color);
}

export interface CoverPicture {
  game: CoverState;
  me: number;
  colorOf(place: number): string;
  ground: Paint;
  /** Where this player's slingshot points. */
  aim: Spot | null;
}
export function drawCoverScene(
  c: Paint,
  { game: s, me, colorOf, ground, aim }: CoverPicture,
): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(ground.canvas, 0, 0);

  const things: { y: number; draw(): void }[] = [
    ...s.bushes.map((b) => ({ y: b.y, draw: () => drawBush(c, b.x, b.y, b.berries) })),
    ...s.pickers.map((p, i) => ({
      y: p.y,
      draw: () => {
        const hurt = p.stungAt !== null && s.time < p.stungAt + CM.safeSec;
        // Safe for a moment after a sting: they blink.
        if (hurt && Math.floor(s.time * 10) % 2) return;
        const walks = p.held.length > 0 && !s.end;
        const bob = walks && Math.floor(s.time * 8) % 2 ? 1 : 0;
        drawHiker(c, p.x - 6, p.y - 7 - bob, colorOf(i * 2));
        if (p.bush !== null && !s.end) {
          px(c, p.x - 8, p.y + 7, 16, 4, g(1));
          px(c, p.x - 7, p.y + 8, 14 * Math.min(1, p.picking / CM.pickSec), 2, colorOf(i * 2));
        }
      },
    })),
    ...s.shooters.map((o, i) => ({
      y: o.y,
      draw: () => {
        const back = o.at !== null && s.time - o.at < 0.15 ? 1 : 0;
        const color = colorOf(i * 2 + 1);
        drawHiker(c, o.x - 6, o.y - 6 + back, color);
        // The slingshot, its band pulled back until it's ready.
        const at = { x: o.x + 7, y: o.y - 9 };
        px(c, at.x + 2, at.y + 4, 2, 6, g(1));
        px(c, at.x, at.y, 1, 5, g(1));
        px(c, at.x + 5, at.y, 1, 5, g(1));
        const wait = o.at !== null && s.time < o.at + CM.fireSec;
        px(c, at.x + 1, at.y + (wait ? 0 : 3), 4, 1, wait ? g(4) : color);
        if (!wait) px(c, at.x + 2, at.y + 2, 2, 2, g(2));
      },
    })),
  ];
  things.sort((a, b) => a.y - b.y).forEach((t) => t.draw());

  // Wasps: a shadow each, and a shake just before one dives.
  const { nearSec } = CM.tiers[s.tier];
  for (const w of s.wasps) {
    px(c, w.x - (w.hornet ? 6 : 4), w.y + 10, w.hornet ? 12 : 8, 2, 'rgba(17, 26, 16, 0.3)');
    const soon = w.mode === 'near' && s.time - w.since > nearSec - 0.4;
    const shake = soon ? (Math.floor(s.time * 30) % 2) * 2 - 1 : 0;
    drawWasp(c, { ...w, x: Math.round(w.x + shake), y: Math.round(w.y) }, s.time);
    // A line behind a dive.
    if (w.mode === 'dive') {
      const v = Math.sqrt(w.vx * w.vx + w.vy * w.vy) || 1;
      for (const k of [11, 15, 19]) px(c, w.x - (w.vx / v) * k, w.y - (w.vy / v) * k, 2, 1, g(9));
    }
  }
  for (const o of s.cones) {
    // It arcs over the clearing.
    const all = Math.sqrt((o.to.x - o.from.x) ** 2 + (o.to.y - o.from.y) ** 2) || 1;
    const gone = Math.sqrt((o.x - o.from.x) ** 2 + (o.y - o.from.y) ** 2) / all;
    const high = Math.sin(Math.PI * gone) * Math.min(14, all * 0.1);
    px(c, o.x - 1, o.y + 4, 3, 1, 'rgba(17, 26, 16, 0.3)');
    blob(c, Math.round(o.x), Math.round(o.y - high), 2, 3, { o: g(1), f: g(3) });
    if (shooterAt(me) !== o.by) crosshair(c, o.to, colorOf(o.by * 2 + 1));
  }

  for (const p of s.puffs) {
    const t = (s.time - p.at) / CM.puffSec;
    if (p.kind === 'berry') {
      px(c, p.x - 1, p.y - 14 - t * 12, 4, 4, g(1));
      px(c, p.x, p.y - 13 - t * 12, 2, 2, g(9));
    } else if (p.kind === 'sting') {
      burst(c, p, 6 + t * 5, 4, RED);
      // The berries they dropped.
      for (const k of [-1, 1]) {
        px(c, p.x + k * (5 + t * 9) - 1, p.y - 4 + t * t * 18, 4, 4, g(1));
        px(c, p.x + k * (5 + t * 9), p.y - 3 + t * t * 18, 2, 2, g(9));
      }
    } else burst(c, p, 4 + t * 7, p.kind === 'pop' ? 5 : 3, p.kind === 'pop' ? g(9) : g(1));
  }

  if (s.end) return;
  const mine = pickerAt(me);
  if (mine !== null) {
    const p = s.pickers[mine];
    if (p) drawYou(c, p.x - 6, p.y - 9, colorOf(me));
    return;
  }
  const o = s.shooters[shooterAt(me)!];
  if (o) drawYou(c, o.x - 6, o.y - 8, colorOf(me));
  if (aim) crosshair(c, aim, colorOf(me));
}
