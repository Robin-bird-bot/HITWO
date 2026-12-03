/** Test helper: an in-memory localStorage that counts writes and can refuse them. */
import type { StorageLike } from '../autosave';

export interface MemoryStorage extends StorageLike {
  data: Map<string, string>;
  writes: string[];
  /** Refuses the next write to a key starting with this (once), like a full disk. */
  refuseOnce(prefix: string): void;
}

export function memoryStorage(initial: Record<string, string> = {}): MemoryStorage {
  const data = new Map(Object.entries(initial));
  const refusals: string[] = [];
  const storage: MemoryStorage = {
    data,
    writes: [],
    refuseOnce: (prefix) => void refusals.push(prefix),
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      const at = refusals.findIndex((p) => key.startsWith(p));
      if (at >= 0) {
        refusals.splice(at, 1);
        throw new Error('QuotaExceededError');
      }
      storage.writes.push(key);
      data.set(key, value);
    },
    removeItem: (key) => void data.delete(key),
  };
  return storage;
}
