/**
 * The tutorial box's targets now (70-phone-hike.md, section 12), for the
 * screens under the overlay: on the hike's phone layout, a step pointing at
 * something in a closed drawer opens that drawer for the step. The overlay
 * sets them; outside the tutorial they're empty.
 */
import { useSyncExternalStore } from 'react';

const NONE: readonly string[] = [];
let current: readonly string[] = NONE;
const listeners = new Set<() => void>();

/** The overlay's targets for the box on screen (none while a minigame plays). */
export function setStepTargets(ids: readonly string[]): void {
  const next = ids.length ? ids : NONE;
  if (next.join(' ') === current.join(' ')) return;
  current = next;
  for (const l of [...listeners]) l();
}

export const stepTargets = (): readonly string[] => current;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The tutorial box's targets, re-rendering when they change. */
export function useStepTargets(): readonly string[] {
  return useSyncExternalStore(subscribe, stepTargets, stepTargets);
}
