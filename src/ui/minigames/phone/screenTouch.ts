/**
 * Touches beyond the game (64-touch-reworks.md, section 4): with `screen`, a
 * finger landing on a strip, anywhere but on one of its controls, counts as
 * on the game. The strip passes it on to the game's own gestures (what
 * `useGameGestures` handed the layer's store), which place it on the scene
 * as they place any finger (`toScene`): on the left strip x is below 0, on
 * the right one above 320. A tap that picks a spot ignores those points
 * (`inScene`); swipes, holds and second fingers use them.
 */
import type { PointerEvent } from 'react';
import { SCENE } from '../../../minigames/screen';
import type { ScreenTouch } from './store';

/** A strip's controls: its sticks (and Float's area), its buttons and toggles, the Gallery's STOP. */
export const STRIP_CONTROLS = 'button, [data-stick], [data-float-area]';

/** Did a finger land on one of the strip's controls (not its empty part)? */
export function onControl(target: unknown): boolean {
  const el = target as { closest?(selector: string): unknown } | null;
  return !!el?.closest?.(STRIP_CONTROLS);
}

/**
 * A strip's handlers with `screen`: a finger on its empty part goes to the
 * game's gestures (`touch()`, the store's), one on a control doesn't. The
 * gestures track each finger by its id, so moves and lifts of a finger that
 * landed on a control (or on the game) are theirs to ignore.
 */
export function stripTouch(touch: () => ScreenTouch | null): Required<ScreenTouch> {
  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (!onControl(e.target)) touch()?.onPointerDown?.(e);
    },
    onPointerMove: (e) => touch()?.onPointerMove?.(e),
    onPointerUp: (e) => touch()?.onPointerUp?.(e),
    onPointerCancel: (e) => touch()?.onPointerCancel?.(e),
  };
}

/** A point on the scene, not on a strip: where a tap can pick a spot. */
export const inScene = (p: { x: number; y: number }): boolean =>
  p.x >= 0 && p.x <= SCENE.width && p.y >= 0 && p.y <= SCENE.height;
