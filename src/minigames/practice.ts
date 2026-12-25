/**
 * Practice before a minigame (94-practice-postcards-and-version.md, section
 * 2): the same game with what's in Prepare right now, as often as the hike's
 * level allows, and nothing about it counts. This is its rules, with no
 * screen: a practice's layout, how many are left, and what uses one up.
 *
 * - **One is used** as its game starts, after Line up and the count-in: a
 *   RESTART or EXIT before that gives it back.
 * - **RESTART and PRACTICE AGAIN** keep the Line up and deal a new layout.
 */

/** What this browser keeps for a challenge: practices used, and how many have been opened. */
export interface PracticeCount {
  used: number;
  /** Every one opened, used or not: each has its own layout. */
  opened: number;
}

/** The practice that's on. */
export interface PracticeOn {
  /** Which one: 1 and up. */
  n: number;
  /** Line up's order, once it's been set; kept by RESTART and PRACTICE AGAIN. */
  order: readonly string[] | null;
  /** Who sits out (Hiker Dice). */
  sitting: readonly string[];
  /** Its game has started, so it's used. */
  began: boolean;
  /** Its end screen is up. */
  over: boolean;
}

export interface PracticeState extends PracticeCount {
  on: PracticeOn | null;
}

export const NO_PRACTICE: PracticeState = { used: 0, opened: 0, on: null };

/** How many are left; null is no limit (Easy). */
export const practicesLeft = (limit: number | null, s: PracticeCount): number | null =>
  limit === null ? null : Math.max(0, limit - s.used);

const canOpen = (limit: number | null, s: PracticeCount) => practicesLeft(limit, s) !== 0;

const fresh = (n: number, from: PracticeOn | null): PracticeOn => ({
  n,
  order: from?.order ?? null,
  sitting: from?.sitting ?? [],
  began: false,
  over: false,
});

/** The demo's click: a practice opens, unless one is on or none are left. */
export function openPractice(s: PracticeState, limit: number | null): PracticeState {
  if (s.on || !canOpen(limit, s)) return s;
  return { ...s, opened: s.opened + 1, on: fresh(s.opened + 1, null) };
}

/** Line up's Go. */
export const lineUpPractice = (
  s: PracticeState,
  order: readonly string[],
  sitting: readonly string[],
): PracticeState => (s.on ? { ...s, on: { ...s.on, order, sitting } } : s);

/** Its game starts: that uses it. */
export const beginPractice = (s: PracticeState): PracticeState =>
  s.on && !s.on.began ? { ...s, used: s.used + 1, on: { ...s.on, began: true } } : s;

/** Its end screen comes up. */
export const endPractice = (s: PracticeState): PracticeState =>
  s.on && !s.on.over ? { ...s, on: { ...s.on, over: true } } : s;

/** Whether RESTART (or PRACTICE AGAIN) can start another: one that hasn't started yet is still this one. */
export const canRestart = (s: PracticeState, limit: number | null): boolean =>
  !!s.on && (!s.on.began || canOpen(limit, s));

/** RESTART, or PRACTICE AGAIN: a new layout, the same Line up. */
export const restartPractice = (s: PracticeState, limit: number | null): PracticeState =>
  canRestart(s, limit) ? { ...s, opened: s.opened + 1, on: fresh(s.opened + 1, s.on) } : s;

/** EXIT, or BACK TO PREPARE. */
export const closePractice = (s: PracticeState): PracticeState => (s.on ? { ...s, on: null } : s);

/** Every 32-bit number to another, one to one. */
function mix(x: number): number {
  let v = x >>> 0;
  v = Math.imul(v ^ (v >>> 16), 0x85ebca6b) >>> 0;
  v = Math.imul(v ^ (v >>> 13), 0xc2b2ae35) >>> 0;
  return (v ^ (v >>> 16)) >>> 0;
}

/**
 * The nth practice's seed (n from 1): never the real game's, and another for
 * every n, so practicing doesn't show what the real game will deal.
 */
export function practiceSeed(runSeed: number, n: number): number {
  const run = runSeed >>> 0;
  const at = (k: number) => mix((run + Math.imul(k, 0x9e3779b9)) >>> 0);
  const seed = at(n);
  // One to one, so the spare (k = 0) is no other practice's either.
  return seed === run ? at(0) : seed;
}
