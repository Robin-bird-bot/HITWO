/**
 * The Trailhead, drawn (87-online-co-op.md, section 2.3; mock-up
 * docs/mockups/dec24/87-lobby.png): 320 x 240 pixels in the LCD greens,
 * everyone in their own color. The ground never changes, so it's drawn once;
 * what stands on it is drawn back to front each frame.
 */
import { BALANCE } from '../../../config/balance';
import { playerColor } from '../../../content/playerColors';
import {
  ARCH,
  BENCH,
  BOARD,
  BOBBER,
  CLEARING,
  DOCK,
  FIRE,
  GOALS,
  KITCHEN,
  LAKE,
  SPOTS,
  STUMPS,
  TENTS,
  TREES,
  type SpotId,
} from '../../../content/trailheadMap';
import type { Camp, CampHiker } from '../../../net/campRoom';
import { holdSec, roastOf, type Point } from '../../../net/trailhead';
import { g, RED, SCREEN_GREEN } from '../../../minigames/greens';
import { mixHex } from '../../../minigames/hikerColor';
import { drawHiker } from '../../minigames/coopGames/hikerArt';
import { blob, line, px, stamp, type Paint } from '../../minigames/coopGames/pixelCanvas';
import { drawGrass, drawTree } from '../../minigames/coopGames/woods';

const T = BALANCE.online.trailhead;
const SHADE = 'rgba(17, 26, 16, 0.35)';
const BLACK = '#000000';
const WHITE = '#ffffff';
/** The marshmallow's colors: white, golden, toasted, burnt. */
const MARSHMALLOW = [g(9), '#E6C13D', '#9A6A3A', g(0)] as const;

/** A box with an outline. */
function box(c: Paint, x: number, y: number, w: number, h: number, o: string, f: string): void {
  px(c, x, y, w, h, o);
  px(c, x + 1, y + 1, w - 2, h - 2, f);
}
/** A ring of `n` pixels. */
function ring(c: Paint, x: number, y: number, rx: number, ry: number, n: number, fill: string) {
  for (let a = 0; a < n; a++) {
    const t = (a / n) * Math.PI * 2;
    px(c, x + Math.cos(t) * rx, y + Math.sin(t) * ry, 1, 1, fill);
  }
}
const stump = (c: Paint, x: number, y: number) => {
  blob(c, x, y + 1, 4, 3, { o: g(1), f: g(5), s: g(4) });
  blob(c, x, y, 3, 1, { o: g(4), f: g(8) });
  px(c, x, y, 1, 1, g(6));
};

// ---------------------------------------------------------------- the ground

function drawGround(c: Paint): void {
  drawGrass(c, CLEARING.w, CLEARING.h);
  // The clearing, and the paths: in from the bottom, and the trail out at the top.
  blob(c, 160, 128, 104, 64, { o: g(6), f: g(7) });
  for (let y = 0; y < CLEARING.h; y++) {
    const w = y < 60 ? 12 : y > 190 ? 11 : 0;
    if (w) px(c, 160 - w, y, w * 2, 1, y % 7 ? g(8) : g(6));
  }
  for (let k = 0; k < 70; k++) px(c, 80 + ((k * 37) % 160), 80 + ((k * 23) % 96), 1, 1, g(6));
  // The pinecone pitch: mown grass, a halfway line, and stumps for goals.
  const [a, b] = [GOALS[0]!, GOALS[1]!];
  px(c, a.x, a.y - 4, b.x - a.x, a.h + 8, g(8));
  px(c, a.x + 1, a.y - 3, b.x - a.x - 2, a.h + 6, g(7));
  for (let y = a.y - 2; y < a.y + a.h + 4; y += 3) px(c, (a.x + b.x) / 2, y, 1, 1, g(8));
  for (let k = 0; k < 16; k++) {
    px(c, a.x + 3 + ((k * 13) % (b.x - a.x - 6)), a.y + ((k * 7) % a.h), 1, 1, g(6));
  }
  for (const goal of GOALS) {
    for (const y of [goal.y, goal.y + goal.h]) {
      blob(c, goal.x, y, 4, 3, { o: g(1), f: g(5), s: g(4) });
      blob(c, goal.x, y - 1, 2, 1, { o: g(4), f: g(8) });
    }
    for (let y = goal.y + 4; y < goal.y + goal.h - 3; y += 3) px(c, goal.x, y, 1, 1, g(6));
  }
  // The pond and its dock.
  blob(c, LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, { o: g(3), f: g(5), s: g(4) });
  for (let k = 0; k < 9; k++) {
    px(c, LAKE.x - 30 + ((k * 19) % 60), LAKE.y - 14 + ((k * 11) % 26), 5, 1, g(6));
  }
  box(c, DOCK.x - 1, DOCK.y - 1, DOCK.w + 2, DOCK.h + 2, g(1), g(6));
  for (let x = DOCK.x + 3; x < DOCK.x + DOCK.w; x += 4) px(c, x, DOCK.y, 1, DOCK.h, g(5));
  // The settings board, its three notes: the level, the length, the hikers.
  const [bl, bt] = [BOARD.x - BOARD.w / 2, BOARD.y - BOARD.h / 2];
  px(c, bl + 4, bt + BOARD.h - 2, 2, 14, g(1));
  px(c, bl + BOARD.w - 6, bt + BOARD.h - 2, 2, 14, g(1));
  box(c, bl, bt, BOARD.w, BOARD.h, g(1), g(5));
  for (let y = bt + 4; y < bt + BOARD.h - 1; y += 5) px(c, bl + 1, y, BOARD.w - 2, 1, g(4));
  const notes = [
    [bl + 4, bt + 3, 11, 14],
    [bl + 17, bt + 4, 11, 13],
    [bl + 30, bt + 3, 10, 14],
  ] as const;
  notes.forEach(([x, y, w, h], k) => {
    px(c, x, y, w, h, g(9));
    px(c, x + Math.floor(w / 2), y + 1, 1, 1, g(1));
    for (let ln = 0; ln < 3; ln++) {
      px(c, x + 2, y + 4 + ln * 3, w - 4 - ((ln + k) % 2) * 2, 1, g(5));
    }
  });
  // The trailhead arch.
  px(c, ARCH.x - 18, ARCH.y - 14, 3, 30, g(1));
  px(c, ARCH.x + 15, ARCH.y - 14, 3, 30, g(1));
  box(c, ARCH.x - 22, ARCH.y - 18, 44, 7, g(1), g(5));
  px(c, ARCH.x - 14, ARCH.y - 15, 28, 1, g(8));
}

// ------------------------------------------------------ the spots, and camp

/** The bush: a mushroom or a tuft at its foot for each find left. */
function drawBush(c: Paint, left: number): void {
  for (const [x, y, rx, ry] of [
    [34, 93, 6, 5],
    [46, 93, 6, 5],
    [40, 88, 7, 5],
  ] as const) {
    blob(c, x, y, rx, ry, { o: g(1), f: g(5), s: g(4) });
  }
  for (const [x, y] of [
    [35, 85],
    [41, 84],
    [44, 88],
    [33, 90],
    [38, 91],
    [47, 90],
    [42, 94],
    [30, 94],
    [49, 95],
  ] as const) {
    px(c, x, y, 1, 1, g(7));
    px(c, x + 1, y, 1, 1, g(6));
  }
  for (let k = 0; k < left; k++) {
    const x = 33 + k * 6;
    if (k % 2) {
      px(c, x, 98, 1, 2, g(6));
      px(c, x + 2, 97, 1, 3, g(6));
      px(c, x + 1, 98, 1, 2, g(7));
    } else {
      px(c, x, 97, 3, 1, g(1));
      px(c, x, 96, 3, 1, g(8));
      px(c, x + 1, 98, 1, 2, g(9));
    }
  }
}

/** The rock (pale), a chip for each find left. */
function drawPaleRock(c: Paint, left: number): void {
  const [x, y] = [197, 46];
  blob(c, x, y, 7, 5, { o: g(1), f: g(8), s: g(7) });
  line(c, x - 4, y - 2, x, y + 1, g(4));
  line(c, x, y + 1, x + 3, y - 3, g(4));
  for (let k = 0; k < left; k++) {
    px(c, x - 8 + k * 7, y + 6, 3, 2, g(1));
    px(c, x - 7 + k * 7, y + 6, 1, 1, g(8));
  }
}

/** The ore vein: a darker boulder, a glint for each find left. */
function drawOre(c: Paint, left: number): void {
  const [x, y] = [226, 43];
  blob(c, x, y, 9, 6, { o: g(1), f: g(5), s: g(3) });
  line(c, x - 8, y - 2, x - 2, y + 2, g(2));
  line(c, x - 2, y + 2, x + 7, y - 3, g(2));
  line(c, x, y - 4, x + 2, y + 4, g(2));
  for (const [gx, gy] of (
    [
      [x - 5, y - 2],
      [x + 4, y - 1],
      [x - 1, y + 3],
    ] as const
  ).slice(0, left)) {
    px(c, gx, gy, 2, 2, g(9));
    px(c, gx - 1, gy, 1, 1, g(8));
    px(c, gx + 2, gy + 1, 1, 1, g(8));
    px(c, gx, gy - 1, 1, 1, g(8));
  }
}

/** The chopping stump and its axe, a split log for each find left. */
function drawWoodpile(c: Paint, left: number): void {
  blob(c, 281, 134, 5, 3, { o: g(1), f: g(5), s: g(4) });
  blob(c, 281, 133, 3, 1, { o: g(4), f: g(8) });
  line(c, 279, 132, 275, 126, g(1), 2);
  box(c, 271, 123, 5, 4, g(1), g(8));
  for (const [x, y] of (
    [
      [264, 141],
      [269, 141],
      [266, 137],
    ] as const
  ).slice(0, left)) {
    blob(c, x, y, 2, 2, { o: g(1), f: g(7), s: g(6) });
    px(c, x, y, 1, 1, g(4));
  }
}

/** The game trail: a fallen log and paw prints, fur or bones for each find left. */
function drawTracks(c: Paint, left: number): void {
  box(c, 69, 38, 18, 5, g(1), g(4));
  px(c, 70, 39, 16, 1, g(5));
  px(c, 86, 39, 1, 3, g(8));
  px(c, 72, 41, 3, 1, g(3));
  for (let k = 0; k < 6; k++) {
    const [x, y] = [56 + k * 6, 50 + (k % 2) * 3];
    px(c, x, y + 1, 2, 2, g(4));
    px(c, x - 1, y, 1, 1, g(4));
    px(c, x + 2, y, 1, 1, g(4));
  }
  for (let k = 0; k < left; k++) {
    const x = 72 + k * 5;
    if (k % 2) {
      px(c, x, 46, 4, 1, g(9));
      px(c, x - 1, 45, 1, 3, g(9));
      px(c, x + 4, 45, 1, 3, g(9));
    } else {
      px(c, x, 45, 3, 2, g(8));
      px(c, x + 1, 44, 1, 1, g(9));
    }
  }
}

function drawCooler(c: Paint, left: number): void {
  box(c, 82, 205, 13, 9, g(1), g(9));
  px(c, 83, 206, 11, 2, g(7));
  px(c, 83, 210, 11, 1, g(6));
  px(c, 86, 203, 5, 2, g(1));
  px(c, 87, 204, 3, 1, g(6));
  if (!left) px(c, 84, 208, 9, 1, g(5));
}

/** The camp kitchen: a stove with a pot on, and a cutting board. */
function drawKitchen(c: Paint, t: number, steamAt: number): void {
  const [x, y] = [KITCHEN.x - KITCHEN.w / 2, KITCHEN.y];
  px(c, x + 2, y - 4, 2, 9, g(1));
  px(c, x + KITCHEN.w - 4, y - 4, 2, 9, g(1));
  box(c, x, y - 7, KITCHEN.w, 4, g(1), g(7));
  px(c, x + 1, y - 5, KITCHEN.w - 2, 1, g(5));
  box(c, x + 3, y - 13, 11, 6, g(1), g(3));
  px(c, x + 5, y - 9, 1, 1, g(8));
  px(c, x + 8, y - 9, 1, 1, g(8));
  const flick = Math.floor(t * 6) % 2;
  px(c, x + 5, y - 14, 7, 1, g(1));
  px(c, x + 6 + flick, y - 15, 1, 1, g(9));
  px(c, x + 9 - flick, y - 15, 1, 1, g(9));
  box(c, x + 4, y - 21, 9, 6, g(1), g(5));
  px(c, x + 3, y - 21, 11, 1, g(1));
  px(c, x + 8, y - 22, 1, 1, g(1));
  px(c, x + 5, y - 19, 2, 1, g(7));
  box(c, x + 15, y - 10, 8, 3, g(1), g(8));
  px(c, x + 16, y - 11, 5, 1, g(9));
  if (t - steamAt < T.steamSec) {
    for (let k = 0; k < 3; k++) px(c, x + 6 + k * 2, y - 25 - ((t * 8 + k * 3) % 6), 1, 1, g(9));
  }
}

/** The workbench: a saw, a hammer and a vise, planks underneath. */
function drawBench(c: Paint): void {
  const [x, y] = [BENCH.x - BENCH.w / 2, BENCH.y];
  px(c, x + 2, y - 4, 2, 9, g(1));
  px(c, x + BENCH.w - 4, y - 4, 2, 9, g(1));
  px(c, x + 3, y + 1, BENCH.w - 6, 2, g(1));
  px(c, x + 4, y + 1, BENCH.w - 8, 1, g(6));
  box(c, x, y - 7, BENCH.w, 4, g(1), g(7));
  px(c, x + 1, y - 5, BENCH.w - 2, 1, g(5));
  box(c, x + 3, y - 11, 10, 4, g(1), g(8));
  for (let k = 0; k < 4; k++) px(c, x + 4 + k * 2, y - 8, 1, 1, g(1));
  box(c, x + 1, y - 12, 3, 5, g(1), g(4));
  px(c, x + 16, y - 12, 1, 5, g(2));
  box(c, x + 14, y - 13, 5, 3, g(1), g(6));
  box(c, x + 20, y - 11, 5, 4, g(1), g(3));
  px(c, x + 21, y - 12, 3, 1, g(1));
}

/** The fishing rock on the pond's top shore, a bucket, and the rod while nobody has it. */
function drawFishing(c: Paint, rod: boolean): void {
  blob(c, 258, 158, 7, 2, { o: g(1), f: g(7) });
  box(c, 243, 151, 7, 6, g(1), g(5));
  px(c, 244, 152, 5, 1, g(7));
  if (rod) line(c, 245, 151, 238, 139, g(2));
}

// ------------------------------------------------------------------ the fire

/** The campfire's glow on the grass, breathing with the flames. */
function drawGlow(c: Paint, t: number): void {
  const k = Math.sin(t * 3.1) * Math.sin(t * 1.7 + 1);
  const [rx, ry] = [Math.round(21 + k), Math.round(13 + k * 0.6)];
  c.fillStyle = g(8);
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      const d = (x / rx) ** 2 + (y / ry) ** 2;
      const speck = (x + y) % 2 === 0 && d < 0.75 + (0.25 * (Math.abs(x * 7 + y * 3) % 3)) / 2;
      if (d < 0.45 || (d < 1 && speck)) c.fillRect(FIRE.x + x, FIRE.y + 3 + y, 1, 1);
    }
  }
}

/** Five tongues of flame: how far across, their beat, how high and how wide. */
const TONGUES = [
  [-7, 0.9, 9, 2],
  [7, 1.3, 8, 2],
  [-3, 2.1, 14, 3],
  [4, 0.4, 13, 3],
  [0, 1.7, 20, 3],
] as const;
const FW = 34;
const FH = 28;
/** The flames' cells, again each frame: 0 clear, then the three greens. */
const flames = new Uint8Array(FW * FH);
const EMBERS = 9;

function drawFire(c: Paint, t: number): void {
  const { x: fx, y: fy } = FIRE;
  const stone = (a: number) => {
    const at = (a / 14) * Math.PI * 2;
    blob(c, Math.round(fx + Math.cos(at) * 13), Math.round(fy + 3 + Math.sin(at) * 7), 3, 2, {
      o: g(1),
      f: a % 2 ? g(6) : g(5),
      s: g(4),
    });
  };
  stamp(c, 'camp:fire-back', 40, 26, fx - 20, fy - 10, (s) => {
    s.translate(20 - fx, 10 - fy);
    for (let a = 7; a < 14; a++) {
      const at = (a / 14) * Math.PI * 2;
      blob(s, Math.round(fx + Math.cos(at) * 13), Math.round(fy + 3 + Math.sin(at) * 7), 3, 2, {
        o: g(1),
        f: a % 2 ? g(6) : g(5),
        s: g(4),
      });
    }
    blob(s, fx, fy + 3, 10, 5, { o: g(2), f: g(3) });
    line(s, fx - 9, fy + 6, fx + 8, fy - 1, g(1), 3);
    line(s, fx - 8, fy + 5, fx + 7, fy - 1, g(5), 1);
    line(s, fx - 8, fy - 1, fx + 9, fy + 6, g(1), 3);
    line(s, fx - 7, fy - 1, fx + 8, fy + 5, g(4), 1);
    blob(s, fx, fy + 3, 6, 2, { o: g(8), f: g(9) });
  });
  flames.fill(0);
  TONGUES.forEach(([dx, beat, h0, w0], k) => {
    const h = Math.round(h0 + Math.sin(t * 9 + beat * 3) * 2.5 + Math.sin(t * 13 + k) * 1.5);
    const sway = Math.sin(t * 5 + beat * 2) * 1.8;
    for (let y = 0; y < h; y++) {
      const f = y / h;
      const w = Math.max(0, Math.round((1 - f) * w0));
      const x0 = dx + Math.round(sway * f * f * 2);
      for (let x = x0 - w; x <= x0 + w; x++) {
        const at = (FH - 2 - y) * FW + x + FW / 2;
        const core = f < 0.4 && Math.abs(x - x0) < w * 0.6 ? 3 : f < 0.75 ? 2 : 1;
        if (y < FH - 2 && core > flames[at]!) flames[at] = core;
      }
    }
  });
  const [ox, oy] = [fx - FW / 2, fy + 2 - (FH - 2)];
  const lit = [g(6), g(8), g(9)];
  for (let y = 0; y < FH; y++) {
    for (let x = 0; x < FW; x++) {
      const at = y * FW + x;
      const v = flames[at]!;
      if (v) px(c, ox + x, oy + y, 1, 1, lit[v - 1]!);
      else if (
        (x > 0 && flames[at - 1]) ||
        (x < FW - 1 && flames[at + 1]) ||
        (y > 0 && flames[at - FW]) ||
        (y < FH - 1 && flames[at + FW])
      ) {
        px(c, ox + x, oy + y, 1, 1, g(2));
      }
    }
  }
  for (let a = 0; a < 7; a++) stone(a);
  // Embers rise and go out, each on its own beat.
  for (let e = 0; e < EMBERS; e++) {
    const life = 1.3;
    const turn = t / life + e / EMBERS;
    const k = (turn % 1) * life;
    const seed = Math.floor(turn) * 7 + e * 13;
    const x = fx + ((seed * 5) % 9) - 4 + (((seed * 3) % 7) - 3) * k + Math.sin(k * 6 + seed) * 1.5;
    px(c, x, fy - 10 - (14 + (seed % 10)) * k, 1, 1, k < 0.7 ? g(9) : g(7));
  }
}

// ----------------------------------------------------------- everyone's own

export const shadeOf = (colorId: string | undefined): string => playerColor(colorId).shade;

/** A tent in its player's color, `up` of the way (0 to 1); lit while they're in it. */
function drawTent(c: Paint, at: Point, color: string, up: number, inside: boolean): void {
  const { x, y } = at;
  const h = Math.max(2, Math.round(15 * up));
  const w = 11 * (0.4 + 0.6 * up);
  const dark = mixHex(color, BLACK, 0.35);
  px(c, x - 13, y, 26, 2, SHADE);
  for (let r = 0; r <= h; r++) {
    const half = Math.round((w * r) / h);
    const yy = y - h + r;
    px(c, x - half - 1, yy, half * 2 + 3, 1, g(0));
    if (half > 0) {
      px(c, x - half, yy, half + 1, 1, color);
      px(c, x + 1, yy, half, 1, dark);
    }
  }
  px(c, x - w - 2, y, Math.round(w * 2) + 5, 1, g(0));
  const door = Math.round(h * 0.6);
  for (let r = 0; r < door; r++) {
    const half = Math.round((4 * r) / door);
    px(c, x - half, y - door + r, half * 2 + 1, 1, inside ? mixHex(color, WHITE, 0.45) : g(0));
  }
  if (inside) px(c, x, y - 3, 1, 1, g(9));
  if (up === 1) {
    px(c, x, y - h - 4, 1, 4, g(0));
    px(c, x + 1, y - h - 4, 3, 2, color);
  } else for (let d = 0; d < 6; d++) px(c, x - 12 + d * 5, y - 1 - (d % 2) * 2, 1, 1, g(9));
  px(c, x - w - 4, y - 1, 1, 2, g(1));
  px(c, x + w + 4, y - 1, 1, 2, g(1));
}

/** Steps: a hiker walking bobs up and down this often (s). */
const BOB = 0.15;

/** A hiker on their feet or on a stump, and their marshmallow stick. */
function drawWalker(
  c: Paint,
  p: Point,
  color: string,
  t: number,
  o: { walking?: boolean; sit?: boolean; roast?: number | null } = {},
): void {
  const [x, y] = [Math.round(p.x), Math.round(p.y)];
  const bob = o.walking && Math.floor(t / BOB) % 2 ? 1 : 0;
  drawHiker(c, x - 6, y - 8 + (o.sit ? 1 : -bob), color);
  if (o.roast === undefined || o.roast === null) return;
  const dir = x > FIRE.x ? -1 : 1;
  line(c, x, y - 3, x + dir * 12, y - 7, g(1));
  px(c, x + dir * 12 - 1, y - 9, 3, 3, MARSHMALLOW[roastOf(o.roast)]);
}

/** Skipping stones: each skip's ring, a beat apart. */
function drawStone(c: Paint, from: Point, n: number, sec: number): void {
  const k = sec / 0.16;
  for (let j = 0; j < n; j++) {
    if (k < j || k > j + 4) continue;
    const r = 1 + (k - j);
    ring(c, from.x + 8 + j * 10, from.y - 2 + j * 1.5, r * 1.6, r * 0.7, 16, g(8));
  }
}

export interface CampLook {
  /** Each player's color, by seat. */
  colors: readonly string[];
  /** Less motion: no bobbing. */
  still?: boolean;
}

/** One frame. */
export function paintCamp(c: Paint, camp: Camp, look: CampLook): void {
  const t = camp.time();
  c.globalAlpha = 1;
  stamp(c, 'camp:ground', CLEARING.w, CLEARING.h, 0, 0, drawGround);
  if (camp.waited > 0) {
    const k = Math.min(1, camp.waited / T.archSec);
    px(c, ARCH.x - 16, ARCH.y + 18, Math.round(32 * k), 2, g(9));
  }
  drawGlow(c, t);

  const left = (id: SpotId): number => camp.left[SPOTS.findIndex((s) => s.id === id)] ?? 0;
  const things: { y: number; draw: () => void }[] = [];
  const add = (y: number, draw: () => void) => things.push({ y, draw });
  for (const [x, y, r] of TREES) {
    const s = Math.round(r) + 3;
    add(y, () =>
      stamp(
        c,
        `camp:tree:${x}:${y}`,
        s * 2 + 1,
        s * 2 + 1,
        Math.round(x) - s,
        Math.round(y) - s,
        (p) => drawTree(p, s, s, s - 3),
      ),
    );
  }
  const hikers = camp.hikers;
  const color = (h: CampHiker) => shadeOf(look.colors[h.seat]);
  hikers.forEach((h) => {
    const at = TENTS[h.seat];
    const up = Math.min(1, (t - (camp.tents[h.seat] ?? -9)) / T.tentSec);
    if (at) add(at.y, () => drawTent(c, at, color(h), Math.max(0, up), !!h.doing.tent));
    if (!h.here || h.doing.tent) return;
    const sit = h.doing.sit !== undefined;
    add(h.y, () =>
      drawWalker(c, h, color(h), t, {
        walking: h.walking && !look.still,
        sit,
        roast: h.doing.roast ? t - h.since : null,
      }),
    );
    for (const f of h.followers) {
      add(f.y, () => drawWalker(c, f, color(h), t + 0.07, { walking: h.walking && !look.still }));
    }
  });
  for (const h of camp.leaving) {
    const k = 1 - (t - h.at) / T.fadeSec;
    if (k <= 0) continue;
    add(h.y, () => {
      c.globalAlpha = k;
      drawWalker(c, h, shadeOf(h.colorId), t);
      for (const f of h.followers) drawWalker(c, f, shadeOf(h.colorId), t);
      c.globalAlpha = 1;
    });
  }
  const fold = camp.folded && 1 - (t - camp.folded.at) / T.tentSec;
  const gone = camp.folded && TENTS[camp.folded.what];
  if (gone && fold && fold > 0) {
    // The tent that went: the last player's place, in the color it had.
    const was = camp.leaving[camp.leaving.length - 1];
    add(gone.y, () => drawTent(c, gone, shadeOf(was?.colorId), Math.min(0.99, fold), false));
  }
  add(96, () => drawBush(c, left('bush')));
  add(49, () => drawPaleRock(c, left('rock')));
  add(45, () => drawOre(c, left('ore')));
  add(136, () => drawWoodpile(c, left('tree')));
  add(44, () => drawTracks(c, left('tracks')));
  add(213, () => drawCooler(c, left('cooler')));
  add(208, () => drawKitchen(c, t, camp.steamAt));
  add(50, () => drawBench(c));
  add(158, () => drawFishing(c, !hikers.some((h) => h.doing.fish)));
  for (const [x, y] of STUMPS) add(y + 0.5, () => stump(c, x, y));
  add(FIRE.y, () => drawFire(c, t));
  const cone = { x: Math.round(camp.cone.x), y: Math.round(camp.cone.y) };
  add(cone.y, () => {
    blob(c, cone.x, cone.y, 3, 2, { o: g(1), f: g(4), s: g(3) });
    px(c, cone.x - 1, cone.y - 1, 1, 1, g(6));
  });
  things.sort((a, b) => a.y - b.y);
  for (const thing of things) thing.draw();

  // Lines in the water, the bar over a hold, and skipping stones.
  for (const h of hikers) {
    if (!h.here || h.doing.tent) continue;
    if (h.doing.fish) {
      const bite = h.doing.fish === 'bite';
      const y = BOBBER.y + (bite ? 2 : Math.round(Math.sin(t * 3)));
      line(c, Math.round(h.x) + 4, Math.round(h.y) - 7, BOBBER.x, y, g(8));
      px(c, BOBBER.x - 1, y - 1, 3, 3, g(1));
      px(c, BOBBER.x, y - 1, 1, 1, g(9));
      px(c, BOBBER.x, y, 1, 1, RED);
      if (bite) ring(c, BOBBER.x, y + 1, 6, 2.5, 18, g(8));
    }
    if (h.doing.hold) {
      const k = Math.min(1, (t - h.since) / Math.max(0.1, holdSec(h.doing.hold)));
      px(c, h.x - 8, h.y - 26, 16, 4, g(0));
      px(c, h.x - 7, h.y - 25, Math.round(14 * k), 2, g(9));
    }
    const stone = camp.stones.get(h.seat);
    if (stone) drawStone(c, h, stone.what, t - stone.at);
  }
}

/** The clearing before anything's drawn: the screen's own green. */
export const CAMP_BACK = SCREEN_GREEN;
