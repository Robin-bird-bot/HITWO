/**
 * Putting the Dec 6 pixel art where a game's logic says things are
 * (50-gallery-mode-fixes-and-new-looks.md, section 10): the chunky hiker by
 * the middle of their feet or by their raised hand, and pixels as one SVG
 * path per color. The logic's sizes never change for the art: a sprite is
 * scaled and placed to sit on them.
 */
import { CHUNKY_HIKER } from './pixelSprites';

/**
 * The chunky hiker's box (18 × 34 sprite pixels), the middle of their body
 * (between the legs) and the middle of their raised hand, from the box's
 * top-left.
 */
export const CHUNKY = { w: 18, h: 34, mid: 10, hand: { x: 16.5, y: 6.5 } } as const;

/** From the raised hand down to the soles, in sprite pixels. */
export const CHUNKY_HAND_TO_FEET = CHUNKY.h - CHUNKY.hand.y;

const { ox, oy } = CHUNKY_HIKER.armUp;

/** `PixelHiker`'s (x, y) for a hiker with the middle of their feet at (x, y). */
export function chunkyByFeet(
  x: number,
  y: number,
  scale: number,
  flip = false,
): { x: number; y: number } {
  const mid = flip ? CHUNKY.w - CHUNKY.mid : CHUNKY.mid;
  return { x: x + (ox - mid) * scale, y: y + (oy - CHUNKY.h) * scale };
}

/** `PixelHiker`'s (x, y) for a hiker whose raised hand is at (x, y). */
export function chunkyByHand(
  x: number,
  y: number,
  scale: number,
  flip = false,
): { x: number; y: number } {
  const hx = flip ? CHUNKY.w - CHUNKY.hand.x : CHUNKY.hand.x;
  return { x: x + (ox - hx) * scale, y: y + (oy - CHUNKY.hand.y) * scale };
}

/** A rect of pixels: `w` and `h` are 1 unless given. */
export interface Px {
  x: number;
  y: number;
  w?: number;
  h?: number;
}

/** Rects as one path (fill it with their color). */
export const pxPath = (rects: readonly Px[]): string =>
  rects
    .filter((r) => (r.w ?? 1) > 0 && (r.h ?? 1) > 0)
    .map((r) => `M${r.x} ${r.y}h${r.w ?? 1}v${r.h ?? 1}h${-(r.w ?? 1)}z`)
    .join('');
