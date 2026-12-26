/**
 * Water Filter's picture (98-new-games.md, section 4; mock-up
 * 98-water-filter.png): a plank table at the edge of the woods, and the
 * canteens standing on it. One that's lifted hangs over its place; one that's
 * pouring tips over the other. In the GPS greens, with the hikers' water in
 * their colors.
 */
import { BALANCE } from '../../../config/balance';
import { g } from '../../../minigames/greens';
import { mixHex } from '../../../minigames/hikerColor';
import {
  colorOf,
  muddy,
  onTable,
  type Can,
  type Pour,
  type WaterFilterState,
} from '../../../minigames/waterFilter/logic';
import { blob, layer, line, paintArt, px, type Paint } from '../coopGames/pixelCanvas';

const WF = BALANCE.minigames.waterFilter;
const TABLE = 108;
/** Where the canteens stand, how high a layer is, and how high one's lifted. */
export const FOOT = 190;
const LAYER = 12;
const LIFT = 32;
/** The neck and its cap, over the body. */
const NECK = 10;

/** A creek canteen's name, by its place after the hikers. */
export const CREEKS = ['CREEK', 'MOSS', 'TEA', 'RAIN', 'PINE'] as const;

export interface TableFrame {
  /** Left to right: which canteen stands there. */
  row: readonly number[];
  pitch: number;
  left: number;
  /** A canteen's width. */
  w: number;
}
export function frameOf(s: Pick<WaterFilterState, 'cans'>): TableFrame {
  const row = onTable(s);
  const pitch = Math.min(42, Math.floor(314 / row.length));
  return { row, pitch, left: (320 - pitch * row.length) / 2, w: Math.min(30, pitch - 5) & ~1 };
}
/** A canteen's middle, across. */
export const middleOf = (f: TableFrame, can: number): number =>
  Math.round(f.left + (f.row.indexOf(can) + 0.5) * f.pitch);
/** Where its tag goes: over a lifted canteen's cap, or over one that's tipped. */
export const tagAt = (can: Can, to?: Can): number =>
  Math.max(34, to ? topOf(to) - 83 : topOf(can) - LIFT - NECK - 3);
/** Tags over canteens next to each other (two players' at once): the later one goes higher. */
export function apart<T extends { x: number; y: number }>(tags: readonly T[]): T[] {
  const out: T[] = [];
  for (const t of tags) {
    let { y } = t;
    while (out.some((o) => Math.abs(o.x - t.x) < 62 && Math.abs(o.y - y) < 9)) y -= 9;
    out.push({ ...t, y });
  }
  return out;
}
/** The top of a canteen's body, standing. */
export const topOf = (can: Can): number => FOOT - bodyOf(can);
const bodyOf = (can: Can): number => can.holds * LAYER + (can.kind === 'filter' ? 18 : 14);

/** The canteen at a point: anywhere over or under it counts. Null between and off the table. */
export function canAt(f: TableFrame, x: number, y: number): number | null {
  if (y < TABLE - 30 || y > FOOT + 28) return null;
  return f.row[Math.floor((x - f.left) / f.pitch)] ?? null;
}

const QUESTION = ['.XXX.', 'XX.XX', '...XX', '..XX.', '..XX.', '.....', '..XX.'];
const TICK = [
  '.......KK',
  '......KXK',
  'KK...KXK.',
  'KXK.KXK..',
  '.KXKXK...',
  '..KXK....',
  '...K.....',
];

/** A block of water: a hiker's in their color, the creek's in a green with its own pattern, or mud. */
function water(
  c: Paint,
  layerIs: string,
  hikers: readonly string[],
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  if (h <= 0) return;
  const color = colorOf(layerIs);
  const own = hikers[color];
  if (muddy(layerIs)) {
    px(c, x, y, w, h, g(1));
    if (h >= 11) paintArt(c, QUESTION, { X: g(7) }, x + Math.floor(w / 2) - 2, y + 2);
  } else if (own) {
    px(c, x, y, w, h, mixHex(own, '#ffffff', 0.12));
    px(c, x, y, w, 1, mixHex(own, '#ffffff', 0.45));
  } else creek(c, color - hikers.length, x, y, w, h);
  px(c, x, y + h - 1, w, 1, 'rgba(17,26,16,0.3)');
}

/** The creek waters: waves, spots, slants, drops and needles. */
function creek(c: Paint, kind: number, x: number, y: number, w: number, h: number): void {
  const [base, mark] = [
    [g(5), g(7)],
    [g(3), g(6)],
    [g(6), g(3)],
    [g(4), g(8)],
    [g(2), g(5)],
  ][kind % 5]!;
  px(c, x, y, w, h, base!);
  for (let j = 1; j < h - 1; j++)
    for (let i = 1; i < w - 1; i++) {
      // (From the foot, so a pattern stays put as the water rises.)
      const k = h - j;
      const on =
        kind === 0
          ? k % 5 === 2 + (((i + 1) >> 1) % 2)
          : kind === 1
            ? k % 4 < 2 && (i + (k % 8 < 4 ? 0 : 3)) % 6 < 2
            : kind === 2
              ? (i + k) % 6 < 2
              : kind === 3
                ? i % 5 === 2 && k % 6 < 3
                : k % 4 === Math.abs((i % 6) - 3);
      if (on) px(c, x + i, y + j, 1, 1, mark!);
    }
}

/** The woods and the table, which never move. */
export function sceneLayer(): Paint {
  const c = layer(320, 240);
  px(c, 0, 0, 320, TABLE, g(2));
  for (let k = 0; k < 9; k++) {
    const [x, y] = [18 + k * 36, 52 + ((k * 13) % 20)];
    px(c, x - 14, y + 15, 30, 3, g(1));
    blob(c, x, y, 16, 16, { o: g(1), f: g(3), h: g(4) });
    for (let j = 0; j < 7; j++)
      px(
        c,
        x - 9 + ((j * 11 + k * 5) % 18),
        y - 9 + ((j * 7 + k * 3) % 18),
        3,
        1,
        g(j % 2 ? 4 : 2),
      );
  }
  for (let y = TABLE; y < 240; y += 11) {
    px(c, 0, y, 320, 11, ((y - TABLE) / 11) % 2 ? g(5) : g(4));
    px(c, 0, y + 10, 320, 1, g(3));
    for (let k = 0; k < 3; k++) px(c, (k * 113 + y * 17) % 300, y + 3 + ((k * 4) % 5), 16, 1, g(3));
  }
  px(c, 0, TABLE, 320, 2, g(1));
  px(c, 0, TABLE + 2, 320, 1, g(6));
  return c;
}

interface Drawn {
  can: Can;
  /** Its own water, from the foot up, each with how much of it there is (0 to 1). */
  levels: readonly (readonly [string, number])[];
  /** The cap and strap: a hiker's color, or a green. */
  trim: string;
  glow?: boolean;
}

/** A canteen, its body's top left at (x, y). */
function canteen(c: Paint, d: Drawn, hikers: readonly string[], x: number, y: number, w: number) {
  const { can, trim } = d;
  const h = bodyOf(can);
  const m = x + w / 2;
  const filter = can.kind === 'filter';
  const edge = d.glow ? g(9) : g(1);
  if (!filter) {
    px(c, m - 6, y - NECK, 12, 4, edge);
    px(c, m - 5, y - NECK + 1, 10, 2, trim);
    px(c, m - 4, y - 6, 8, 6, edge);
    px(c, m - 3, y - 6, 6, 7, g(8));
  }
  px(c, x, y, w, h, edge);
  px(c, x + 1, y + 1, w - 2, h - 2, g(1));
  px(c, x + 2, y + 2, w - 4, h - 4, g(8));
  let foot = y + h - 3;
  for (const [of, much] of d.levels) {
    const tall = Math.round(LAYER * much);
    water(c, of, hikers, x + 3, foot - tall, w - 6, tall);
    foot -= tall;
  }
  if (filter) {
    // The mesh it goes through.
    px(c, x + 2, y + 2, w - 4, 6, g(6));
    for (let k = x + 3; k < x + w - 2; k += 3) px(c, k, y + 2, 1, 6, g(3));
    for (let k = 3; k < 8; k += 2) px(c, x + 2, y + k, w - 4, 1, g(3));
    px(c, x + 2, y + 8, w - 4, 1, g(1));
    return;
  }
  px(c, x + 4, y + 4, 2, h - 12, 'rgba(255,255,255,0.32)');
  px(c, x - 1, y + 5, w + 2, 4, edge);
  px(c, x, y + 6, w, 2, trim);
}

/** Where a canteen was, while it's up. */
function place(c: Paint, x: number, w: number, can: Can): void {
  const [y, h] = [topOf(can), bodyOf(can)];
  blob(c, x + w / 2, FOOT - 2, w / 2, 3, { o: g(3), f: g(3) });
  for (let k = 0; k < w; k += 4) for (const at of [y, FOOT - 1]) px(c, x + k, at, 2, 1, g(8));
  for (let k = 0; k < h; k += 4) for (const at of [x, x + w - 1]) px(c, at, y + k, 1, 2, g(8));
}

/** How a pour goes: over (0 to 1), and how much of it has run across. */
export function pourAt(since: number, sec: number, calm: boolean): { over: number; ran: number } {
  const p = Math.max(0, Math.min(1, since / sec));
  const ease = (k: number) => k * k * (3 - 2 * k);
  const over = calm ? 1 : ease(p < 0.25 ? p / 0.25 : p > 0.82 ? (1 - p) / 0.18 : 1);
  return { over, ran: Math.max(0, Math.min(1, (p - 0.22) / 0.6)) };
}

export interface WaterView {
  game: WaterFilterState;
  scene: Paint;
  /** A layer to turn a tipped canteen on. */
  over: Paint;
  /** The hikers' colors, in line order. */
  hikers: readonly string[];
  /** The canteen the mouse is on. */
  on: number | null;
  calm: boolean;
}

const levelsOf = (can: Can): [string, number][] => [...can.water].map((l) => [l, 1]);

export function drawWater(c: Paint, v: WaterView): void {
  const { game, hikers, calm } = v;
  const f = frameOf(game);
  c.imageSmoothingEnabled = false;
  c.drawImage(v.scene.canvas, 0, 0);
  const lifted = new Set(Object.values(game.hands).map((h) => h.id));
  const from = new Map(game.pours.map((p) => [p.from, p]));
  const sec = game.answer ? WF.answerPourSec : WF.pourSec;
  const trimOf = (i: number) => hikers[i] ?? (game.cans[i]!.kind === 'creek' ? g(3) : g(6));
  const xOf = (i: number) => middleOf(f, i) - f.w / 2;

  game.cans.forEach((can, i) => {
    if (lifted.has(i) || from.has(i)) return place(c, xOf(i), f.w, can);
    // What's still in the air isn't in it yet.
    const levels = levelsOf(can);
    for (const p of game.pours) {
      if (p.to !== i) continue;
      const { ran } = pourAt(game.age - p.at, sec, calm);
      let much = p.water.length * ran;
      for (let k = levels.length - p.water.length; k < levels.length; k++) {
        levels[k]![1] = Math.max(0, Math.min(1, much));
        much -= 1;
      }
    }
    const clinked =
      game.clink?.can === i && game.age - game.clink.at < WF.clinkSec && !calm
        ? Math.round(Math.sin((game.age - game.clink.at) * 50) * 1.4)
        : 0;
    canteen(
      c,
      { can, levels, trim: trimOf(i), glow: v.on === i },
      hikers,
      xOf(i) + clinked,
      topOf(can),
      f.w,
    );
    const m = middleOf(f, i);
    if (hikers[i]) px(c, m - 9, FOOT + 3, 18, 3, hikers[i]!);
    const full = game.fullAt[i];
    if (full != null) finished(c, m, topOf(can) - NECK, game.age - full, trimOf(i), calm);
  });

  for (const i of lifted) {
    const can = game.cans[i]!;
    canteen(
      c,
      { can, levels: levelsOf(can), trim: trimOf(i), glow: true },
      hikers,
      xOf(i),
      topOf(can) - LIFT,
      f.w,
    );
  }
  for (const p of game.pours) tipped(c, v, f, p, sec, trimOf(p.from));
}

/** One pouring: it goes over the other, tips, and comes back. */
function tipped(
  c: Paint,
  v: WaterView,
  f: TableFrame,
  p: Pour & { at: number },
  sec: number,
  trim: string,
) {
  const { game, hikers, calm, over: o } = v;
  const can = game.cans[p.from]!;
  const to = game.cans[p.to]!;
  const { over, ran } = pourAt(game.age - p.at, sec, calm);
  const tx = middleOf(f, p.to);
  // From the side it was on, unless that's the screen's edge.
  const side = tx < 84 ? 1 : tx > 236 ? -1 : middleOf(f, p.from) < tx ? -1 : 1;
  const levels = levelsOf(can);
  let left = p.water.length * (1 - ran);
  for (const l of [...p.water]) {
    levels.push([l, Math.max(0, Math.min(1, left))]);
    left -= 1;
  }
  const h = bodyOf(can);
  const [W, H] = [f.w + 4, h + NECK + 2];
  o.clearRect(0, 0, o.canvas.width, o.canvas.height);
  canteen(o, { can, levels, trim }, hikers, 2, NECK + 1, f.w);

  // Its middle: over its place, then with its mouth over the other's.
  const turn = -side * over * 2.36;
  const reach = H / 2;
  const mouth = { x: tx + side, y: topOf(to) - (to.kind === 'filter' ? 8 : NECK + 6) };
  const at0 = { x: middleOf(f, p.from), y: topOf(can) - LIFT + (h - NECK) / 2 };
  const at1 = { x: mouth.x + side * reach * 0.7, y: mouth.y - reach * 0.7 };
  const x = at0.x + (at1.x - at0.x) * over;
  const y = at0.y + (at1.y - at0.y) * over;
  if (ran > 0 && ran < 1) stream(c, v, p, mouth, to, ran);
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.rotate(turn);
  c.drawImage(o.canvas, 0, 0, W, H, -W / 2, -H / 2, W, H);
  c.restore();
}

/** The water on its way: from the mouth down to what's in there already. */
function stream(
  c: Paint,
  v: WaterView,
  p: Pour & { at: number },
  mouth: { x: number; y: number },
  to: Can,
  ran: number,
) {
  const top = p.water.at(-1)!;
  const own = v.hikers[colorOf(top)];
  const color = muddy(top)
    ? g(1)
    : own
      ? mixHex(own, '#ffffff', 0.12)
      : [g(5), g(3), g(6), g(4), g(2)][(colorOf(top) - v.hikers.length) % 5]!;
  const was = to.water.length - p.water.length;
  const end = FOOT - 3 - (was + p.water.length * ran) * LAYER;
  for (let y = mouth.y; y < end; y++) {
    // Through the mesh, it's clean.
    const clean = to.kind === 'filter' && y > topOf(to) + 8;
    const shown = clean && muddy(top) ? (own ? mixHex(own, '#ffffff', 0.12) : g(5)) : color;
    const sway = v.calm ? 0 : Math.round(Math.sin(y / 4 - v.game.age * 18));
    px(c, mouth.x - 1 + sway, y, 3, 1, shown);
  }
}

/** A canteen that's done: a tick over its cap, and a little splash as it happens. */
function finished(c: Paint, x: number, y: number, since: number, color: string, calm: boolean) {
  if (!calm && since < 0.55)
    for (let k = 0; k < 7; k++) {
      const a = (k - 3) * 0.42;
      const t = since / 0.55;
      const [dx, dy] = [Math.sin(a) * 22 * t, -Math.cos(a) * 26 * t + 26 * t * t];
      px(
        c,
        x + dx - 1,
        y + 2 + dy,
        2,
        2,
        mixHex(color.startsWith('#') ? color : g(7), '#ffffff', 0.3),
      );
    }
  paintArt(c, TICK, { K: g(1), X: g(9) }, x - 4, y - 9);
}

/** The bot's hand isn't drawn; a line to what a friend's holding is (online). */
export function heldBy(
  c: Paint,
  f: TableFrame,
  game: WaterFilterState,
  can: number,
  color: string,
) {
  const x = middleOf(f, can);
  const y = topOf(game.cans[can]!) - LIFT + bodyOf(game.cans[can]!) + 3;
  line(c, x - 7, y, x + 6, y, color, 2);
}
