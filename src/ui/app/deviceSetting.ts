/**
 * A choice remembered on this device (localStorage, with try/catch), outside
 * any hike: the selection screen's sort, debug toggles, the sound levels.
 * Reading or writing never throws; when storage is off, the choice lasts
 * until the page reloads.
 */
import { useSyncExternalStore } from 'react';
import type { StorageLike } from '../../store/autosave';

export interface DeviceSetting<T> {
  readonly key: string;
  /** The value when nothing (or nothing it knows) is stored. */
  readonly fallback: T;
  /** The stored value, or the fallback when it's missing, unknown or unreadable. */
  read(storage: StorageLike | undefined): T;
  write(storage: StorageLike | undefined, value: T): void;
  get(): T;
  /**
   * The player's own pick: what's stored, or what was set this visit when storage is off;
   * undefined when there's none (a default that depends on something else can apply then).
   */
  stored(): T | undefined;
  set(value: T): void;
  subscribe(listener: () => void): () => void;
}

function browserStorage(): StorageLike | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** A setting stored as text: `parse` turns the stored text into a value (undefined: use the fallback). */
function storedSetting<T>(
  key: string,
  parse: (stored: string | null | undefined) => T | undefined,
  fallback: T,
): DeviceSetting<T> {
  /** The value in use, and whether it's the player's own pick rather than the fallback. */
  let value: { current: T; picked: boolean } | null = null;
  const listeners = new Set<() => void>();
  const parsed = (storage: StorageLike | undefined): T | undefined => {
    try {
      return parse(storage?.getItem(key));
    } catch {
      return undefined;
    }
  };
  const load = () => {
    const stored = parsed(browserStorage());
    return { current: stored ?? fallback, picked: stored !== undefined };
  };
  const setting: DeviceSetting<T> = {
    key,
    fallback,
    read(storage) {
      return parsed(storage) ?? fallback;
    },
    write(storage, next) {
      try {
        storage?.setItem(key, String(next));
      } catch {
        // Not remembered this time; the screen still changes.
      }
    },
    get() {
      value ??= load();
      return value.current;
    },
    stored() {
      value ??= load();
      return value.picked ? value.current : undefined;
    },
    set(next) {
      value = { current: next, picked: true };
      setting.write(browserStorage(), next);
      for (const l of listeners) l();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  return setting;
}

/** One of a few named choices. */
export function deviceSetting<T extends string>(
  key: string,
  values: readonly T[],
  fallback: T,
): DeviceSetting<T> {
  return storedSetting(key, (stored) => values.find((v) => v === stored), fallback);
}

/** Any text (the hiker select's hidden groups, stored as JSON). */
export function deviceText(key: string, fallback: string): DeviceSetting<string> {
  return storedSetting(key, (stored) => stored ?? undefined, fallback);
}

/** A number from `min` to `max` (a volume slider). Anything else stored reads as the fallback. */
export function deviceNumber(
  key: string,
  fallback: number,
  min = 0,
  max = 1,
): DeviceSetting<number> {
  return storedSetting(
    key,
    (stored) => {
      if (stored === null || stored === undefined || stored.trim() === '') return undefined;
      const n = Number(stored);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : undefined;
    },
    fallback,
  );
}

/** The setting's value, re-rendering when it changes. */
export function useDeviceSetting<T>(setting: DeviceSetting<T>): T {
  return useSyncExternalStore(setting.subscribe, setting.get, setting.get);
}

/** The player's own pick (undefined when there's none), re-rendering when it changes. */
export function useStoredSetting<T>(setting: DeviceSetting<T>): T | undefined {
  return useSyncExternalStore(setting.subscribe, setting.stored, setting.stored);
}
