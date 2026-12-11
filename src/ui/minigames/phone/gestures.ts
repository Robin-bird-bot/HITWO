/**
 * What a finger on the game did (60-phone-controls.md, section 6), as plain
 * functions of its samples: a tap, a swipe (the nearest of four ways, or of
 * eight), a hold, or a drag; two taps make a double tap. And which finger
 * holds which control, so two thumbs work at once.
 */
import { BALANCE } from '../../../config/balance';

/** Where a finger was, and when (screen px, ms). */
export interface Sample {
  x: number;
  y: number;
  t: number;
}

export type Way4 = 'up' | 'down' | 'left' | 'right';
export type Way = Way4 | 'up-left' | 'up-right' | 'down-left' | 'down-right';

export type Gesture =
  { kind: 'tap' } | { kind: 'swipe'; way: Way } | { kind: 'hold' } | { kind: 'drag' };

type GestureNumbers = typeof BALANCE.phone.gesture;

const far = (a: Sample, b: Sample) => Math.hypot(b.x - a.x, b.y - a.y);

/** The nearest of four ways (or eight) to a movement on the screen (y grows down). */
export function wayOf(dx: number, dy: number, ways: 4 | 8 = 4): Way {
  if (ways === 4) {
    if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'up' : 'down';
  }
  const eighth = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  const ring: readonly Way[] = [
    'right',
    'down-right',
    'down',
    'down-left',
    'left',
    'up-left',
    'up',
    'up-right',
  ];
  return ring[(eighth + 8) % 8]!;
}

/**
 * A swipe as soon as it is one: [24] px from where the finger landed within
 * [300 ms]. Its way is from the landing to the latest sample. Null while it
 * isn't (yet).
 */
export function swipeNow(
  samples: readonly Sample[],
  ways: 4 | 8 = 4,
  G: GestureNumbers = BALANCE.phone.gesture,
): Way | null {
  const a = samples[0];
  if (!a) return null;
  const first = samples.find((s) => far(a, s) >= G.swipePx);
  if (!first || first.t - a.t > G.swipeMs) return null;
  const z = samples[samples.length - 1]!;
  return wayOf(z.x - a.x, z.y - a.y, ways);
}

/** Still pressed at `now`: is it a hold yet (past [150 ms], hardly moved)? */
export function holdNow(
  samples: readonly Sample[],
  now: number,
  G: GestureNumbers = BALANCE.phone.gesture,
): boolean {
  const a = samples[0];
  if (!a) return false;
  return now - a.t > G.holdMs && samples.every((s) => far(a, s) < G.tapPx);
}

/**
 * What a finger did, from landing to lifting: a tap (under [10] px and
 * [250 ms]), a swipe, a hold (pressed past [150 ms] without moving), or
 * else a drag.
 */
export function classifyGesture(
  samples: readonly Sample[],
  ways: 4 | 8 = 4,
  G: GestureNumbers = BALANCE.phone.gesture,
): Gesture | null {
  const a = samples[0];
  if (!a) return null;
  const z = samples[samples.length - 1]!;
  const moved = Math.max(...samples.map((s) => far(a, s)));
  const took = z.t - a.t;
  if (moved < G.tapPx && took < G.tapMs) return { kind: 'tap' };
  const way = swipeNow(samples, ways, G);
  if (way) return { kind: 'swipe', way };
  if (moved < G.tapPx && took > G.holdMs) return { kind: 'hold' };
  return { kind: 'drag' };
}

/** Two taps make a double tap: within [320 ms] and [30] px of each other. */
export function isDoubleTap(
  first: Sample,
  second: Sample,
  G: GestureNumbers = BALANCE.phone.gesture,
): boolean {
  return second.t - first.t <= G.doubleMs && far(first, second) <= G.doublePx;
}

// --- Fingers -------------------------------------------------------------

/**
 * Which finger holds which control (pointer id → control id). Each control
 * takes one finger; a finger on a control never reaches the game; a finger
 * that leaves the screen lets go of what it held.
 */
export type Fingers = ReadonlyMap<number, string>;

export const NO_FINGERS: Fingers = new Map();

/** A finger lands on a control: it takes it, unless another finger already has it. */
export function grab(fingers: Fingers, pointerId: number, control: string): Fingers {
  if (fingers.has(pointerId) || holding(fingers, control)) return fingers;
  return new Map(fingers).set(pointerId, control);
}

/** A finger lifts (or is cancelled): the control it held, if any, is let go. */
export function letGo(
  fingers: Fingers,
  pointerId: number,
): { fingers: Fingers; control: string | null } {
  const control = fingers.get(pointerId) ?? null;
  if (control === null) return { fingers, control };
  const next = new Map(fingers);
  next.delete(pointerId);
  return { fingers: next, control };
}

/** Is a finger on this control? */
export function holding(fingers: Fingers, control: string): boolean {
  for (const c of fingers.values()) if (c === control) return true;
  return false;
}
