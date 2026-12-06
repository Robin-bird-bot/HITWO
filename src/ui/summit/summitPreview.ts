/**
 * Debug only (43-phase-12f.md, section 12): the debug panel's SUMMIT SCREEN
 * and HIKE ABANDONED buttons open the end screens over the hike, with this
 * hike's tally or a sample (typical, strong, perfect, P+), so Wyatt can tune
 * the targets. Also the finished hike's record (section 11, "Kept").
 */
import { useSyncExternalStore } from 'react';
import { difficultyOf } from '../../config/difficulty';
import type { GameState } from '../../engine';
import {
  scoreHike,
  scoreInputs,
  trailRowsOf,
  type ScoreCard,
  type ScoreInputs,
} from '../../engine/score';

export type SummitSample = 'hike' | 'typical' | 'strong' | 'perfect' | 'plus';
export const SUMMIT_SAMPLES: readonly SummitSample[] = [
  'hike',
  'typical',
  'strong',
  'perfect',
  'plus',
];

export interface SummitPreview {
  abandoned: boolean;
  sample: SummitSample;
}

/** The prototype's sample hikes, on Medium (15 trail rows; 7 for the hike that ended early). */
const SAMPLES: Record<Exclude<SummitSample, 'hike'> | 'failed', ScoreInputs> = {
  typical: {
    attempts: 40,
    passes: 30,
    faced: 11,
    capsGained: 52,
    crafted: 9,
    partyLevel: 7,
    days: 24,
    injuries: 5,
    abandoned: 0,
  },
  strong: {
    attempts: 48,
    passes: 41,
    faced: 14,
    capsGained: 96,
    crafted: 14,
    partyLevel: 11,
    days: 19,
    injuries: 2,
    abandoned: 0,
  },
  perfect: {
    attempts: 52,
    passes: 44,
    faced: 15,
    capsGained: 80,
    crafted: 16,
    partyLevel: 10,
    days: 17,
    injuries: 2,
    abandoned: 0,
  },
  plus: {
    attempts: 60,
    passes: 57,
    faced: 16,
    capsGained: 110,
    crafted: 16,
    partyLevel: 10,
    days: 17,
    injuries: 1,
    abandoned: 0,
  },
  failed: {
    attempts: 20,
    passes: 16,
    faced: 6,
    capsGained: 31,
    crafted: 5,
    partyLevel: 4,
    days: 9,
    injuries: 4,
    abandoned: 2,
  },
};

let current: SummitPreview | null = null;
const listeners = new Set<() => void>();

export const summitPreview = {
  get: () => current,
  set(next: SummitPreview | null) {
    current = next;
    for (const l of listeners) l();
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export const useSummitPreview = () =>
  useSyncExternalStore(summitPreview.subscribe, summitPreview.get, () => null);

/**
 * Debug only (51-past-hikes-pop-up-shops-and-trail-signs.md, section 1.5):
 * FORCE SAFE BOARD makes the summit screen throw while rendering, so the
 * safe board shows in its place.
 */
let forced = false;
const forcedListeners = new Set<() => void>();

export const forceSafeBoard = {
  get: () => forced,
  set(on: boolean) {
    forced = on;
    for (const l of forcedListeners) l();
  },
  subscribe(listener: () => void) {
    forcedListeners.add(listener);
    return () => forcedListeners.delete(listener);
  },
};

export const useForceSafeBoard = () =>
  useSyncExternalStore(forceSafeBoard.subscribe, forceSafeBoard.get, forceSafeBoard.get);

/** The preview's card and the day it shows. */
export function previewCard(state: GameState, p: SummitPreview): { card: ScoreCard; day: number } {
  const challengeShare = difficultyOf(state).challengeShare;
  if (p.sample === 'hike') {
    const card = scoreHike(scoreInputs(state), {
      trailRows: trailRowsOf(state, !p.abandoned),
      challengeShare,
      partySize: state.hikers.length,
      reachedSummit: !p.abandoned,
    });
    return { card, day: state.day };
  }
  const t = p.abandoned ? { ...SAMPLES[p.sample], ...pickFailed(p.sample) } : SAMPLES[p.sample];
  const card = scoreHike(t, {
    trailRows: p.abandoned ? 7 : 15,
    challengeShare,
    partySize: 4,
    reachedSummit: !p.abandoned,
  });
  return { card, day: t.days };
}

/** A sample hike that ended early: the typical one is the prototype's failed hike. */
function pickFailed(sample: Exclude<SummitSample, 'hike'>): Partial<ScoreInputs> {
  return sample === 'typical' ? SAMPLES.failed : { days: 9 };
}

const HISTORY_KEY = 'hike-in-the-woods/hike-history';

export interface HikeRecord {
  seed: number;
  date: string;
  difficulty: string;
  biomes: string[];
  rows: { id: string; shown: string; letter: string | null }[];
  overall: string;
  summit: boolean;
}

/**
 * A finished hike's tally and grade, kept on the device (section 11, "Kept":
 * nothing shows it yet). Once per hike; at most the last 50.
 */
export function recordHike(state: GameState, card: ScoreCard): void {
  try {
    const list = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as HikeRecord[];
    if (list.some((h) => h.seed === state.seed)) return;
    list.push({
      seed: state.seed,
      date: new Date().toISOString().slice(0, 10),
      difficulty: difficultyOf(state).name,
      biomes: [...(state.runBiomes ?? [])],
      rows: card.rows.map((r) => ({ id: r.id, shown: r.shown, letter: r.letter })),
      overall: card.overall,
      summit: !!state.summit,
    });
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(-50)));
  } catch {
    // Storage is off: nothing is kept this time.
  }
}
