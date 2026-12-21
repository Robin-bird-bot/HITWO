/**
 * A hiker's color this step in a minigame (58-hikers-unlocks-and-crafters.md,
 * section 19; calmer in 76-daily-paths-geocache-and-gallery.md, section 4),
 * for their figure or sprite, their badge and row in the bottom panel, and
 * their marks in a game. One shared clock steps every moving color [24] times
 * per [8] s cycle, and only while something in a moving color is on screen.
 * Reduced motion and a game's still frame (`StillColors`) hold the still
 * shade; Lighter holds each key. The colors themselves are
 * `minigames/hikerColor.ts`.
 */
import { createContext, useContext, useSyncExternalStore } from 'react';
import { colorMoves, hikerColorAt, STEP_SEC } from '../../minigames/hikerColor';
import type { MinigameHiker } from '../../minigames/types';
import { useLighter } from '../app/device';
import { useReducedMotion } from '../app/useReducedMotion';

type Colored = Pick<MinigameHiker, 'color' | 'colorId'>;

/** Inside a game's still frame (the Gallery's tiles and pages): colors hold their shade. */
export const StillColors = createContext(false);

let frame = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

/** The step clock: it runs while anyone listens. */
function subscribe(onFrame: () => void): () => void {
  listeners.add(onFrame);
  if (!timer) {
    // real time: a color's steps are its look, not play; Slower Minigames leaves them be.
    timer = setInterval(() => {
      frame += 1;
      for (const l of listeners) l();
    }, STEP_SEC * 1000);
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

/** The step now, ticking only when `moving`. */
function useFrame(moving: boolean): number {
  return useSyncExternalStore(moving ? subscribe : still, moving ? now : zero, zero);
}

/** Should colors hold their shade here (reduced motion, or a still frame)? */
function useHeld(): boolean {
  const reduced = useReducedMotion();
  return useContext(StillColors) || reduced;
}

/** The color to draw this hiker in this step. */
export function useMinigameColor(hiker: Colored): string {
  const held = useHeld();
  const light = useLighter();
  const f = useFrame(!held && colorMoves(hiker));
  return hikerColorAt(hiker, f, held, light);
}

/** Every hiker's color this step, by id (a game's many marks: Berry Patch's berries). */
export function useMinigameColors(
  hikers: readonly (Colored & { id: string })[],
): Readonly<Record<string, string>> {
  const held = useHeld();
  const light = useLighter();
  const f = useFrame(!held && hikers.some(colorMoves));
  return Object.fromEntries(hikers.map((h) => [h.id, hikerColorAt(h, f, held, light)]));
}
