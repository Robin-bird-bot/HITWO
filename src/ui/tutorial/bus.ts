/**
 * Things done on a screen that the tutorial can wait for but the engine never
 * sees (49-tutorial-gallery-and-rewards.md, section 9.4): flipping a card,
 * placing a hiker, picking a team, unlocking, packing… The screens call
 * `emitTut`; outside the tutorial nobody listens.
 */
import type { TutEvent } from '../../content/tutorial/types';

export interface TutHeard {
  event: TutEvent;
  hiker?: string;
}

type Listener = (heard: TutHeard) => void;

const listeners = new Set<Listener>();

export function emitTut(event: TutEvent, hiker?: string): void {
  for (const l of listeners) l(hiker ? { event, hiker } : { event });
}

export function onTut(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
