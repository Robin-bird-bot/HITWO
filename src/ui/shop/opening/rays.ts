/**
 * Opening a pack's light (55-medium-fixes-caps-and-the-shop.md, section
 * 14.1), drawn on a canvas over the room, as in the Pack opening preview Wyatt
 * played: a core glow at the pack's mouth, beams fanning up, white ribbons
 * spiralling up, sparks, and the climax's flash.
 *
 * - **Color:** the pack's own for the first [45] % of the build, then turning
 *   to the best card's rarity, done at the climax.
 * - **Size** grows with the rarity (1, 1.22, 1.44, 1.66).
 * - **Lighter effects** (63-phone-patch.md, section 3): half the motes and
 *   sparks, and two fewer ribbons (`BALANCE.phone.lighter`).
 */
import { BALANCE } from '../../../config/balance';
import { RARITIES, type Rarity } from '../../../content/hikerLocks';
import { RARITY_COLORS } from '../../../content/packs';

const O = BALANCE.ui.shop.opening;
const BITS = O.bits;
const LIGHT = BALANCE.phone.lighter;

export type Rgb = readonly [number, number, number];

export const hexRgb = (hex: string): Rgb => {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0) as unknown as Rgb;
};

export const rarityRgb = (r: Rarity): Rgb => hexRgb(RARITY_COLORS[r]);

/** A rarity's place: 0 for Common up to 3 for Legendary. */
export const rank = (r: Rarity): number => RARITIES.indexOf(r);

/** The rays' size by the best card's rarity (1, 1.22, 1.44, 1.66). */
export const sizeOf = (r: Rarity): number => 1 + rank(r) * 0.22;

/** How far the rays have turned to the rarity's color, `t` s into a build of `sec` (0 to 1). */
export function rayMix(t: number, sec: number): number {
  const hold = O.colorHold;
  const x = Math.min(1, Math.max(0, (t - sec * hold) / (sec * (1 - hold))));
  return x * x * (3 - 2 * x);
}

/** The rays' color, `t` s in. */
export function rayColor(pack: Rgb, rarity: Rgb, t: number, sec: number): Rgb {
  const k = rayMix(t, sec);
  return pack.map((v, i) => Math.round(v + (rarity[i]! - v) * k)) as unknown as Rgb;
}

/**
 * `part` of `n` bits: the whole ones, and the one left over by chance (`roll`,
 * 0 to 1), so over many frames it comes out at exactly that share.
 */
export function shareOf(n: number, part: number, roll: number): number {
  const x = n * part;
  const whole = Math.floor(x);
  return whole + (roll < x - whole ? 1 : 0);
}

/** How many dust motes float in the room. */
export const moteCount = (lighter: boolean): number =>
  lighter ? Math.round(BITS.motes * LIGHT.motes) : BITS.motes;

/** How many sparks burst from a card turning (`big` for the kept cards' burst). */
export const burstCount = (r: Rarity, big: number, lighter: boolean, roll: number): number =>
  shareOf((rank(r) + 1) * BITS.burstPerRank * big, lighter ? LIGHT.sparks : 1, roll);

/** How many sparks rise from the pack's mouth this frame. */
export const riseCount = (r: Rarity, lighter: boolean, roll: number): number =>
  shareOf(BITS.rise + rank(r), lighter ? LIGHT.sparks : 1, roll);

/** How many white ribbons spiral up (with Lighter effects, Common has none). */
export const ribbonCount = (best: Rarity, lighter: boolean): number =>
  Math.max(
    0,
    BITS.ribbons + Math.min(BITS.ribbonsMore, rank(best)) - (lighter ? LIGHT.ribbonsFewer : 0),
  );

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  t: number;
  c: Rgb;
  s: number;
}

const WHITE: Rgb = [255, 255, 255];

/** A burst of sparks from a card turning (more for rarer). */
export function burst(
  sparks: Spark[],
  x: number,
  y: number,
  r: Rarity,
  big = 1,
  lighter = false,
): void {
  const n = burstCount(r, big, lighter, Math.random());
  const c = rarityRgb(r);
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2;
    const v = 160 + Math.random() * 380 * (1 + rank(r) * 0.25);
    sparks.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 120,
      life: 0.7 + Math.random() * 0.6,
      t: 0,
      c: Math.random() < 0.5 ? c : WHITE,
      s: 2 + Math.random() * 4,
    });
  }
}

/** Sparks rising from the pack's mouth while the rays build. */
export function rise(
  sparks: Spark[],
  x: number,
  y: number,
  r: Rarity,
  color: Rgb,
  lighter = false,
): void {
  const n = riseCount(r, lighter, Math.random());
  for (let k = 0; k < n; k++)
    sparks.push({
      x: x + (Math.random() - 0.5) * 60,
      y,
      vx: (Math.random() - 0.5) * 260,
      vy: -300 - Math.random() * 500,
      life: 0.9 + Math.random() * 0.7,
      t: 0,
      c: Math.random() < 0.5 ? color : WHITE,
      s: 2 + Math.random() * 3,
    });
}

/** Moves and draws the sparks (world coords, drawn `dy` lower), and drops the spent ones. */
export function drawSparks(
  ctx: CanvasRenderingContext2D,
  sparks: Spark[],
  dt: number,
  dx: number,
  dy: number,
): Spark[] {
  for (const p of sparks) {
    p.t += dt;
    p.vy += 420 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.985;
    const a = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = `rgba(${p.c.join(',')},${a})`;
    const s = Math.round(p.s);
    ctx.fillRect(Math.round(p.x + dx), Math.round(p.y + dy), s, s);
  }
  return sparks.filter((p) => p.t < p.life);
}

export interface RaysFrame {
  /** Seconds since the rip. */
  t: number;
  /** The pack's mouth, in screen px. */
  x: number;
  y: number;
  best: Rarity;
  color: Rgb;
  /** 1 while building; fading to 0 once the cards fly. */
  fade: number;
  /** The climax's flare (1 at the climax, dying away). */
  flare: number;
  /** Lighter effects: fewer ribbons. */
  lighter?: boolean;
}

/** The core glow, the beams and the ribbons. */
export function drawRays(ctx: CanvasRenderingContext2D, f: RaysFrame): void {
  if (f.fade <= 0) return;
  const { x, y, fade, flare } = f;
  const t = Math.max(0, f.t);
  const b = O.build[f.best];
  const build = Math.min(1, t / b.sec);
  const grow = Math.min(1, t / 0.35) * (0.62 + 0.38 * build * build);
  const big = sizeOf(f.best);
  const pulse = 0.85 + 0.15 * Math.sin(t * 14);
  const col = f.color.join(',');
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // The core glow.
  const R = (O.corePx + O.corePerSize * big) * grow * (1 + 0.45 * flare);
  let g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, R));
  g.addColorStop(0, `rgba(255,255,255,${0.9 * fade})`);
  g.addColorStop(0.35, `rgba(${col},${Math.min(1, 0.55 + 0.4 * flare) * fade})`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(1, R), 0, Math.PI * 2);
  ctx.fill();

  // Beams fanning up out of the pack, about 165° across.
  const n = b.beams;
  for (let i = 0; i < n; i++) {
    const base = -Math.PI / 2 + (i / Math.max(1, n - 1) - 0.5) * 2.9;
    const a = base + 0.08 * Math.sin(t * 1.6 + i * 1.7);
    const len = (O.beamPx + O.beamPerSize * big) * grow * (0.75 + 0.25 * Math.sin(i * 2.3 + t * 3));
    const wd = (70 + 42 * big + 28 * Math.sin(i * 1.1 + t * 5)) * grow;
    const ex = x + Math.cos(a) * len;
    const ey = y + Math.sin(a) * len;
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    g = ctx.createLinearGradient(x, y, ex, ey);
    const c = i % 2 ? '255,255,255' : col;
    g.addColorStop(0, `rgba(${c},${Math.min(1, 0.5 * pulse + 0.3 * flare) * fade})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + nx * 4, y + ny * 4);
    ctx.lineTo(ex + nx * wd, ey + ny * wd);
    ctx.lineTo(ex - nx * wd, ey - ny * wd);
    ctx.lineTo(x - nx * 4, y - ny * 4);
    ctx.fill();
  }

  // White ribbons spiralling up.
  const ribbons = ribbonCount(f.best, !!f.lighter);
  ctx.lineCap = 'round';
  for (let k = 0; k < ribbons; k++) {
    const ph = (k * Math.PI * 2) / ribbons;
    const top = Math.min(1, t / 0.6) * 900;
    for (let s = 0; s < 70; s++) {
      const h0 = s * 13;
      const h1 = (s + 1) * 13;
      if (h1 > top) break;
      const amp0 = 22 + h0 * 0.28;
      const amp1 = 22 + h1 * 0.28;
      const x0 = x + amp0 * Math.sin(h0 * 0.016 - t * 7 + ph);
      const x1 = x + amp1 * Math.sin(h1 * 0.016 - t * 7 + ph);
      const front = Math.cos(h0 * 0.016 - t * 7 + ph) > 0;
      ctx.strokeStyle = `rgba(255,255,255,${(front ? 0.75 : 0.3) * (1 - h0 / 920) * fade})`;
      ctx.lineWidth = (front ? 9 : 5) * (1 - h0 / 1100);
      ctx.beginPath();
      ctx.moveTo(x0, y - h0);
      ctx.lineTo(x1, y - h1);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The climax's flash over the whole room: white for Legendary, a soft purple wash for Epic. */
export function drawFlash(
  ctx: CanvasRenderingContext2D,
  best: Rarity,
  since: number,
  w: number,
  h: number,
): void {
  if (best !== 'legendary' && best !== 'epic') return;
  const k = Math.max(0, 1 - since / O.flashSec);
  if (k <= 0) return;
  ctx.fillStyle =
    best === 'legendary'
      ? `rgba(255,240,215,${k * 0.7})`
      : `rgba(${rarityRgb('epic').join(',')},${k * 0.25})`;
  ctx.fillRect(0, 0, w, h);
}

export interface Mote {
  x: number;
  y: number;
  r: number;
  a: number;
  s: number;
}

/** Dust in the room, drifting up slowly (and down as the camera rises). */
export const makeMotes = (n: number = BITS.motes): Mote[] =>
  Array.from({ length: n }, () => ({
    x: Math.random() * 1600,
    y: Math.random() * 2600 - 1300,
    r: 1 + Math.random() * 2.5,
    a: 0.2 + Math.random() * 0.5,
    s: 0.2 + Math.random() * 0.5,
  }));

export function drawMotes(
  ctx: CanvasRenderingContext2D,
  motes: readonly Mote[],
  t: number,
  cam: number,
): void {
  ctx.clearRect(0, 0, 1600, 1000);
  for (const d of motes) {
    const y = ((((d.y + cam * 0.45 - t * 12 * d.s) % 1400) + 1400) % 1400) - 200;
    ctx.fillStyle = `rgba(255,236,210,${d.a * (0.6 + 0.4 * Math.sin(t * 2 + d.x))})`;
    ctx.fillRect(
      Math.round(d.x / 4) * 4,
      Math.round(y / 4) * 4,
      Math.ceil(d.r) * 2,
      Math.ceil(d.r) * 2,
    );
  }
}
