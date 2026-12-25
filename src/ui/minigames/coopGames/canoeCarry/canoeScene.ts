/**
 * Canoe Carry's picture (89-co-op-games.md, section 10; mock-up
 * 89-canoe.png), in the LCD greens: the woods scroll as the canoe goes up
 * them to the lake. The canoe's turned pixel by pixel, so it stays pixel art
 * at every angle.
 */
import { BALANCE } from '../../../../config/balance';
import { WIDE, type Course } from '../../../../minigames/coopGames/canoeCarry/course';
import {
  isUp,
  middleOf,
  rolling,
  type CanoeState,
} from '../../../../minigames/coopGames/canoeCarry/logic';
import type { Spot } from '../../../../minigames/coopGames/walk';
import { g, RED } from '../../../../minigames/greens';
import { drawHiker, drawYou } from '../hikerArt';
import { blob, layer, line, px, type Paint } from '../pixelCanvas';
import { drawGrass, drawRock, drawTree } from '../woods';

const CC = BALANCE.coopGames.canoeCarry;
export const VIEW = { w: 320, h: 240 };
/** Lake above the shore, and woods below the start, on the layer. */
const PAST = { up: 66, down: 110 };
/** The canoe's middle is this far down the screen. */
const EYE = 142;

export interface CanoeLayers {
  of: Course;
  c: Paint;
}
export function layersOf(course: Course): CanoeLayers {
  const h = PAST.up + course.h + PAST.down;
  const c = layer(WIDE, h);
  drawGrass(c, WIDE, h);
  const Y = (y: number) => Math.round(y + PAST.up);

  // The lake, its ripples drawn as it's shown.
  px(c, 0, 0, WIDE, PAST.up, g(4));
  px(c, 0, PAST.up, WIDE, 7, g(8));
  px(c, 0, PAST.up + 7, WIDE, 1, g(5));
  for (let x = 0; x < WIDE; x += 5) px(c, x, PAST.up + 2 + ((x * 7) % 4), 2, 1, g(7));

  for (const o of course.gullies) {
    const [top, high] = [Y(o.y) - CC.rolling.high / 2, CC.rolling.high];
    px(c, 0, top, WIDE, high, g(8));
    px(c, 0, top, WIDE, 1, g(5));
    px(c, 0, top + high - 1, WIDE, 1, g(5));
    for (let x = 0; x < WIDE; x += 3)
      px(c, x, top + 3 + ((x * 37) % (high - 6)), x % 2 ? 2 : 1, 1, g(6));
    // Which way they roll.
    for (let x = 28; x < WIDE; x += 66)
      for (let k = 0; k < 5; k++) {
        px(c, x + o.way * k, Y(o.y) - 5 + k, 2, 1, g(6));
        px(c, x + o.way * k, Y(o.y) + 5 - k, 2, 1, g(6));
      }
  }
  for (const y of course.logs) {
    px(c, 0, Y(y) + 5, WIDE, 3, 'rgba(17, 26, 16, 0.3)');
    px(c, 0, Y(y) - 6, WIDE, 12, g(1));
    px(c, 0, Y(y) - 5, WIDE, 10, g(4));
    px(c, 0, Y(y) - 5, WIDE, 2, g(6));
    px(c, 0, Y(y) + 3, WIDE, 2, g(3));
    for (let x = 4; x < WIDE; x += 17) px(c, x, Y(y) - 2 + ((x * 3) % 5), 9, 1, g(3));
    for (const x of [58, 171, 263]) blob(c, x, Y(y), 2, 2, { o: g(2), f: g(5) });
  }
  for (const o of course.things)
    if (o.kind === 'rock') drawRock(c, o.x, Y(o.y), o.r);
    else drawTree(c, o.x, Y(o.y), o.r);
  return { of: course, c };
}

/** The camera's top. */
export function camOf(s: CanoeState): number {
  const y = Math.round(middleOf(s).y - EYE);
  return Math.max(-PAST.up + 4, Math.min(s.course.h + PAST.down - VIEW.h, y));
}

/** The canoe at this turn (3° at a time) and lean (−3 to 3), 80 × 80 round its middle. Each is made once. */
const TURN = 3;
const BOX = 80;
const hulls = new Map<string, Paint>();
function hullOf(turn: number, lean: number): Paint {
  const key = `${turn} ${lean}`;
  let c = hulls.get(key);
  if (c) return c;
  c = layer(BOX, BOX);
  const a = (turn * TURN * Math.PI) / 180;
  const [ux, uy] = [Math.cos(a), Math.sin(a)];
  const half = CC.long / 2 + 3;
  /** Half the hull's width this far from its middle. */
  const wide = (u: number, r: number) => r * (1 - Math.abs(u / half) ** 2.6);
  for (let y = 0; y < BOX; y++)
    for (let x = 0; x < BOX; x++) {
      const [dx, dy] = [x + 0.5 - BOX / 2, y + 0.5 - BOX / 2];
      const [u, v] = [dx * ux + dy * uy, dy * ux - dx * uy];
      if (Math.abs(u) > half || Math.abs(v) > wide(u, CC.half + 0.4)) continue;
      const rim = Math.abs(v) > wide(u, CC.half - 1) || Math.abs(u) > half - 1;
      // Leaning, more of one side shows.
      const inside = Math.abs(v - lean * 0.8) < wide(u, CC.half - 3) && Math.abs(u) < half - 4;
      const bench = [-14, 0, 14].some((b) => Math.abs(u - b) < 1.1);
      px(c, x, y, 1, 1, rim ? g(1) : inside ? (bench ? g(7) : g(3)) : v < 0 ? g(7) : g(6));
    }
  hulls.set(key, c);
  return c;
}

export interface CanoePicture {
  game: CanoeState;
  me: number;
  colorOf(place: number): string;
  layers: CanoeLayers;
}
export function drawCanoeScene(c: Paint, { game: s, me, colorOf, layers }: CanoePicture): void {
  const cam = camOf(s);
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.imageSmoothingEnabled = false;
  c.drawImage(layers.c.canvas, 0, cam + PAST.up, VIEW.w, VIEW.h, 0, 0, VIEW.w, VIEW.h);
  // The lake's ripples.
  for (let y = -PAST.up + 5; y < -3; y += 8) {
    if (y < cam) continue;
    const slide = Math.floor(s.time * 5 + y * 3) % 28;
    for (let x = -28 + slide; x < WIDE; x += 28) px(c, x, y - cam, 11, 1, g(6));
  }

  for (const o of s.course.gullies) {
    if (o.y < cam - 20 || o.y > cam + VIEW.h + 20) continue;
    const id = s.course.gullies.indexOf(o) * 1000;
    for (const k of rolling(o, s.tier, s.time)) {
      if (s.broken.includes(id + k.n)) continue;
      drawRock(c, k.x, o.y - cam, CC.rolling.r);
      // It turns as it rolls.
      const a = (k.x / CC.rolling.r) * 1;
      px(c, k.x + Math.cos(a) * 3, o.y - cam + Math.sin(a) * 3, 2, 2, g(3));
      px(c, k.x - Math.cos(a) * 3, o.y - cam - Math.sin(a) * 3, 2, 1, g(3));
    }
  }

  // In the lake it goes on a little way, with everyone in it.
  const gone = s.end?.won ? Math.min(34, (s.time - s.end.at) * 26) : 0;
  const up = isUp(s) && !s.end ? 5 : 0;
  const shift = (p: Spot): Spot => ({ x: p.x, y: p.y - cam - gone * 0.9 });
  const [front, back] = [shift(s.front), shift(s.back)];
  const mid = middleOf({ front, back });
  const [ux, uy] = [(front.x - back.x) / CC.long, (front.y - back.y) / CC.long];
  const turn = Math.round((Math.atan2(uy, ux) * 180) / Math.PI / TURN);
  const four = s.players === 4;
  const tipped = s.tippedAt !== null && s.time < s.tippedAt + CC.tip.downSec;
  const lean = tipped ? 3 : Math.round(Math.sin(s.time * 9) * s.tip * 3);
  const hull = hullOf(turn, lean);
  const top = { x: Math.round(mid.x - BOX / 2), y: Math.round(mid.y - BOX / 2) };

  // Its shadow falls further off as it's lifted.
  if (!s.end?.won) {
    c.globalAlpha = 0.3;
    for (let k = -CC.long / 2; k <= CC.long / 2; k += 3)
      px(c, mid.x + ux * k - 4, mid.y + uy * k + 3 + up, 9, 4, g(1));
    c.globalAlpha = 1;
  }
  c.drawImage(hull.canvas, top.x, top.y - up);

  // Its scratches, along one side and then the other.
  const [sx, sy] = [-uy, ux];
  for (let k = 0; k < Math.ceil(s.scratches); k++) {
    const u = [10, -9, 20, -20, 1][k]!;
    const v = k % 2 ? -5 : 5;
    const [x, y] = [mid.x + ux * u + sx * v, mid.y - up + uy * u + sy * v];
    line(c, x - ux * 3, y - uy * 3, x + ux * 3 + sx, y + uy * 3 + sy, RED);
  }
  if (s.end?.cracked)
    for (let v = -CC.half; v <= CC.half; v++) {
      const u = [0, 2, 3, 1, -1, -2, 0, 2][(v + CC.half) % 8]!;
      px(c, mid.x + ux * u + sx * v - 1, mid.y + uy * u + sy * v - 1, 3, 2, g(0));
    }

  // Whoever's carrying: at the ends, or its corners. In the lake they're sitting in it.
  const out = s.end?.won ? -14 : four ? -3 : 3;
  const spots: (Spot | null)[] = Array.from({ length: s.players }, (_, i) => {
    if (s.middle && i === 2) return s.end?.won ? mid : shift(s.middle);
    const isAtFront = i % 2 === 0;
    const p = isAtFront ? front : back;
    const o = isAtFront ? out : -out;
    // Seen from behind, the first two have its left.
    const side = four ? (i < 2 ? -1 : 1) * (s.end?.won ? 3 : 7) : 0;
    return { x: p.x + ux * o + sx * side, y: p.y + uy * o + sy * side };
  });
  spots
    .map((p, i) => ({ p: p!, i }))
    .sort((a, b) => a.p.y - b.p.y)
    .forEach(({ p, i }) => {
      const walks = !s.end && s.held[i]!.length > 0 && !tipped;
      const bob = walks && Math.floor(s.time * 8) % 2 ? 1 : 0;
      drawHiker(c, p.x - 6, p.y - 7 - bob, colorOf(i));
    });
  const mine = spots[me];
  if (mine && !s.end) drawYou(c, mine.x - 6, mine.y - 9, colorOf(me));

  if (s.hit && s.time - s.hit.at < 0.45) {
    const [x, y] = [s.hit.x, s.hit.y - cam];
    const near = 3 + (s.time - s.hit.at) * 8;
    for (let k = 0; k < 8; k++) {
      const [dx, dy] = [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)];
      line(c, x + dx * near, y + dy * near, x + dx * (near + 4), y + dy * (near + 4), RED);
    }
  }
}
