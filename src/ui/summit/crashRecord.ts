/**
 * The last crash on the end screen (51-past-hikes-pop-up-shops-and-trail-
 * signs.md, section 1.5): the frame guard and the error boundary both save
 * the error here, and the debug panel (backtick) shows it with a copy button
 * so Wyatt can send it.
 */
import { useSyncExternalStore } from 'react';

export const LAST_CRASH_KEY = 'hike-in-the-woods/last-crash';

export interface CrashRecord {
  /** When (ISO time). */
  at: string;
  /** The frame loop (drawing) or React (rendering). */
  where: 'frame' | 'render';
  message: string;
  stack: string;
}

const listeners = new Set<() => void>();
let cached: { raw: string | null; record: CrashRecord | null } = { raw: null, record: null };

/** Saves the error as the last crash (with React's component stack, if any). Never throws. */
export function recordCrash(where: CrashRecord['where'], error: unknown, components = ''): void {
  const stack = error instanceof Error ? (error.stack ?? '') : '';
  const record: CrashRecord = {
    at: new Date().toISOString(),
    where,
    message: error instanceof Error ? error.message : String(error),
    stack: components ? `${stack}\n${components.trim()}`.trim() : stack,
  };
  try {
    console.error(`End screen crash (${where}):`, error);
    localStorage.setItem(LAST_CRASH_KEY, JSON.stringify(record));
  } catch {
    // Storage is off: the crash isn't kept.
  }
  for (const l of listeners) l();
}

/** The last crash saved, or null. */
export function readCrash(): CrashRecord | null {
  try {
    const raw = localStorage.getItem(LAST_CRASH_KEY);
    if (raw === cached.raw) return cached.record;
    const parsed = raw ? (JSON.parse(raw) as Partial<CrashRecord>) : null;
    const record =
      parsed && typeof parsed.message === 'string'
        ? {
            at: String(parsed.at ?? ''),
            where: parsed.where === 'render' ? ('render' as const) : ('frame' as const),
            message: parsed.message,
            stack: String(parsed.stack ?? ''),
          }
        : null;
    cached = { raw, record };
    return record;
  } catch {
    return null;
  }
}

export function clearCrash(): void {
  try {
    localStorage.removeItem(LAST_CRASH_KEY);
  } catch {
    // Nothing to clear.
  }
  for (const l of listeners) l();
}

/** The crash as text to paste in a message. */
export const crashText = (c: CrashRecord) =>
  `${c.at} · ${c.where}\n${c.message}\n${c.stack}`.trim();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const useLastCrash = () => useSyncExternalStore(subscribe, readCrash, () => null);
