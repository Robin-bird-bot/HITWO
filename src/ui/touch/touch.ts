/**
 * The trail and the menus by touch (60-phone-controls.md, sections 9–11), as
 * plain functions so they can be tested without a browser:
 * - which pointers count as a finger (in Phone mode the mouse is one);
 * - a long-press: held long enough without drifting;
 * - a drag: starts past a few pixels; a drop spot reaches a little further
 *   than it's drawn;
 * - a pinch: two fingers zoom around their middle and pan with it;
 * - the stack handle: a press on it takes the whole stack;
 * - a double tap by timing (Hiker Select), not the browser's `dblclick`.
 */
import { BALANCE } from '../../config/balance';

const T = BALANCE.phone.trail;

export interface Pt {
  x: number;
  y: number;
}

const far = (a: Pt, b: Pt) => Math.hypot(b.x - a.x, b.y - a.y);

// --- Fingers ---------------------------------------------------------------

/**
 * A finger: anything but a mouse, or any pointer in Phone mode (the mouse
 * acts as one finger there, which is how Phone mode is tried on a computer).
 */
export const isFinger = (pointerType: string, phone: boolean): boolean =>
  phone || pointerType !== 'mouse';

/** A touch: a finger on a touch screen, or any pointer in Phone mode. */
export const isTouch = (pointerType: string, phone: boolean): boolean =>
  phone || pointerType === 'touch';

// --- A long-press (section 9, rule 2) --------------------------------------

/** Still a long-press after drifting this far from where it landed? */
export const stillHolding = (from: Pt, now: Pt, slopPx: number = T.holdSlopPx): boolean =>
  far(from, now) <= slopPx;

/** Held this long without drifting: a long-press. */
export const isLongPress = (
  heldMs: number,
  driftPx: number,
  { ms = BALANCE.ui.longPressMs, slopPx = T.holdSlopPx }: { ms?: number; slopPx?: number } = {},
): boolean => heldMs >= ms && driftPx <= slopPx;

// --- Drags (section 9, rule 5) ---------------------------------------------

/** How far a press moves before it becomes a drag: [8] px in Phone mode, 6 on a computer. */
export const dragStartPx = (phone: boolean, computerPx: number): number =>
  phone ? T.dragStartPx : computerPx;

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** How far a point is from a box (0 inside it). */
export function distToBox(p: Pt, b: Box): number {
  const dx = Math.max(b.left - p.x, 0, p.x - b.right);
  const dy = Math.max(b.top - p.y, 0, p.y - b.bottom);
  return Math.hypot(dx, dy);
}

/** The point of a box nearest to `p` (`p` itself when it's inside), nudged 1 px in. */
export function nearestIn(p: Pt, b: Box): Pt {
  const x = Math.min(Math.max(p.x, b.left + 1), b.right - 1);
  const y = Math.min(Math.max(p.y, b.top + 1), b.bottom - 1);
  return { x, y };
}

/**
 * In Phone mode a drop spot reaches [12] px further than it's drawn: of the
 * spots that would take the drop, the nearest within that reach (its index),
 * or null.
 */
export function nearestDrop(
  p: Pt,
  boxes: readonly Box[],
  slopPx: number = T.dropSlopPx,
): number | null {
  let best: number | null = null;
  let bestD = Infinity;
  boxes.forEach((b, i) => {
    const d = distToBox(p, b);
    if (d <= slopPx && d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

// --- A pinch (section 10) --------------------------------------------------

export interface PinchStep {
  /** How much to zoom by. */
  factor: number;
  /** Where to zoom around: the fingers' middle before this move (screen px). */
  at: Pt;
  /** Then how far to pan: the middle's move (screen px). */
  dx: number;
  dy: number;
}

/**
 * Two fingers moved from `before` to `after`: zoom by how much further apart
 * they are, around their middle, and pan as their middle moved. Fingers
 * closer than [24] px only pan (a zoom from so close jumps).
 */
export function pinchStep(
  before: readonly [Pt, Pt],
  after: readonly [Pt, Pt],
  minPx: number = T.pinchMinPx,
): PinchStep {
  const mid = (pair: readonly [Pt, Pt]) => ({
    x: (pair[0].x + pair[1].x) / 2,
    y: (pair[0].y + pair[1].y) / 2,
  });
  const a = mid(before);
  const b = mid(after);
  const from = far(before[0], before[1]);
  const to = far(after[0], after[1]);
  const factor = from < minPx || to < minPx ? 1 : to / from;
  return { factor, at: a, dx: b.x - a.x, dy: b.y - a.y };
}

// --- The stack handle (section 11) -----------------------------------------

/**
 * Does this drag take the whole stack? On a computer, Shift held as it
 * starts (53-dec-7, section 4); in Phone mode, a press that started on the
 * stack handle. A stack of 1 is just 1.
 */
export function takesStack({
  phone,
  shift,
  onHandle,
  stack,
}: {
  phone: boolean;
  shift: boolean;
  onHandle: boolean;
  stack: number;
}): boolean {
  if (stack < 2) return false;
  return phone ? onHandle : shift;
}

/** Does a stack of this many get a handle? Phone mode only, 2 or more. */
export const hasStackHandle = (phone: boolean, stack: number): boolean => phone && stack >= 2;

// --- A double tap by timing (section 10, Hiker Select) ---------------------

export interface Tap extends Pt {
  /** When (ms). */
  t: number;
}

/**
 * A tap after `last`: a double tap if it came within [320 ms] and [30] px
 * of it. Returns whether it was, and the tap to compare the next one with
 * (none after a double tap, so a third tap starts over).
 */
export function nextTap(
  last: Tap | null,
  tap: Tap,
  G: { doubleMs: number; doublePx: number } = BALANCE.phone.gesture,
): { double: boolean; last: Tap | null } {
  const double = !!last && tap.t - last.t <= G.doubleMs && far(last, tap) <= G.doublePx;
  return double ? { double, last: null } : { double, last: tap };
}

/**
 * A list card's single tap waits this long before it lifts, so a second tap
 * can add the hiker instead: at least the double tap's time in Phone mode.
 */
export const liftWaitMs = (phone: boolean, computerMs: number): number =>
  phone ? Math.max(computerMs, BALANCE.phone.gesture.doubleMs) : computerMs;

// --- Windows (section 10) --------------------------------------------------

/** Windows don't move in Phone mode: they sit where the layout puts them. */
export const windowOffset = <O extends { x: number; y: number }>(
  phone: boolean,
  saved: O,
): O | { x: 0; y: 0 } => (phone ? { x: 0, y: 0 } : saved);
