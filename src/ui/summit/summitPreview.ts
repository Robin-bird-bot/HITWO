/**
 * Debug only (43-phase-12f.md, section 12): the debug panel's SUMMIT SCREEN
 * and HIKE ABANDONED buttons open the end screens over the hike, with this
 * hike's tally or a sample (typical, strong, perfect, P+), so Wyatt can tune
 * the targets. Also the finished hike's record (section 11, "Kept").
 */
import { useSyncExternalStore } from 'react';
import { DEFAULT_DIFFICULTY, difficultyOf, levelNameOf } from '../../config/difficulty';
import { PHASES, type GameState, type PhaseSnap } from '../../engine';
import { freshTotals } from '../../engine/totals';
import { capsEarned, type Earned } from '../../store/goldenCaps';
import { HISTORY_KEY, type HikeRecord } from '../../store/pastHikes';
import {
  blackDiamondScore,
  trailLength,
  scoreHike,
  scoreInputs,
  scoreOptions,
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

/**
 * The prototype's sample hikes, on Medium (15 trail rows; 7 for the hike that
 * ended early), their caps and items crafted scaled to spec 55's targets
 * (section 5) so each keeps its letters.
 */
const SAMPLES: Record<Exclude<SummitSample, 'hike'> | 'failed', ScoreInputs> = {
  typical: {
    attempts: 40,
    passes: 30,
    faced: 11,
    capsGained: 18,
    crafted: 6,
    partyLevel: 7,
    days: 24,
    injuries: 5,
    abandoned: 0,
  },
  strong: {
    attempts: 48,
    passes: 41,
    faced: 14,
    capsGained: 32,
    crafted: 9,
    partyLevel: 11,
    days: 19,
    injuries: 2,
    abandoned: 0,
  },
  perfect: {
    attempts: 52,
    passes: 44,
    faced: 15,
    capsGained: 28,
    crafted: 11,
    partyLevel: 10,
    days: 17,
    injuries: 2,
    abandoned: 0,
  },
  plus: {
    attempts: 60,
    passes: 57,
    faced: 16,
    capsGained: 39,
    crafted: 11,
    partyLevel: 10,
    days: 17,
    injuries: 1,
    abandoned: 0,
  },
  failed: {
    attempts: 20,
    passes: 16,
    faced: 6,
    capsGained: 11,
    crafted: 3,
    partyLevel: 4,
    days: 9,
    injuries: 4,
    abandoned: 2,
  },
};

/** The samples' trail rows: a summit's, and how far the one that ended early got. */
const SAMPLE_ROWS = { summit: 15, ended: 7 } as const;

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
    const card = scoreHike(
      scoreInputs(state),
      scoreOptions(state, trailRowsOf(state, !p.abandoned), !p.abandoned),
    );
    return { card, day: state.day };
  }
  const t = p.abandoned ? { ...SAMPLES[p.sample], ...pickFailed(p.sample) } : SAMPLES[p.sample];
  const card = scoreHike(t, {
    trailRows: p.abandoned ? SAMPLE_ROWS.ended : SAMPLE_ROWS.summit,
    challengeShare,
    partySize: 4,
    reachedSummit: !p.abandoned,
  });
  return { card, day: t.days };
}

/**
 * What the preview's hike would pay its pass (55-medium-fixes-caps-and-the-
 * shop.md, section 9.2), so the caps strip can be seen. A sample that ended
 * early got as far as its rows (7 of 15); Black Diamond as far as the hike.
 */
export function previewEarned(state: GameState, p: SummitPreview): Earned {
  const { card } = previewCard(state, p);
  const of = trailLength(state);
  // Black Diamond pays by the rows its board shows: the hike's own.
  const climbed =
    state.difficulty === 'blackDiamond' || (p.abandoned && p.sample === 'hike')
      ? blackDiamondScore(state).climbed
      : !p.abandoned
        ? of
        : Math.round((of * SAMPLE_ROWS.ended) / SAMPLE_ROWS.summit);
  return capsEarned({
    level: state.difficulty ?? DEFAULT_DIFFICULTY,
    length: state.length,
    summit: !p.abandoned,
    grade: card.overall,
    climbed,
    of,
    newBest: state.difficulty === 'blackDiamond',
  });
}

/**
 * The preview's hike graph (54-difficulty-storm-and-food.md, section 9): this
 * hike's history when it has one, else made-up sample data over this party,
 * so How the Hike Went can be seen without playing a whole hike.
 */
export function previewHistory(state: GameState, p: SummitPreview): PhaseSnap[] {
  if (p.sample === 'hike' && state.history?.length) return state.history;
  const { day } = previewCard(state, p);
  return sampleHistory(
    state.hikers.map((h) => h.id),
    Math.max(1, day),
    p.abandoned,
  );
}

/** Sample notes for the preview (debug only): one of these now and then. */
const SAMPLE_NOTES = [
  'Scavenged Wood ×2 and Stone.',
  'Passed Bobcat Attack (Tier II): +3 caps.',
  'Failed River Flood: −2 Energy, 1 injury.',
  'Crafted Trail Mix (Quality 3).',
  'Ate Jerky.',
  'Moved to a new tile.',
];

/**
 * Debug only: a made-up hike's history, the same every time for the same
 * party and length. Three biomes, a hiker who leaves the hike early on a
 * hike that ended early, and a few notes.
 */
export function sampleHistory(
  ids: readonly string[],
  days: number,
  abandoned: boolean,
): PhaseSnap[] {
  let seed = 7;
  const next = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const walk = (v: number, lo: number, hi: number, step = 1) => {
    const r = next();
    return Math.max(lo, Math.min(hi, v + (r < 0.35 ? -step : r > 0.7 ? step : 0)));
  };
  // The results table's totals (55, section 7.3), on their own roll so the walk above stays put.
  let seed2 = 11;
  const roll = () => {
    seed2 = (seed2 * 9301 + 49297) % 233280;
    return seed2 / 233280;
  };
  const rows = days * 3 - (abandoned ? 1 : 0);
  const leaver = abandoned ? ids.at(-1) : undefined;
  const leaveAt = Math.floor(rows * 0.6);
  const now = Object.fromEntries(
    ids.map((id) => [
      id,
      { energy: 8, appetite: 7, morale: 6, injuries: 0, resources: 3, passed: 0, crafted: 0 },
    ]),
  );
  const totals = Object.fromEntries(ids.map((id) => [id, freshTotals()]));
  let caps = 0;
  const out: PhaseSnap[] = [];
  for (let i = 0; i < rows; i++) {
    caps = Math.max(0, caps + (next() < 0.3 ? 2 : next() < 0.15 ? -1 : 0));
    const hikers: PhaseSnap['hikers'] = {};
    for (const id of ids) {
      if (id === leaver && i > leaveAt) continue;
      const h = now[id]!;
      const before = { ...h };
      h.energy = walk(h.energy, 1, 10, 2);
      h.appetite = walk(h.appetite, 1, 10);
      h.morale = walk(h.morale, 0, 10);
      h.resources = walk(h.resources, 0, 10);
      if (next() < 0.06) h.injuries = Math.min(2, h.injuries + 1);
      if (next() < 0.25) h.passed += 1;
      if (next() < 0.15) h.crafted += 1;
      const notes = next() < 0.5 ? [SAMPLE_NOTES[Math.floor(next() * SAMPLE_NOTES.length)]!] : [];
      const left = id === leaver && i === leaveAt;
      const t = totals[id]!;
      const night = i % 3 === 2;
      if (!night) {
        if (roll() < 0.5) t.tiles += 1;
        if (roll() < 0.4) {
          t.scavenges += 1;
          t.resources += 1 + Math.floor(roll() * 3);
        }
        if (roll() < 0.2) t.caps += 1 + Math.floor(roll() * 4);
        t.energy += Math.max(0, before.energy - h.energy);
      } else if (roll() < 0.2) t.watches += 1;
      if (roll() < 0.25) t.food += 1;
      t.injuries += Math.max(0, h.injuries - before.injuries);
      if (abandoned && i > rows * 0.8 && roll() < 0.4) t.lost += 1;
      hikers[id] = {
        ...h,
        totals: { ...t },
        status: left ? 'abandoned' : abandoned && i === rows - 1 ? 'passedOut' : 'active',
        notes: left ? [...notes, 'Left the hike.'] : notes,
      };
    }
    out.push({
      day: Math.floor(i / 3) + 1,
      phase: PHASES[i % 3]!,
      section: Math.min(2, Math.floor((i / Math.max(1, rows)) * 3)),
      caps,
      hikers,
    });
  }
  return out;
}

/** A sample hike that ended early: the typical one is the prototype's failed hike. */
function pickFailed(sample: Exclude<SummitSample, 'hike'>): Partial<ScoreInputs> {
  return sample === 'typical' ? SAMPLES.failed : { days: 9 };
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
      difficulty: levelNameOf(state),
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
