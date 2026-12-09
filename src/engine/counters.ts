/**
 * Run counters (Nov 6 update, 3c): things Wonder goals ask about that the game
 * doesn't otherwise remember.
 */
import { BALANCE } from '../config/balance';
import { scoreCrafted, scoreTry } from './score';
import type { GameState, HikerId, RunCounters } from './types';

export function freshCounters(): RunCounters {
  return {
    passed: {},
    failed: {},
    crafted: {},
    daysSinceSleep: {},
    sheltersPlaced: {},
    minigameFails: 0,
    tierVWins: 0,
  };
}

export function countChallenge(state: GameState, hikerId: HikerId, passed: boolean): void {
  const table = passed ? state.counters.passed : state.counters.failed;
  table[hikerId] = (table[hikerId] ?? 0) + 1;
  // The score's tally: this try, and the challenge as faced (43-phase-12f.md, section 11).
  scoreTry(state, passed, hikerId);
}

/** At camp: a hiker who slept starts over; one who didn't adds a night. */
export function countSleep(state: GameState): void {
  for (const h of state.hikers) {
    if (h.status === 'abandoned' || h.status === 'checkedIn') continue;
    state.counters.daysSinceSleep[h.id] = h.slept
      ? 0
      : (state.counters.daysSinceSleep[h.id] ?? 0) + 1;
  }
}

export function countShelter(state: GameState): void {
  const i = state.sectionIndex;
  state.counters.sheltersPlaced[i] = (state.counters.sheltersPlaced[i] ?? 0) + 1;
}

/** Food crafted, with its Appetite over all its bites (the debug panel's average). */
export function countFoodCrafted(state: GameState, appetite: number): void {
  const f = (state.counters.foodCrafted ??= { count: 0, appetite: 0 });
  f.count += 1;
  f.appetite += appetite;
}

/** A hiker crafted an item of this type (Multnomah Falls' goal). */
export function countCrafted(state: GameState, hikerId: HikerId, type: string): void {
  const mine = (state.counters.crafted[hikerId] ??= {});
  mine[type] = (mine[type] ?? 0) + 1;
  scoreCrafted(state, hikerId);
}

/**
 * A minigame challenge resolved (58-hikers-unlocks-and-crafters.md, section
 * 17): each hiker who failed it is a minigame failure, and a Tier V one that
 * anyone passed is a Tier V win. SKIP IT counts neither (nobody played).
 */
export function countMinigame(
  state: GameState,
  {
    tier,
    failed,
    anyPassed,
    skipped,
  }: { tier: number; failed: number; anyPassed: boolean; skipped: boolean },
): void {
  if (skipped) return;
  const c = state.counters;
  c.minigameFails = (c.minigameFails ?? 0) + failed;
  if (anyPassed && tier === BALANCE.unlocks.tierVWins.tier) c.tierVWins = (c.tierVWins ?? 0) + 1;
}
