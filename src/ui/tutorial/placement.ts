/**
 * Where Ranger Finn's box and the arrow go (49-tutorial-gallery-and-rewards.md,
 * section 9.4), in stage pixels. Pure.
 *
 * - **The box** sits near what's highlighted without covering it: below it,
 *   above it, beside it, or in a corner, whichever covers it least, and never
 *   over the first target if it can help it. Over a big window it keeps off
 *   the bottom, where the buttons are. Nothing highlighted: bottom center.
 * - **The arrow** comes from the side of the target with the most room.
 *
 * `stage`: the stage's size, 1600 × 1000 or the phone stage's
 * (70-phone-hike.md, section 12).
 */
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage/fitStage';

/** The stage's size in stage pixels. */
export interface StageSize {
  width: number;
  height: number;
}

const FULL: StageSize = { width: STAGE_WIDTH, height: STAGE_HEIGHT };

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
/** How much of a target counts as its bottom: a third, and at least this many pixels. */
const BOTTOM_BAND = 1 / 3;
const BOTTOM_BAND_MIN = 90;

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

const clampX = (x: number, stage: StageSize) =>
  Math.max(RAIL_W, Math.min(stage.width - BOX.w - EDGE, x));
const clampY = (y: number, stage: StageSize) =>
  Math.max(EDGE, Math.min(stage.height - BOX.h - EDGE, y));

/** Bottom center on a stage this size: where the box goes with nothing highlighted. */
export function bottomCenter(stage: StageSize = FULL): { x: number; y: number } {
  return { x: Math.round((stage.width - BOX.w) / 2), y: stage.height - BOX.h - 40 };
}

/** Bottom center on the 1600 × 1000 stage. */
export const BOTTOM_CENTER = bottomCenter();

/** A target's bottom part, where a window's buttons are. */
function bottomOf(t: Rect): Rect {
  const h = Math.max(BOTTOM_BAND_MIN, t.h * BOTTOM_BAND);
  return { x: t.x, y: t.y + t.h - Math.min(h, t.h), w: t.w, h: Math.min(h, t.h) };
}

/** The spots beside a target: below, above, right, left. */
function around(target: Rect, stage: StageSize): { x: number; y: number }[] {
  const cx = clampX(target.x + target.w / 2 - BOX.w / 2, stage);
  const cy = clampY(target.y + target.h / 2 - BOX.h / 2, stage);
  return [
    { x: cx, y: target.y + target.h + GAP },
    { x: cx, y: target.y - GAP - BOX.h },
    { x: target.x + target.w + GAP, y: cy },
    { x: target.x - GAP - BOX.w, y: cy },
  ];
}

/**
 * The box's top-left corner for what's highlighted. The first target is the
 * one to act on (the arrow points at it), so covering it costs the most; the
 * others count by how much of them the box hides.
 */
export function boxSpot(
  targets: readonly Rect[],
  stage: StageSize = FULL,
): { x: number; y: number } {
  const center = bottomCenter(stage);
  const first = targets[0];
  if (!first) return center;
  const all = unionOf(targets)!;
  const candidates = [
    ...around(first, stage),
    ...(targets.length > 1 ? around(all, stage) : []),
    center,
    { x: center.x, y: EDGE + 60 },
    { x: RAIL_W, y: stage.height - BOX.h - EDGE },
    { x: stage.width - BOX.w - EDGE, y: stage.height - BOX.h - EDGE },
    { x: RAIL_W, y: EDGE },
    { x: stage.width - BOX.w - EDGE, y: EDGE },
  ];
  const fits = (p: { x: number; y: number }) =>
    p.x >= RAIL_W &&
    p.y >= EDGE &&
    p.x + BOX.w <= stage.width - EDGE + 0.5 &&
    p.y + BOX.h <= stage.height - EDGE + 0.5;
  // Windows keep their buttons along the bottom, so hiding a target's bottom
  // part costs more than hiding its top.
  const hidden = (box: Rect, t: Rect) => overlap(box, t) + 2 * overlap(box, bottomOf(t));
  const cost = (p: { x: number; y: number }) => {
    const box = { ...p, ...BOX };
    let c = hidden(box, first) * 10;
    for (const t of targets.slice(1)) c += hidden(box, t);
    return c;
  };
  // The first that covers nothing; else the one that covers least.
  let best = center;
  let least = Infinity;
  for (const p of candidates.filter(fits)) {
    const c = cost(p);
    if (c === 0) return p;
    if (c < least) {
      least = c;
      best = p;
    }
  }
  return best;
}

export type Side = 'top' | 'bottom' | 'left' | 'right';

/** The side of the target with the most room for the arrow (not where the box is). */
export function arrowSide(target: Rect, box?: Rect, stage: StageSize = FULL): Side {
  const room: Record<Side, number> = {
    top: target.y,
    bottom: stage.height - (target.y + target.h),
    left: target.x - RAIL_W,
    right: stage.width - (target.x + target.w),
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
