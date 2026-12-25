/**
 * How many practices a challenge has had (94-practice-postcards-and-version.md,
 * section 2.4), kept in this browser so a reload doesn't give them back. The
 * busy marker goes when a page closes as usual (68, section 5), so the count
 * has its own key beside it, by challenge, with only the newest few kept.
 * Every storage call is wrapped: without storage it still works for as long
 * as the pop-up is up.
 */
import type { PracticeCount } from '../../minigames/practice';
import { browserStorage, type StorageLike } from '../../store/autosave';

export const PRACTICE_KEY = 'hitwo.practice';
/** One for each slot of a few passes: plenty. */
const KEPT = 12;

type Kept = [id: string, used: number, opened: number];

function readAll(storage: StorageLike | undefined): Kept[] {
  try {
    const v: unknown = JSON.parse(storage?.getItem(PRACTICE_KEY) ?? '[]');
    if (!Array.isArray(v)) return [];
    return v.filter(
      (k): k is Kept =>
        Array.isArray(k) &&
        typeof k[0] === 'string' &&
        [k[1], k[2]].every((n) => Number.isInteger(n) && n >= 0),
    );
  } catch {
    return [];
  }
}

export function readPractices(
  id: string,
  storage: StorageLike | undefined = browserStorage(),
): PracticeCount {
  const had = readAll(storage).find((k) => k[0] === id);
  return { used: had?.[1] ?? 0, opened: had?.[2] ?? 0 };
}

export function keepPractices(
  id: string,
  { used, opened }: PracticeCount,
  storage: StorageLike | undefined = browserStorage(),
): void {
  try {
    const others = readAll(storage).filter((k) => k[0] !== id);
    storage?.setItem(PRACTICE_KEY, JSON.stringify([...others, [id, used, opened]].slice(-KEPT)));
  } catch {
    // Full or private storage: the count lasts as long as the pop-up does.
  }
}
