/**
 * Where Ranger Finn's box and the arrow go (49-tutorial-gallery-and-rewards.md,
 * section 9.4), in stage pixels. Pure.
 *
 * - **The box** sits near what's highlighted without covering it: below it,
 *   above it, beside it, or in a corner, whichever covers it least. Nothing
 *   highlighted: bottom center.
 * - **The arrow** comes from the side of the target with the most room.
 */
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage/fitStage';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The box's size on the stage (its text is kept short enough to fit). */
export const BOX = { w: 640, h: 230 };
/** Room kept clear on the left for the progress rail, and at the edges. */
export const RAIL_W = 76;
const EDGE = 16;
/** The gap between the box and what it points at. */
const GAP = 28;

/** The box that holds all of these, or null for none. */
export function unionOf(rects: readonly Rect[]): Rect | null {
  if (!rects.length) return null;
  const x = Math.min(...rects.map((r) => r.x));
  const y = Math.min(...rects.map((r) => r.y));
  const right = Math.max(...rects.map((r) => r.x + r.w));
  const bottom = Math.max(...rects.map((r) => r.y + r.h));
  return { x, y, w: right - x, h: bottom - y };
}

/** How much two boxes overlap, in square pixels. */
export function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

const clampX = (x: number) => Math.max(RAIL_W, Math.min(STAGE_WIDTH - BOX.w - EDGE, x));
const clampY = (y: number) => Math.max(EDGE, Math.min(STAGE_HEIGHT - BOX.h - EDGE, y));

/** Bottom center: where the box goes with nothing highlighted. */
export const BOTTOM_CENTER = {
  x: Math.round((STAGE_WIDTH - BOX.w) / 2),
  y: STAGE_HEIGHT - BOX.h - 40,
};

/** The box's top-left corner for what's highlighted (their union). */
export function boxSpot(target: Rect | null): { x: number; y: number } {
  if (!target) return BOTTOM_CENTER;
  const cx = clampX(target.x + target.w / 2 - BOX.w / 2);
  const cy = clampY(target.y + target.h / 2 - BOX.h / 2);
  const candidates = [
    { x: cx, y: target.y + target.h + GAP },
    { x: cx, y: target.y - GAP - BOX.h },
    { x: target.x + target.w + GAP, y: cy },
    { x: target.x - GAP - BOX.w, y: cy },
    BOTTOM_CENTER,
    { x: BOTTOM_CENTER.x, y: EDGE + 60 },
    { x: RAIL_W, y: STAGE_HEIGHT - BOX.h - EDGE },
    { x: STAGE_WIDTH - BOX.w - EDGE, y: STAGE_HEIGHT - BOX.h - EDGE },
    { x: RAIL_W, y: EDGE },
    { x: STAGE_WIDTH - BOX.w - EDGE, y: EDGE },
  ];
  // The first that fits on the stage and covers nothing; else the one that covers least.
  const fits = (p: { x: number; y: number }) =>
    p.x >= RAIL_W &&
    p.y >= EDGE &&
    p.x + BOX.w <= STAGE_WIDTH - EDGE + 0.5 &&
    p.y + BOX.h <= STAGE_HEIGHT - EDGE + 0.5;
  const placed = candidates.filter(fits);
  const clear = placed.find((p) => overlap({ ...p, ...BOX }, target) === 0);
  if (clear) return clear;
  let best = BOTTOM_CENTER;
  let least = Infinity;
  for (const p of placed) {
    const o = overlap({ ...p, ...BOX }, target);
    if (o < least) {
      least = o;
      best = p;
    }
  }
  return best;
}

export type Side = 'top' | 'bottom' | 'left' | 'right';

/** The side of the target with the most room for the arrow (not where the box is). */
export function arrowSide(target: Rect, box?: Rect): Side {
  const room: Record<Side, number> = {
    top: target.y,
    bottom: STAGE_HEIGHT - (target.y + target.h),
    left: target.x - RAIL_W,
    right: STAGE_WIDTH - (target.x + target.w),
  };
  // A side the box sits on loses its room.
  if (box) {
    if (box.y >= target.y + target.h) room.bottom = -1;
    if (box.y + box.h <= target.y) room.top = -1;
    if (box.x >= target.x + target.w) room.right = -1;
    if (box.x + box.w <= target.x) room.left = -1;
  }
  return (Object.keys(room) as Side[]).reduce((a, b) => (room[b] > room[a] ? b : a));
}
