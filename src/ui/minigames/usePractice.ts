/**
 * A challenge's practices (94-practice-postcards-and-version.md, section 2),
 * for the flow on one device and the one online: the practice that's on, how
 * many are left, and the words on the pop-up's demo. Nothing here reaches the
 * engine: a practice has no result.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  beginPractice,
  canRestart,
  closePractice,
  endPractice,
  lineUpPractice,
  openPractice,
  practiceSeed,
  practicesLeft,
  restartPractice,
  type PracticeOn,
  type PracticeState,
} from '../../minigames/practice';
import { keepPractices, readPractices } from './practiceCount';

/** How often this challenge can be practiced. */
export interface PracticeLimit {
  /** Its own id: another challenge has its own practices, and a reload is still this one. */
  id: string;
  /** Null: no limit. 0: none (Black Diamond). */
  limit: number | null;
}

export interface Practice {
  on: PracticeOn | null;
  /** This practice's layout. */
  seed: number;
  left: number | null;
  /** The level has practices at all: the demo says so. */
  has: boolean;
  canRestart: boolean;
  /** Opens one if it can, and says whether it did. */
  open(): boolean;
  lined(order: readonly string[], sitting: readonly string[]): void;
  began(): void;
  over(): void;
  again(): void;
  close(): void;
}

export function usePractice(of: PracticeLimit | undefined, runSeed: number): Practice {
  const limit = of ? of.limit : 0;
  const id = of?.id ?? '';
  const [state, setState] = useState<PracticeState>(() => ({
    ...(id ? readPractices(id) : { used: 0, opened: 0 }),
    on: null,
  }));
  const { used, opened, on } = state;
  useEffect(() => {
    if (id && opened > 0) keepPractices(id, { used, opened });
  }, [id, used, opened]);
  const does = useMemo(
    () => ({
      lined: (order: readonly string[], sitting: readonly string[]) =>
        setState((s) => lineUpPractice(s, order, sitting)),
      began: () => setState(beginPractice),
      over: () => setState(endPractice),
      again: () => setState((s) => restartPractice(s, limit)),
      close: () => setState(closePractice),
    }),
    [limit],
  );
  const left = practicesLeft(limit, state);
  return {
    ...does,
    on,
    seed: practiceSeed(runSeed, on?.n ?? 1),
    left,
    has: limit !== 0,
    canRestart: canRestart(state, limit),
    open: () => {
      if (on || left === 0) return false;
      setState((s) => openPractice(s, limit));
      return true;
    },
  };
}
