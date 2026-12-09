/**
 * Rope Swing's new look (50-gallery-mode-fixes-and-new-looks.md, section 10;
 * mock-up `docs/mockups/dec6/rope-swing/swinging.png`): the layers
 * `tools/art/dec6/layers_games2.py` draws, and the braided ropes as pixels.
 * The longer course (52, section 5; mock-up
 * `docs/mockups/dec6-evening/rope-swing.png`): the scene in pieces that tile
 * across it, the course strip and the power bar.
 */
import { asset } from '../../../config/assets';
import { g } from '../../../minigames/greens';
import { CHUNKY_HAND_TO_FEET, type Px } from '../shell/pixelPlacement';
import type { PixelColors } from '../shell/pixelSprites';
import { FEET } from '../../../minigames/ropeSwing/logic';

export const ROPE_ART = {
  /** The far layer, a screen wide and tiling: sky, mountains and pines (with a slow parallax). */
  far: asset('minigames/rope-swing/far.png'),
  /** The gorge layer, a screen wide and tiling: the river below and the leafy branch above, clear between. */
  gorge: asset('minigames/rope-swing/gorge.png'),
  /** The start ledge's cliff, at the course's left end. */
  nearCliff: asset('minigames/rope-swing/near-cliff.png'),
  /** The landing ledge's cliff, its left edge where the landing ledge starts. */
  farCliff: asset('minigames/rope-swing/far-cliff.png'),
} as const;

/** How wide the tiling layers are: a screen. */
export const LAYER_W = 320;

/**
 * The far cliff's piece: as wide as the widest landing ledge needs, its top
 * at `top` (its cap on balance.ts's `ledgeY`, 132). The gorge layer fits
 * `anchorY` (26) and the river.
 */
export const FAR_CLIFF = { w: 240, h: 112, top: 128 } as const;

/** The start ledge's cliff: out to `startEdge` (40), its cap on `ledgeY` like the far one. */
export const NEAR_CLIFF = { w: 40, h: 112, top: 128 } as const;

/** The far layer moves this much of the camera's way (a slow parallax; none with Reduced Motion). */
export const FAR_PARALLAX = 0.5;

/**
 * The course strip under the HUD (52, section 5): a light box with the
 * ropes as dots and the hiker's spot, the whole course squeezed into it.
 */
export const STRIP = { x: 110, y: 30, w: 100, h: 8, pad: 4 } as const;

/** Where a spot on the course goes on the strip. */
export const stripX = (x: number, course: number): number =>
  STRIP.x + STRIP.pad + (Math.max(0, Math.min(course, x)) / course) * (STRIP.w - STRIP.pad * 2);

/**
 * The power bar beside the hiker (52, section 5; the mock-up's): a framed
 * bar `w` × `h`, `gap` to the right of the hands, its top `up` above them.
 */
export const POWER_BAR = { w: 6, h: 30, gap: 9, up: 6 } as const;

/** The power bar's fill: the inside's bottom `power` (0–1) of the way up, in whole units. */
export function powerFill(power: number): { y: number; h: number } {
  const inside = POWER_BAR.h - 2;
  const h = Math.round(Math.max(0, Math.min(1, power)) * inside);
  return { y: 1 + inside - h, h };
}

/** The hikers' size: from the raised hand (the logic's point) to the feet is the logic's `FEET`. */
export const SWINGER_SCALE = FEET / CHUNKY_HAND_TO_FEET;

/** The knot at a rope's end (the mock-ups' 7 × 6). */
export const KNOT: readonly string[] = [
  '..aaa..',
  'aabbbaa',
  'abbbbba',
  'abbbbba',
  'aabbbaa',
  '..aaa..',
];
export const KNOT_COLORS: PixelColors = { a: g(1), b: g(2) };

/** A leaf on the wind (Tier III and up), as on the branch. */
export const LEAF: readonly string[] = ['.a.', 'aba', '.a.'];
export const LEAF_COLORS: PixelColors = { a: g(3), b: g(4) };

/** A braid's pixels: dark and light by turns, and their shadows. */
export interface BraidPx {
  dark: Px[];
  light: Px[];
  shade: Px[];
}

/**
 * A braided rope from its anchor to its end, as the mock-ups draw it: a pixel
 * every ~2 units, dark and light by turns, each with a shadow to its right.
 * A frayed rope is dashed (its rules say so). The top `red` share of it, from
 * the anchor (57-minigame-changes.md, section 3.2), goes in `red` instead,
 * dashes and all.
 */
export function braid(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  frayed = false,
  red = 0,
): BraidPx & { red: BraidPx } {
  const steps = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.9));
  const green: BraidPx = { dark: [], light: [], shade: [] };
  const top: BraidPx = { dark: [], light: [], shade: [] };
  for (let k = 0; k <= steps; k++) {
    if (frayed && k % 6 >= 4) continue;
    const x = Math.round(x0 + ((x1 - x0) * k) / steps);
    const y = Math.round(y0 + ((y1 - y0) * k) / steps);
    const to = k / steps < red ? top : green;
    (k % 2 ? to.dark : to.light).push({ x, y });
    to.shade.push({ x: x + 1, y });
  }
  return { ...green, red: top };
}

/** The braid's colors. */
export const BRAID = { dark: g(2), light: g(4), shade: g(3) } as const;

/** The red top's colors: the minigames' mistake red, shaded (57, section 3.2). */
export const RED_BRAID = { dark: '#a8302b', light: '#e05a4e', shade: '#7a1f1f' } as const;

/**
 * The swing's trail (decorative): light dots along the rope's circle behind
 * the hiker, as in the mock-up. `angle` is the rope's now (0 straight down),
 * `turning` which way it swings.
 */
export function swingTrail(
  x: number,
  y: number,
  length: number,
  angle: number,
  turning: number,
): Px[] {
  if (!turning) return [];
  return Array.from({ length: 7 }, (_, k) => {
    const a = angle - Math.sign(turning) * (0.15 + k * 0.14);
    return { x: Math.round(x + Math.sin(a) * length), y: Math.round(y + Math.cos(a) * length) };
  });
}
