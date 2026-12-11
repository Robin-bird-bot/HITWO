/**
 * Is a loading screen up? The tutorial's layer waits behind it, as Ranger
 * Finn has nothing to point at until the trail is there (63-phone-patch.md,
 * section 8). `LoadingScreen` says so while it's mounted.
 */
import { useSyncExternalStore } from 'react';

let shown = 0;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());

export const loadingShown = {
  get: (): boolean => shown > 0,
  subscribe(l: () => void): () => void {
    listeners.add(l);
    return () => listeners.delete(l);
  },
  /** A loading screen is up; the returned function takes it down. */
  enter(): () => void {
    shown += 1;
    tell();
    let left = false;
    return () => {
      if (left) return;
      left = true;
      shown -= 1;
      tell();
    };
  },
};

export function useLoadingShown(): boolean {
  return useSyncExternalStore(loadingShown.subscribe, loadingShown.get, () => false);
}
