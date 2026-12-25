/**
 * Rafting's river in pixel art (57-minigame-changes.md, section 8.4): the
 * drawing of `u56/mockups/tools/rafting_mock.py` (Dec 8) ported to a
 * 320 × 240 buffer of pixels, drawn each frame onto a canvas. All in the GPS
 * greens: grassy banks with trees of different sizes (and their shadows),
 * bank boulders, a dark edge and tufts; lighter shallows; ripples and specks
 * drifting down; rocks with foam rings, drifting logs, whirlpools, rapids,
 * waterfall chutes and low branches; the raft of five logs, lashed with
 * rope, with the hikers sitting in their colors, a paddle (dipping on a
 * stroke, with a splash) and a small wake.
 *
 * Where things are drawn matches where they hit (`rafting/logic.ts`): a
 * rock's ellipse, a log's trunk, a branch's reach from its bank, a chute's
 * shelf and gaps, a whirlpool's pool.
 */
import { BALANCE } from '../../../config/balance';
import { LCD_GREENS } from '../../../minigames/palette';
import { HEIGHT, logX, rockHalfH, type RaftingState } from '../../../minigames/rafting/logic';

const RF = BALANCE.minigames.rafting;
export const W = 320;
export const H = 240;
const [L, R] = RF.river;

/** '#RRGGBB' as a canvas pixel (little-endian RGBA). */
export function pixel(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

const C = LCD_GREENS.map(pixel);
/** The hikers' faces from above (the mock-up's). */
const FACE = pixel('#FFEBD2');

/** Python's modulo (never negative) and floor division, as the mock-up uses them. */
const mod = (a: number, n: number) => ((a % n) + n) % n;
const fdiv = (a: number, n: number) => Math.floor(a / n);

/** A small seeded random for the banks' trees (the same trees each time a stretch of bank comes by). */
function decor(seed: number) {
  let a = (seed * 2654435761) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)) };
}

/** PIL's drawing calls on a buffer of pixels: points, rectangles, lines and ellipses (boxes include both ends). */
export class Pixels {
  readonly buf: Uint32Array;

  constructor(buf: Uint32Array) {
    this.buf = buf;
  }

  fill(c: number) {
    this.buf.fill(c);
  }

  dot(x: number, y: number, c: number) {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px >= 0 && px < W && py >= 0 && py < H) this.buf[py * W + px] = c;
  }

  rect(x0: number, y0: number, x1: number, y1: number, c: number) {
    const a = Math.max(0, Math.round(x0));
    const b = Math.min(W - 1, Math.round(x1));
    const top = Math.max(0, Math.round(y0));
    const bottom = Math.min(H - 1, Math.round(y1));
    for (let y = top; y <= bottom; y++) {
      if (a <= b) this.buf.fill(c, y * W + a, y * W + b + 1);
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: number, width = 1) {
    let x = Math.round(x0);
    let y = Math.round(y0);
    const xe = Math.round(x1);
    const ye = Math.round(y1);
    const dx = Math.abs(xe - x);
    const dy = -Math.abs(ye - y);
    const sx = x < xe ? 1 : -1;
    const sy = y < ye ? 1 : -1;
    // A wide line: copies side by side, across its main direction.
    const across = dx >= -dy;
    const from = -Math.floor((width - 1) / 2);
    let err = dx + dy;
    for (;;) {
      for (let k = from; k < from + width; k++) {
        if (across) this.dot(x, y + k, c);
        else this.dot(x + k, y, c);
      }
      if (x === xe && y === ye) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }

  /** An ellipse in the box from (x0, y0) to (x1, y1): filled, or only its outline. */
  ellipse(x0: number, y0: number, x1: number, y1: number, fill: number | null, outline?: number) {
    const ax0 = Math.round(x0);
    const ay0 = Math.round(y0);
    const ax1 = Math.round(x1);
    const ay1 = Math.round(y1);
    const cx = (ax0 + ax1) / 2;
    const cy = (ay0 + ay1) / 2;
    const a = (ax1 - ax0) / 2 + 0.4;
    const b = (ay1 - ay0) / 2 + 0.4;
    const inside = (x: number, y: number) => ((x - cx) / a) ** 2 + ((y - cy) / b) ** 2 <= 1;
    const top = Math.max(0, ay0);
    const bottom = Math.min(H - 1, ay1);
    for (let y = top; y <= bottom; y++) {
      if (outline === undefined) {
        // A row of the fill at once.
        const t = (y - cy) / b;
        if (t * t > 1) continue;
        const half = a * Math.sqrt(1 - t * t);
        const from = Math.max(0, Math.ceil(cx - half));
        const to = Math.min(W - 1, Math.floor(cx + half));
        if (fill !== null && from <= to) this.buf.fill(fill, y * W + from, y * W + to + 1);
        continue;
      }
      for (let x = Math.max(0, ax0); x <= Math.min(W - 1, ax1); x++) {
        if (!inside(x, y)) continue;
        const edge =
          !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        if (edge) this.buf[y * W + x] = outline;
        else if (fill !== null) this.buf[y * W + x] = fill;
      }
    }
  }
}

/** Pixels that let some of what's under them through: another player's paddle (88, section 2). */
class SeeThrough extends Pixels {
  /** What was under each pixel, so a line drawn over itself isn't darker. */
  private readonly under = new Map<number, number>();
  private readonly share: number;

  constructor(buf: Uint32Array, share: number) {
    super(buf);
    this.share = share;
  }

  override dot(x: number, y: number, c: number) {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px < 0 || px >= W || py < 0 || py >= H) return;
    const i = py * W + px;
    const was = this.under.get(i) ?? this.buf[i]!;
    this.under.set(i, was);
    let out = 255 << 24;
    for (const at of [0, 8, 16]) {
      const a = (was >> at) & 255;
      const b = (c >> at) & 255;
      out |= Math.round(a + (b - a) * this.share) << at;
    }
    this.buf[i] = out >>> 0;
  }
}

/** Online: one player's paddle (88, section 2). */
export interface PaddleLook {
  /** The side of the raft it's on: −1 left, 1 right. */
  side: -1 | 1;
  /** Its place on that side, from the front, of how many. */
  k: number;
  of: number;
  /** How far through a stroke it is (0–1), or null at rest. */
  dip: number | null;
  color: string;
  /** How solid it is: this player's own is all of it, with a light edge. */
  opacity: number;
}

/** What to draw besides the game: the time for the water's motion, the hikers' colors, the raft's blink and shake. */
export interface RiverLook {
  /** Seconds, for ripples, spirals, chevrons and foam (0 for reduced motion: they hold still). */
  t: number;
  /** The colors of the hikers on the raft, front of the line first. */
  colors: readonly string[];
  /** False on the off beat of the blink after a hit. */
  raftShown: boolean;
  /** Up or down a pixel after a splash through a chute. */
  shake: number;
  /** Reduced motion: the specks go with the river instead of drifting on their own. */
  reduced: boolean;
  /**
   * Just after a paddle stroke (58-hikers-unlocks-and-crafters.md, section
   * 20): the paddle dipping on `side` (−1 left, 1 right: the side it pushes
   * from) with a small splash, `k` of the way through (0–1); else at rest.
   */
  dip?: { side: -1 | 1; k: number } | null;
  /** Online: everyone's paddles, in place of the one. */
  paddles?: readonly PaddleLook[];
}

/** The banks' wobble at a spot up the course: the left and right edges. */
const edges = (wy: number): [number, number] => [
  L + Math.trunc(3 * Math.sin(wy * 0.07)),
  R + Math.trunc(3 * Math.sin(wy * 0.05 + 2)),
];

/** Draws one frame of the river and the raft into `px`. */
export function drawRiver(px: Pixels, s: RaftingState, look: RiverLook): void {
  const { t } = look;
  // The course at the screen's bottom edge; up the course is up the screen.
  const cam = s.traveled - (H - RF.raftY);
  const sy = (wy: number) => Math.trunc(H - (wy - cam));
  px.fill(C[3]!);

  // Banks: grass, a dark edge, tufts.
  px.rect(0, 0, L - 1, H, C[6]!);
  px.rect(R + 1, 0, W, H, C[6]!);
  for (let y = 0; y < H; y++) {
    const wy = cam + (H - y);
    const [e1, e2] = edges(wy);
    for (let x = e1 - 3; x < e1; x++) px.dot(x, y, C[4]!);
    for (let x = e2 + 1; x < e2 + 4; x++) px.dot(x, y, C[4]!);
    px.dot(e1, y, C[7]!);
    px.dot(e2, y, C[7]!);
    if (mod(Math.trunc(wy), 9) === 0) {
      px.dot(e1 - 6, y, C[5]!);
      px.dot(e1 - 7, y + 1, C[5]!);
      px.dot(e2 + 7, y, C[5]!);
    }
  }
  // Trees (and their shadows) of different sizes, and boulders, every [30] up each bank.
  for (let k = -3; k < 16; k++) {
    const wy0 = fdiv(cam, 30) * 30 + k * 30;
    for (const right of [false, true]) {
      const rr = decor(wy0 * 2 + (right ? 1 : 0));
      const bx = right ? rr.int(R + 16, W - 6) : rr.int(6, L - 16);
      const yy = sy(wy0 + rr.int(0, 25));
      const r = rr.int(7, 14);
      const boulder = rr.next() < 0.25;
      if (yy < -r - 4 || yy > H + r + 4) continue;
      if (boulder) {
        px.ellipse(bx - 5, yy - 4, bx + 5, yy + 4, C[3]!);
        px.ellipse(bx - 4, yy - 4, bx + 2, yy + 1, C[5]!);
        continue;
      }
      px.ellipse(bx - r, yy - r + 3, bx + r, yy + r + 3, C[1]!);
      px.ellipse(bx - r, yy - r, bx + r, yy + r, C[2]!);
      px.ellipse(bx - r + 2, yy - r + 1, bx + r - 4, yy + r - 5, C[3]!);
      const q = fdiv(r, 2);
      px.ellipse(bx - r + 4, yy - r + 2, bx - r + 4 + q, yy - r + 2 + q, C[4]!);
      for (let n = 0; n < 3; n++)
        px.dot(bx + rr.int(fdiv(-r, 2), q), yy + rr.int(fdiv(-r, 2), q), C[4]!);
    }
  }
  // Shallows: a lighter band along each bank.
  for (let y = 0; y < H; y++) {
    const wy = cam + (H - y);
    const [e1, e2] = edges(wy);
    px.rect(e1 + 1, y, e1 + 6, y, C[4]!);
    px.rect(e2 - 6, y, e2 - 1, y, C[4]!);
    if (mod(Math.trunc(wy), 7) === 0) {
      px.dot(e1 + 2, y, C[6]!);
      px.dot(e2 - 3, y, C[6]!);
    }
  }
  // The water: ripples drifting down, and specks.
  const drift = mod(Math.trunc(t * 60), 8);
  for (let k = 0; k < 70; k++) {
    const x = L + 6 + mod(k * 37, R - L - 12);
    const wy = mod(k * 53, 260) + fdiv(cam, 260) * 260;
    for (const rep of [0, 260]) {
      const y = sy(wy + rep) + drift;
      if (y >= 0 && y < H) px.rect(x, y, x + 5, y, C[4]!);
    }
  }
  const flow = look.reduced ? Math.trunc(cam) : Math.trunc(t * 90);
  for (let k = 0; k < 40; k++) {
    const x = L + 4 + mod(k * 61, R - L - 8);
    const y = mod(k * 29 + flow, H);
    px.rect(x, y, x + 2, y, C[5]!);
  }

  // Things on the river: rapids and chutes under the rest; branches over the water last.
  const order = { rapids: 0, chute: 1, whirlpool: 2, rock: 3, log: 4, branch: 5 } as const;
  const things = s.things
    .filter((th) => {
      const y = sy(th.at);
      return y > -60 && y < H + 60;
    })
    .sort((a, b) => order[a.kind] - order[b.kind]);
  for (const th of things) {
    const y = sy(th.at);
    switch (th.kind) {
      case 'rapids': {
        // Rows of white chevrons across part of the river.
        const top = y - HEIGHT.rapids / 2 + 3;
        const x0 = Math.round(th.x - th.w / 2);
        const x1 = Math.round(th.x + th.w / 2);
        for (let row = 0; row < 3; row++) {
          const yy = top + row * 7 + mod(Math.trunc(t * 40), 7);
          for (let x = x0; x < x1 - 8; x += 10) {
            px.line(x, yy, x + 4, yy - 3, C[8]!);
            px.line(x + 4, yy - 3, x + 8, yy, C[8]!);
          }
        }
        break;
      }
      case 'rock': {
        // Foam rings, the rock, its light side.
        const rx = th.w / 2;
        const ry = rockHalfH(th);
        const x = th.x;
        px.ellipse(x - rx - 3, y - ry + 1, x + rx + 3, y + ry + 5, null, C[8]!);
        px.ellipse(x - rx - 1, y - ry + 3, x + rx + 1, y + ry + 4, null, C[7]!);
        px.ellipse(x - rx, y - ry, x + rx, y + ry, C[2]!);
        px.ellipse(x - rx + 2, y - ry + 1, x + rx - 3, y + ry - 4, C[4]!);
        px.ellipse(x - rx + 4, y - ry + 2, x - rx + 4 + rx / 2, y - ry + 2 + ry / 2, C[6]!);
        break;
      }
      case 'log': {
        // A wake, the trunk with its bark, and a cut end.
        const x = logX(s, th);
        const hw = Math.floor(th.w / 2);
        px.rect(x - hw - 6, y + 4, x + hw + 6, y + 4, C[7]!);
        px.rect(x - hw, y - 3, x + hw, y + 3, C[2]!);
        px.rect(x - hw + 1, y - 2, x + hw - 1, y, C[4]!);
        for (let bx = Math.trunc(x - hw + 4); bx < Math.trunc(x + hw - 2); bx += 6) {
          px.dot(bx, y + 1, C[1]!);
          px.dot(bx + 1, y - 1, C[3]!);
        }
        px.ellipse(x + hw - 3, y - 3, x + hw + 3, y + 3, C[6]!);
        px.dot(x + hw, y, C[4]!);
        break;
      }
      case 'whirlpool': {
        // A dark pool and a turning spiral.
        const r = th.r ?? 0;
        const x = th.x;
        px.ellipse(x - r, y - r, x + r, y + r, C[2]!);
        for (let a = 0; a < 720; a += 6) {
          const rr = r * (1 - a / 760);
          const ang = (a * Math.PI) / 180 + t * 5;
          px.dot(
            Math.trunc(x + rr * Math.cos(ang)),
            Math.trunc(y + rr * Math.sin(ang) * 0.8),
            mod(a, 48) < 24 ? C[7]! : C[5]!,
          );
        }
        px.dot(x, y, C[0]!);
        px.dot(x + 1, y, C[0]!);
        break;
      }
      case 'chute': {
        const gaps = th.gaps ?? [];
        // The drop below the shelf, then foam and mist.
        px.rect(L, y + 2, R, y + 8, C[1]!);
        const foam = Math.trunc(t * 40);
        for (let mx = L; mx < R; mx++) {
          for (let my = y + 9; my < y + 15; my++) {
            const v = mod(mx * 7 + my * 13 + foam, 9);
            if (v < 3) px.dot(mx, my, v === 0 ? C[9]! : C[8]!);
          }
        }
        // Each gap: a smooth tongue leading in, white water pouring through.
        const pour = Math.trunc(t * 60);
        for (const [g0, g1] of gaps) {
          const mid = Math.floor((g0 + g1) / 2);
          for (let gy = y - 16; gy < y - 3; gy++) {
            const half = fdiv(gy - (y - 16), 2) + 2;
            px.rect(mid - half, gy, mid + half, gy, C[5]!);
          }
          for (let gx = Math.round(g0); gx < Math.round(g1); gx++) {
            for (let gy = y - 3; gy < y + 15; gy++) {
              const v = mod(gx * 3 + gy + pour, 6);
              px.dot(gx, gy, v === 0 ? C[9]! : v < 3 ? C[8]! : C[7]!);
            }
          }
        }
        // The shelf of rocks, never into a gap.
        const rr = decor(Math.round(th.at));
        let x = L - 2;
        while (x < R) {
          const inGap = gaps.find(([g0, g1]) => g0 - 4 <= x && x < g1);
          if (inGap) {
            x = Math.round(inGap[1]) + 1;
            continue;
          }
          const next = gaps.filter(([g0]) => g0 > x).sort((a, b) => a[0] - b[0])[0];
          const room = next ? Math.floor((next[0] - x) / 2) : 99;
          const r = Math.min(rr.int(4, 8), room);
          if (r < 3 && next) {
            x = Math.round(next[1]) + 1;
            continue;
          }
          px.ellipse(x, y - r + 2, x + 2 * r, y + r + 2, C[1]!);
          px.ellipse(x, y - r, x + 2 * r, y + r, C[2]!);
          px.ellipse(x + 2, y - r + 1, x + 2 * r - 3, y + r - 3, C[4]!);
          px.dot(x + 3, y - r + 2, C[6]!);
          px.dot(x + 4, y - r + 2, C[6]!);
          x += 2 * r - 3;
        }
        break;
      }
      case 'branch': {
        // From past the bank over the river: its shadow on the water, the limb, leaf clumps.
        const left = th.side !== 'right';
        const x0 = left ? L - 10 : R + 10;
        const dir = left ? 1 : -1;
        // The leaves end where the branch reaches (its hit).
        const reach = (th.reach ?? 0) + 4;
        for (let k2 = 0; k2 < reach; k2 += 2) {
          const xx = x0 + dir * k2;
          const yy = y + 8 + Math.trunc(3 * Math.sin(k2 * 0.15));
          px.ellipse(xx - 5, yy - 3, xx + 5, yy + 3, C[2]!);
        }
        px.line(x0, y, x0 + dir * reach, y - 6, C[1]!, 3);
        for (let k2 = 14; k2 < reach; k2 += 11) {
          const xx = x0 + dir * k2;
          const yy = y - Math.trunc((6 * k2) / reach);
          px.ellipse(xx - 7, yy - 6, xx + 7, yy + 6, C[3]!);
          px.ellipse(xx - 5, yy - 5, xx + 4, yy + 3, C[5]!);
          px.dot(xx - 2, yy - 3, C[7]!);
        }
        break;
      }
    }
  }

  // The raft: a wake, five logs, the rope, the hikers from above, a paddle.
  if (!look.raftShown) return;
  const rx = Math.round(s.x);
  const ry = RF.raftY + look.shake;
  px.line(rx - 20, ry + 14, rx - 24, ry + 22, C[7]!);
  px.line(rx + 20, ry + 14, rx + 24, ry + 22, C[7]!);
  for (let i = 0; i < 5; i++) {
    const lx = rx - 15 + i * 6;
    px.rect(lx, ry - 12, lx + 5, ry + 13, C[1]!);
    px.rect(lx + 1, ry - 11, lx + 4, ry + 12, C[5]!);
    px.dot(lx + 2, ry - 11, C[7]!);
    px.dot(lx + 2, ry + 12, C[3]!);
  }
  px.rect(rx - 16, ry - 7, rx + 15, ry - 7, C[8]!);
  px.rect(rx - 16, ry + 8, rx + 15, ry + 8, C[8]!);
  const n = look.colors.length;
  const gap = n > 3 ? 7 : 9;
  look.colors.forEach((color, i) => {
    const hx = rx + Math.round((i - (n - 1) / 2) * gap);
    const hy = ry - 2 + (i % 2 === 1 ? 2 : 0);
    px.ellipse(hx - 3, hy - 3, hx + 3, hy + 3, pixel(color));
    px.ellipse(hx - 2, hy - 3, hx + 1, hy - 1, FACE);
    px.dot(hx, hy + 4, C[1]!);
  });
  if (look.paddles) {
    // This player's own last, on top.
    for (const p of [...look.paddles].sort((a, b) => a.opacity - b.opacity))
      drawPaddle(px, p, rx, ry);
    return;
  }
  if (!look.dip) {
    px.line(rx + 18, ry - 4, rx + 26, ry + 8, C[2]!, 2);
    return;
  }
  // A stroke: the paddle on the side it pushes from, its blade sweeping back through the water, a splash round it.
  const { side, k } = look.dip;
  const bx = rx + side * (26 + Math.round(k * 2));
  const by = ry - 4 + Math.round(k * 14);
  px.line(rx + side * 17, ry - 7, bx, by, C[2]!, 2);
  const r = 2 + Math.round(k * 3);
  for (const [dx, dy] of SPLASH) px.dot(bx + dx * r, by + dy * r, C[9]!);
  px.dot(bx, by + r + 1, C[8]!);
}

/** The splash's drops round the blade, as a way out from it. */
const SPLASH: readonly (readonly [number, number])[] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [-1, -1],
  [1, -1],
  [-0.6, 0.8],
  [0.6, 0.8],
];

/** A player's paddle in their color: at rest beside the raft, or its blade sweeping back with a splash. */
function drawPaddle(px: Pixels, p: PaddleLook, rx: number, ry: number): void {
  const own = p.opacity >= 1;
  const to = own ? px : new SeeThrough(px.buf, p.opacity);
  const y = ry + (p.of > 1 ? (p.k === 0 ? -5 : 6) : 0);
  const [x0, y0] = [rx + p.side * 17, y - (p.dip === null ? 4 : 7)];
  const x1 = rx + p.side * (26 + Math.round((p.dip ?? 0) * 2));
  const y1 = p.dip === null ? y + 8 : y - 4 + Math.round(p.dip * 14);
  to.line(x0, y0, x1, y1, own ? C[9]! : C[1]!, 4);
  to.line(x0, y0, x1, y1, pixel(p.color), 2);
  if (p.dip === null) return;
  const r = 3 + Math.round(p.dip * 3);
  for (const [dx, dy] of SPLASH) px.dot(x1 + dx * r, y1 + dy * r, C[9]!);
  px.dot(x1, y1 + r + 1, C[8]!);
}
