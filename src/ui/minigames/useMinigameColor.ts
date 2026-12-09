/**
 * A hiker's color this frame in a minigame (58-hikers-unlocks-and-crafters.md,
 * section 19), for their figure or sprite, their badge and row in the bottom
 * panel, and their marks in a game. One shared clock steps every moving
 * color [6] times a second, and only while something in a moving color is
 * on screen; reduced motion holds the still shade. The colors themselves are
 * `minigames/hikerColor.ts`.
 */
import { useSyncExternalStore } from 'react';
import { BALANCE } from '../../config/balance';
import { colorMoves, hikerColorAt } from '../../minigames/hikerColor';
import type { MinigameHiker } from '../../minigames/types';
import { useReducedMotion } from '../app/useReducedMotion';

type Colored = Pick<MinigameHiker, 'color' | 'colorId'>;

let frame = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

/** The keyframe clock: it runs while anyone listens. */
function subscribe(onFrame: () => void): () => void {
  listeners.add(onFrame);
  if (!timer) {
    // real time: a color's keyframes are its look, not play; Slower Minigames leaves them be.
    timer = setInterval(() => {
      frame += 1;
      for (const l of listeners) l();
    }, 1000 / BALANCE.minigames.hikerColors.keysPerSec);
  }
  return () => {
    listeners.delete(onFrame);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

const still = () => () => undefined;
const now = () => frame;
const zero = () => 0;

/** The keyframe now, ticking only when `moving`. */
function useFrame(moving: boolean): number {
  return useSyncExternalStore(moving ? subscribe : still, moving ? now : zero, zero);
}

/** The color to draw this hiker in this frame. */
export function useMinigameColor(hiker: Colored): string {
  const reduced = useReducedMotion();
  const f = useFrame(!reduced && colorMoves(hiker));
  return hikerColorAt(hiker, f, reduced);
}

/** Every hiker's color this frame, by id (a game's many marks: Berry Patch's berries). */
export function useMinigameColors(
  hikers: readonly (Colored & { id: string })[],
): Readonly<Record<string, string>> {
  const reduced = useReducedMotion();
  const f = useFrame(!reduced && hikers.some(colorMoves));
  return Object.fromEntries(hikers.map((h) => [h.id, hikerColorAt(h, f, reduced)]));
}
