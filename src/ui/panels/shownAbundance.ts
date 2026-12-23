/**
 * The Abundance the bar shows while it's held back (the Woods Monster's burst
 * into nature: 84-woods-monster-entrance-gift-and-song.md, section 3.3): the
 * game already has the new level, and the bar steps up to it as each hiker's
 * leaves land. Null: the bar shows the game's own.
 */
import { useSyncExternalStore } from 'react';

let held: number | null = null;
const listeners = new Set<() => void>();

export function holdAbundance(level: number | null): void {
  if (level === held) return;
  held = level;
  for (const fn of listeners) fn();
}

const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
const read = () => held;

/** What the bar shows for this level. */
export function useShownAbundance(level: number): number {
  return useSyncExternalStore(subscribe, read, read) ?? level;
}
