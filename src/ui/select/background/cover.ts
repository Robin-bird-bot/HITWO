/**
 * The background is covered (63-phone-patch.md, section 2): while something
 * hides the swirl or the Trading Post's rays, they hold one still frame
 * instead of drawing. Every device.
 *
 * Whatever covers them takes a cover and lets it go (`coverBackground`, or
 * `useCoverBackground(on)` in a component); the backgrounds' loop reads
 * `backgroundCovered()` and hears each change. Covers count, so two at once
 * both have to go before the backgrounds run again.
 *
 * Taken today by: a pack opening in the Trading Post, Hiker Select's lifted
 * card and its Paths window, the spotlight while the window is black, and
 * Turn your phone sideways.
 */
import { useEffect } from 'react';

let covers = 0;
const listeners = new Set<() => void>();

const changed = () => {
  for (const l of [...listeners]) l();
};

/** Covers the backgrounds until the returned function is called (once; again does nothing). */
export function coverBackground(): () => void {
  covers++;
  if (covers === 1) changed();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    covers--;
    if (covers === 0) changed();
  };
}

/** Is anything covering the backgrounds? */
export const backgroundCovered = (): boolean => covers > 0;

/** Hears the backgrounds become covered or uncovered. */
export function onBackgroundCover(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Covers the backgrounds while `on`. */
export function useCoverBackground(on: boolean): void {
  useEffect(() => (on ? coverBackground() : undefined), [on]);
}
