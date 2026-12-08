/**
 * Where each hat goes over a portrait (55-medium-fixes-caps-and-the-shop.md,
 * section 17.2), as shares of the 750 × 620 picture, so any view (a card's
 * window, a round token) can place it in its own picture's box.
 *
 * - **Size:** the hat is `fit.width` × its anchor's width
 *   (`BALANCE.cosmetics.hats.fit`).
 * - **Place:** the anchor's point sits `sink` of the hat's height above its
 *   bottom: a head hat's base sinks that far into the head; the sunglasses
 *   (0.5) are centered on the eyes.
 * - **Tilt:** turned round that same point, by the anchor's tilt.
 * - **Order:** the face hat first (drawn under), then the head hat on each head.
 */
import { asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { HAT_BY_ID, type Hat, type HatId, type HatsWorn } from '../../content/hats';
import type { Anchor, HatAnchors } from './hatAnchors';

/** The 750 × 620 picture's width over its height. */
export const PICTURE_ASPECT = 750 / 620;

export interface HatBox {
  id: HatId;
  src: string;
  /** Shares of the picture: left and width of its width, top and height of its height. */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Degrees, clockwise. */
  tilt: number;
  /** The point it turns round, as a share of the hat's own height from its top. */
  origin: number;
}

export const hatSrc = (hat: Hat): string => asset(`hats/${hat.file}.png`);

/** One hat on one anchor. */
export function hatBox(hat: Hat, anchor: Anchor): HatBox {
  const [x, y, w, tilt] = anchor;
  const fit = BALANCE.cosmetics.hats.fit[hat.id];
  const width = w * fit.width;
  const height = width * hat.aspect * PICTURE_ASPECT;
  const origin = 1 - fit.sink;
  return {
    id: hat.id,
    src: hatSrc(hat),
    left: x - width / 2,
    top: y - origin * height,
    width,
    height,
    tilt,
    origin,
  };
}

/** Every hat a hiker has on, over their portrait: the face's first, then one per head. */
export function hatBoxes(anchors: HatAnchors, worn: HatsWorn): HatBox[] {
  const out: HatBox[] = [];
  const face = worn.face ? HAT_BY_ID.get(worn.face) : undefined;
  if (face?.slot === 'face') out.push(hatBox(face, anchors.eyes));
  const head = worn.head ? HAT_BY_ID.get(worn.head) : undefined;
  if (head?.slot === 'head') for (const a of anchors.head) out.push(hatBox(head, a));
  return out;
}

/** A box in pixels, for a picture drawn `w` px wide from (x, y). */
export function inPixels(
  box: HatBox,
  x: number,
  y: number,
  w: number,
): { left: number; top: number; width: number; height: number } {
  const h = w / PICTURE_ASPECT;
  return {
    left: x + box.left * w,
    top: y + box.top * h,
    width: box.width * w,
    height: box.height * h,
  };
}

// ------------------------------------------------------------ the Hat Fitter's handles

/** The smallest anchor width the Hat Fitter's corners allow. */
const MIN_ANCHOR_WIDTH = 0.02;

const DEG = Math.PI / 180;

/**
 * Dragging a corner: the hat's width is twice the pointer's distance from
 * the anchor along the hat's own (tilted) width, so it grows from its middle.
 * `dx`, `dy` are the pointer from the anchor point, in picture pixels; `w` is
 * the picture's width in pixels.
 */
export function sizedWidth(hat: Hat, anchor: Anchor, dx: number, dy: number, w: number): number {
  const t = anchor[3] * DEG;
  const along = Math.abs(dx * Math.cos(t) + dy * Math.sin(t));
  const width = (2 * along) / w / BALANCE.cosmetics.hats.fit[hat.id].width;
  return Math.max(MIN_ANCHOR_WIDTH, width);
}

/**
 * Dragging the dot above: the tilt that points the hat's top at the
 * pointer (`dx`, `dy` from the anchor point), in degrees from -180 to 180.
 */
export function pointedTilt(dx: number, dy: number): number {
  if (!dx && !dy) return 0;
  const t = Math.atan2(dy, dx) / DEG + 90;
  return t > 180 ? t - 360 : t;
}
