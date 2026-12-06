/**
 * Hailstorm's new look (50-gallery-mode-fixes-and-new-looks.md, section 10;
 * mock-up `docs/mockups/dec6/hailstorm/throwing.png`): the layers
 * `tools/art/dec6/layers_games2.py` draws (the storm and its snowfield, and
 * ice hail in three sizes), and the pieces that move as pixels.
 */
import { asset } from '../../../config/assets';
import { g } from '../../../minigames/greens';
import type { Size } from '../../../minigames/hailstorm/logic';
import type { Px } from '../shell/pixelPlacement';
import type { PixelColors } from '../shell/pixelSprites';

export const HAIL_ART = {
  /** Storm clouds, snowy pines, the snowfield and its drifts, and the hiker's shadow at HERO. */
  background: asset('minigames/hailstorm/background.png'),
  big: asset('minigames/hailstorm/hail-big.png'),
  medium: asset('minigames/hailstorm/hail-medium.png'),
  small: asset('minigames/hailstorm/hail-small.png'),
} as const satisfies Record<'background' | Size, string>;

/**
 * Each hailstone's PNG is (2r + 1) × 2r with its middle at pixel (r, r), at
 * balance.ts's radius (big 12, medium 7, small 4). A stone is drawn at the
 * logic's radius, so it still fits if that changes.
 */
export function hailBox(x: number, y: number, r: number) {
  return { x: Math.round(x - r - 0.5), y: Math.round(y - r), width: 2 * r + 1, height: 2 * r };
}

/** The hiker at half the mock-ups' size, in the middle of the logic's hit circle. */
export const THROWER_SCALE = 0.5;

/** A snowball in flight (the mock-ups' 6 × 6). */
export const SNOWBALL: readonly string[] = [
  '.aaaa.',
  'abbbba',
  'abbbba',
  'abbbba',
  'abbbba',
  '.aaaa.',
];
export const SNOWBALL_COLORS: PixelColors = { a: g(5), b: g(9) };

/** The crosshair at the aim line's end (14 × 14, its middle at 7, 7). */
export const CROSSHAIR: readonly string[] = [
  '......aa......',
  '......aa......',
  '.....aaaa.....',
  '...aa.aa.aa...',
  '...a..aa..a...',
  '..a...aa...a..',
  'aaaaaaaaaaaaaa',
  'aaaaaaaaaaaaaa',
  '..a...aa...a..',
  '...a..aa..a...',
  '...aa.aa.aa...',
  '.....aaaa.....',
  '......aa......',
  '......aa......',
];
export const CROSSHAIR_COLORS: PixelColors = { a: g(2) };

/** How far out the aim line's dashes go, and the crosshair sits (scene units from the hiker). */
export const AIM = { from: 12, every: 7, dashes: 7, cross: 66 } as const;

/** The aim line: short dashes from the hiker out toward the crosshair, as in the mock-up. */
export function aimDashes(x: number, y: number, deg: number): Px[] {
  const a = (deg * Math.PI) / 180;
  const across = Math.abs(Math.cos(a)) >= Math.abs(Math.sin(a));
  return Array.from({ length: AIM.dashes }, (_, k) => {
    const d = AIM.from + k * AIM.every;
    return {
      x: Math.round(x + Math.cos(a) * d),
      y: Math.round(y + Math.sin(a) * d),
      w: across ? 2 : 1,
      h: across ? 1 : 2,
    };
  });
}

/** Where the crosshair's top-left goes. */
export function crosshairAt(x: number, y: number, deg: number): { x: number; y: number } {
  const a = (deg * Math.PI) / 180;
  return {
    x: Math.round(x + Math.cos(a) * AIM.cross) - 7,
    y: Math.round(y + Math.sin(a) * AIM.cross) - 7,
  };
}

/** A falling stone's streaks (decorative): three dashes trailing behind it. */
export function streaks(x: number, y: number, vx: number, vy: number, r: number): Px[] {
  const speed = Math.hypot(vx, vy);
  if (!speed) return [];
  const ux = -vx / speed;
  const uy = -vy / speed;
  const down = Math.abs(vy) >= Math.abs(vx);
  return [0, 1, 2].map((k) => ({
    x: Math.round(x + ux * (r + 2 + k * 4)),
    y: Math.round(y + uy * (r + 2 + k * 4)),
    w: down ? 1 : 2,
    h: down ? 2 : 1,
  }));
}

/** A stone breaking: shards flying out (the mock-up's five). */
export const SHARDS: readonly (readonly [number, number])[] = [
  [-6, -4],
  [8, -6],
  [-4, 8],
  [10, 6],
  [0, -9],
];
