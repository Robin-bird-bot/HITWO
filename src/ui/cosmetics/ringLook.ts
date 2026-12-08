/**
 * Token rings as they're drawn (55-medium-fixes-caps-and-the-shop.md,
 * section 16.1): which ring a pass has on, the ring's size round a token,
 * and the shapes of each (rope twists, pine needles and berries, flames,
 * the aurora's colors). Pure: TokenRing.tsx draws them as SVG.
 */
import { BALANCE } from '../../config/balance';
import {
  isTokenRingId,
  TOKEN_RING_BY_ID,
  type TokenRing,
  type TokenRingId,
} from '../../content/tokenRings';
import { equippedKey, type Styled } from './equip';

/** The ring a pass has on, or none (the default). */
export function equippedRing(pass: Styled | null | undefined): TokenRingId | undefined {
  const key = equippedKey(pass, 'ring');
  return key && isTokenRingId(key) ? key : undefined;
}

/** The ring's look, or none. */
export const ringOf = (pass: Styled | null | undefined): TokenRing | undefined => {
  const id = equippedRing(pass);
  return id ? TOKEN_RING_BY_ID[id] : undefined;
};

/** The gap between a token's edge and its ring: the hiker's color ring, and the cream one when it's selected. */
export const ringGap = (selected: boolean, small: boolean): number =>
  selected ? 6 : small ? 2 : 3;

/**
 * A ring round a token of `size` px, `gap` px out from its edge: the box the
 * ring is drawn in (centered on the token, with room for flames and glow),
 * its inner, middle and outer radii and its width.
 */
export interface RingGeometry {
  box: number;
  center: number;
  inner: number;
  mid: number;
  outer: number;
  width: number;
  /** How far the box sticks out past the token on each side. */
  offset: number;
}

export function ringGeometry(size: number, gap: number): RingGeometry {
  const width = Math.max(3, Math.round(size * BALANCE.cosmetics.rings.look.width));
  const inner = size / 2 + gap;
  const outer = inner + width;
  const pad = Math.ceil(width * 0.6);
  const box = 2 * (outer + pad);
  return {
    box,
    center: box / 2,
    inner,
    mid: (inner + outer) / 2,
    outer,
    width,
    offset: (box - size) / 2,
  };
}

const TAU = Math.PI * 2;
const f = (n: number) => Math.round(n * 100) / 100;

/** A point `r` from the center at angle `a` (0 is up, clockwise). */
function at(g: RingGeometry, r: number, a: number): string {
  return `${f(g.center + r * Math.sin(a))} ${f(g.center - r * Math.cos(a))}`;
}

/** How many of something fit round a circle of radius `r`, `step` px apart. */
const around = (r: number, step: number, least: number) =>
  Math.max(least, Math.round((TAU * r) / step));

/** Trail Rope: the twists, slanting across the rope, and a shine on each. */
export function ropeTwists(g: RingGeometry): { twists: string; shine: string } {
  const n = around(g.mid, g.width * 0.85, 12);
  const slant = (g.width * 0.55) / g.mid;
  let twists = '';
  let shine = '';
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    twists += `M${at(g, g.inner + 0.5, a - slant)}L${at(g, g.outer - 0.5, a + slant)}`;
    const b = a + (0.42 * TAU) / n;
    shine += `M${at(g, g.mid - g.width * 0.1, b - slant * 0.4)}L${at(g, g.outer - g.width * 0.2, b + slant * 0.4)}`;
  }
  return { twists, shine };
}

/** Pine Wreath: tufts of three needles all round, in turn in each green, and berries in threes. */
export function wreathParts(
  g: RingGeometry,
  greens: number,
): { needles: string[]; berries: { cx: number; cy: number; r: number }[] } {
  const n = around(g.mid, g.width * 0.5, 16);
  const needles = Array.from({ length: greens }, () => '');
  const len = g.width * 0.62;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const r = g.mid + (i % 2 ? 1 : -1) * g.width * 0.12;
    const tilt = (g.width * 0.5) / g.mid;
    const k = i % greens;
    needles[k] +=
      `M${at(g, r, a)}L${at(g, r + len, a + tilt)}` +
      `M${at(g, r, a)}L${at(g, r - len * 0.8, a + tilt * 0.8)}` +
      `M${at(g, r, a)}L${at(g, r + len * 0.2, a + tilt * 1.6)}`;
  }
  const berries: { cx: number; cy: number; r: number }[] = [];
  const br = Math.max(1.4, g.width * 0.2);
  for (const a0 of [0.12, 0.45, 0.78]) {
    for (const [dr, da] of [
      [-0.25, 0],
      [0.2, 0.035],
      [0.15, -0.04],
    ] as const) {
      const a = (a0 + da) * TAU;
      const r = g.mid + dr * g.width;
      berries.push({
        cx: f(g.center + r * Math.sin(a)),
        cy: f(g.center - r * Math.cos(a)),
        r: f(br),
      });
    }
  }
  return { needles, berries };
}

/** A flame from radius `base` to `tip` at angle `a`, `half` px wide each side at its foot. */
function flame(g: RingGeometry, a: number, base: number, tip: number, half: number): string {
  const side = half / base;
  const belly = base + (tip - base) * 0.45;
  return (
    `M${at(g, base, a - side)}` +
    `Q${at(g, belly, a - side * 1.1)} ${at(g, tip, a)}` +
    `Q${at(g, belly, a + side * 1.1)} ${at(g, base, a + side)}` +
    `Q${at(g, base - half * 0.5, a)} ${at(g, base, a - side)}Z`
  );
}

/**
 * Campfire: flames all round, pointing out, big and small in turn, each
 * with a yellow heart. The two sets flicker in turn.
 */
export function campfireFlames(g: RingGeometry): {
  a: { flame: string; heart: string };
  b: { flame: string; heart: string };
} {
  const n = around(g.outer, g.width * 1.05, 10);
  const sets = { a: { flame: '', heart: '' }, b: { flame: '', heart: '' } };
  const base = g.inner + g.width * 0.3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const big = i % 2 === 0;
    const tip = g.outer + g.width * (big ? 0.5 : 0.15);
    const half = g.width * (big ? 0.62 : 0.5);
    const set = big ? sets.a : sets.b;
    set.flame += flame(g, a, base, tip, half);
    set.heart += flame(g, a, base + g.width * 0.05, base + (tip - base) * 0.55, half * 0.45);
  }
  return sets;
}

/** Mixes two #rrggbb colors. */
function mix(x: string, y: string, t: number): string {
  const p = (c: string, i: number) => parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(p(x, i) + (p(y, i) - p(x, i)) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/** Aurora: short arcs all round, their colors blending from band to band. */
export function auroraArcs(
  g: RingGeometry,
  bands: readonly string[],
): { d: string; color: string }[] {
  const n = 48;
  const arcs: { d: string; color: string }[] = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU;
    // A hair over, so no seams show between arcs.
    const a1 = ((i + 1.15) / n) * TAU;
    const pos = (i / n) * bands.length;
    const k = Math.floor(pos);
    const color = mix(bands[k % bands.length]!, bands[(k + 1) % bands.length]!, pos - k);
    arcs.push({
      d: `M${at(g, g.mid, a0)}A${f(g.mid)} ${f(g.mid)} 0 0 1 ${at(g, g.mid, a1)}`,
      color,
    });
  }
  return arcs;
}
