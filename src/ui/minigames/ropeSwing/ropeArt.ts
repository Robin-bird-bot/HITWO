/**
 * Rope Swing's new look (50-gallery-mode-fixes-and-new-looks.md, section 10;
 * mock-up `docs/mockups/dec6/rope-swing/swinging.png`): the layers
 * `tools/art/dec6/layers_games2.py` draws, and the braided ropes as pixels.
 */
import { asset } from '../../../config/assets';
import { g } from '../../../minigames/greens';
import { CHUNKY_HAND_TO_FEET, type Px } from '../shell/pixelPlacement';
import type { PixelColors } from '../shell/pixelSprites';
import { FEET } from '../../../minigames/ropeSwing/logic';

export const ROPE_ART = {
  /** The gorge: sky, mountains and pines, the river, the start ledge's cliff and the leafy branch. */
  background: asset('minigames/rope-swing/background.png'),
  /** The landing ledge's cliff, its left edge where the landing ledge starts. */
  farCliff: asset('minigames/rope-swing/far-cliff.png'),
} as const;

/**
 * The far cliff's piece: as wide as the farthest-left landing ledge needs,
 * its top at `top` (its cap on balance.ts's `ledgeY`, 132). The background
 * fits `anchorY` (26), `ledgeY` and `startEdge` (40).
 */
export const FAR_CLIFF = { w: 240, h: 112, top: 128 } as const;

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

/**
 * A braided rope from its anchor to its end, as the mock-ups draw it: a pixel
 * every ~2 units, dark and light by turns, each with a shadow to its right.
 * A frayed rope is dashed (its rules say so).
 */
export function braid(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  frayed = false,
): { dark: Px[]; light: Px[]; shade: Px[] } {
  const steps = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 1.9));
  const dark: Px[] = [];
  const light: Px[] = [];
  const shade: Px[] = [];
  for (let k = 0; k <= steps; k++) {
    if (frayed && k % 6 >= 4) continue;
    const x = Math.round(x0 + ((x1 - x0) * k) / steps);
    const y = Math.round(y0 + ((y1 - y0) * k) / steps);
    (k % 2 ? dark : light).push({ x, y });
    shade.push({ x: x + 1, y });
  }
  return { dark, light, shade };
}

/** The braid's colors. */
export const BRAID = { dark: g(2), light: g(4), shade: g(3) } as const;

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
