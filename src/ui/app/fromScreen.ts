/**
 * Screen to app (63-phone-patch.md, section 16). With PLAY SIDEWAYS ANYWAY
 * the whole app is drawn in a box the window's height wide and its width
 * tall, turned 90° (or −90°) and centered (`ui/device/sideways.ts`). A
 * touch's `clientX` / `clientY` and an element's `getBoundingClientRect()`
 * are still in the window's own frame, so everything that turns them into
 * stage or scene units goes through here first:
 *
 * - `fromScreen(x, y)`: a point, in the app's own frame (the box, upright);
 * - `fromScreenDelta(dx, dy)`: a movement;
 * - `fromScreenBox(rect)` / `boxOf(el)`: a box. A turned element's
 *   `getBoundingClientRect()` is the box around it on the screen; at a
 *   quarter turn that's the element turned, so this turns it back exactly.
 *
 * Not turned (a computer, a phone held sideways), each gives back what it's
 * given. `document.elementFromPoint` is the one thing that takes the
 * window's own frame: give it the raw `clientX` / `clientY`, or `toScreen`.
 */
import { useSyncExternalStore } from 'react';

/** 90: the box turned clockwise (the phone's top to the left); −90 the other way; 0 not turned. */
export type Turn = 0 | 90 | -90;

export interface ScreenTurn {
  turn: Turn;
  /** The window's size (CSS px) the box is fitted to: the box is `height` wide and `width` tall. */
  width: number;
  height: number;
}

export const NOT_TURNED: ScreenTurn = { turn: 0, width: 0, height: 0 };

export interface Point {
  x: number;
  y: number;
}

/** A box in the app's frame, with the fields a `DOMRect` has. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  x: number;
  y: number;
}

/** The parts of a `DOMRect` the turn needs. */
export interface ScreenRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

// --- The math, for any turn (tested both ways) ---------------------------
// `0 - v`, not `-v`: no −0 when v is 0.

/** A point on the window, in the app's frame under turn `t`. */
export function pointFrom(t: ScreenTurn, x: number, y: number): Point {
  if (t.turn === 90) return { x: y, y: t.width - x };
  if (t.turn === -90) return { x: t.height - y, y: x };
  return { x, y };
}

/** A point in the app's frame, back on the window under turn `t`. */
export function pointTo(t: ScreenTurn, x: number, y: number): Point {
  if (t.turn === 90) return { x: t.width - y, y: x };
  if (t.turn === -90) return { x: y, y: t.height - x };
  return { x, y };
}

/** A movement on the window, in the app's frame under turn `t`. */
export function deltaFrom(t: ScreenTurn, dx: number, dy: number): Point {
  if (t.turn === 90) return { x: dy, y: 0 - dx };
  if (t.turn === -90) return { x: 0 - dy, y: dx };
  return { x: dx, y: dy };
}

/** A box on the window, in the app's frame under turn `t`. */
export function boxFrom(t: ScreenTurn, r: ScreenRect): Box {
  if (!t.turn) {
    return {
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
      x: r.left,
      y: r.top,
    };
  }
  const a = pointFrom(t, r.left, r.top);
  const b = pointFrom(t, r.right, r.bottom);
  const left = Math.min(a.x, b.x);
  const top = Math.min(a.y, b.y);
  return {
    left,
    top,
    right: Math.max(a.x, b.x),
    bottom: Math.max(a.y, b.y),
    // A quarter turn swaps the sides.
    width: r.height,
    height: r.width,
    x: left,
    y: top,
  };
}

/** The app's window under turn `t`: the window's own size, or turned, its height wide and width tall. */
export function viewOf(
  t: ScreenTurn,
  width: number,
  height: number,
): { width: number; height: number } {
  return t.turn ? { width: t.height, height: t.width } : { width, height };
}

// --- The turn now ---------------------------------------------------------

let now: ScreenTurn = NOT_TURNED;
const listeners = new Set<() => void>();

/** The turn now (set by `ui/device/sideways.ts` as it turns the page). */
export const screenTurn = (): ScreenTurn => now;

/** The page turned (or back), or the window resized while turned. */
export function setScreenTurn(next: ScreenTurn): void {
  const same =
    next.turn === now.turn &&
    (!next.turn || (next.width === now.width && next.height === now.height));
  if (same) return;
  now = next.turn ? next : NOT_TURNED;
  for (const l of listeners) l();
}

export function subscribeScreenTurn(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The turn now, re-rendering when it changes. */
export function useScreenTurn(): ScreenTurn {
  return useSyncExternalStore(subscribeScreenTurn, screenTurn, screenTurn);
}

/** A point on the window (a touch's `clientX`, `clientY`), in the app's frame. */
export const fromScreen = (x: number, y: number): Point => pointFrom(now, x, y);

/** A movement on the window, in the app's frame. */
export const fromScreenDelta = (dx: number, dy: number): Point => deltaFrom(now, dx, dy);

/** A `getBoundingClientRect()`, in the app's frame. */
export const fromScreenBox = (r: ScreenRect): Box => boxFrom(now, r);

/** A point in the app's frame, back on the window (for `elementFromPoint`). */
export const toScreen = (x: number, y: number): Point => pointTo(now, x, y);

/** An element's box in the app's frame (null for no element). */
export function boxOf(el: Element | null | undefined): Box | null {
  return el ? fromScreenBox(el.getBoundingClientRect()) : null;
}

/** The app's window (CSS px): the window's size, or turned, its height wide and width tall. */
export function viewSize(): { width: number; height: number } {
  if (typeof window === 'undefined') return { width: 0, height: 0 };
  return viewOf(now, window.innerWidth, window.innerHeight);
}
