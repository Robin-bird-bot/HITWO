/**
 * The stage on screen now (70-phone-hike.md, sections 2 and 12): each
 * `Stage` publishes its fit and layout here while it's mounted, and the last
 * one mounted is the live one. For what sits outside every Stage (the
 * tutorial's overlay) or above it (the game screen, which lays out the
 * camera for the phone stage it renders).
 */
import { useSyncExternalStore } from 'react';
import type { StageFit } from './fitStage';
import type { StageLayout } from './StageContext';

export interface LiveStage {
  fit: StageFit;
  layout: StageLayout;
}

const stages = new Map<symbol, LiveStage>();
const listeners = new Set<() => void>();
let live: LiveStage | null = null;

function changed(): void {
  const all = [...stages.values()];
  const next = all[all.length - 1] ?? null;
  if (next === live) return;
  live = next;
  for (const l of [...listeners]) l();
}

/** A Stage's fit and layout, now (`id`: the Stage's own token). It keeps its place in the order. */
export function publishStage(id: symbol, stage: LiveStage): void {
  stages.set(id, stage);
  changed();
}

/** The Stage went away. */
export function unpublishStage(id: symbol): void {
  if (stages.delete(id)) changed();
}

/** The live stage, or null with no Stage mounted. */
export const liveStage = (): LiveStage | null => live;

export function subscribeLiveStage(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The live stage, re-rendering when it changes. */
export function useLiveStage(): LiveStage | null {
  return useSyncExternalStore(subscribeLiveStage, liveStage, liveStage);
}

const phoneFit = (): StageFit | null => (live?.layout === 'phone' ? live.fit : null);
const phoneWidth = (): number => phoneFit()?.width ?? 0;

/**
 * The live phone stage's fit, or null when the live stage isn't one (a
 * computer never re-renders for it).
 */
export function useLivePhoneFit(): StageFit | null {
  return useSyncExternalStore(subscribeLiveStage, phoneFit, phoneFit);
}

/** The live phone stage's width, or null when the live stage isn't one. */
export function useLivePhoneWidth(): number | null {
  const width = useSyncExternalStore(subscribeLiveStage, phoneWidth, phoneWidth);
  return width || null;
}
