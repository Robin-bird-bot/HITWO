/**
 * The stamps' counts during a hike (74-stamps-daily-and-pass-and-play.md,
 * section 3.4): what the pass needs at the hike's end that the game doesn't
 * otherwise remember. Everything counts on every hike; the pass leaves out
 * Custom hikes and the like when it reads them (`src/store/stamps.ts`).
 *
 * Pass and play (section 3.3): a count also goes to each player whose hiker
 * did it, once a player however many of their hikers did it.
 */
import type { GameState, Hiker, HikerId, StampCounts, StampShare } from './types';

export const freshStampShare = (): StampShare => ({
  beatenByTier: [0, 0, 0, 0, 0],
  gamesBeaten: [],
  opportunities: 0,
  dodgeClean: 0,
  craftedByType: {},
  craftedByTier: [0, 0, 0, 0, 0],
  craftedIds: [],
});

/** The lowest Morale among the hikers still on the hike (10 with none). */
function partyLowMorale(state: GameState): number {
  const here = state.hikers.filter((h) => h.status !== 'abandoned');
  return here.length ? Math.min(...here.map((h) => h.stats.morale)) : 10;
}

/** The hike's stamp counts, started the first time anything counts (an older save: from when it loaded). */
export function stampCounts(state: GameState): StampCounts {
  const c = (state.counters.stamps ??= { ...freshStampShare(), lowMorale: partyLowMorale(state) });
  if (state.coop) c.byPlayer ??= [freshStampShare(), freshStampShare()];
  return c;
}

/** The shares a count goes to: the hike's, then each player whose hiker did it (pass and play). */
function sharesFor(state: GameState, hikerIds: readonly HikerId[]): StampShare[] {
  const c = stampCounts(state);
  if (!state.coop || !c.byPlayer) return [c];
  const players = new Set(hikerIds.map((id) => state.coop?.owner[id] ?? 0));
  return [c, ...[...players].map((p) => c.byPlayer![p])];
}

const tierIndex = (tier: number): number => Math.max(0, Math.min(4, Math.round(tier) - 1));
const addOnce = (list: string[], id: string) => {
  if (!list.includes(id)) list.push(id);
};

/** A challenge beaten for the first time, at the tier it showed, by these hikers. */
export function countBeaten(state: GameState, tier: number, hikerIds: readonly HikerId[]): void {
  if (!hikerIds.length) return;
  const i = tierIndex(tier);
  for (const s of sharesFor(state, hikerIds)) s.beatenByTier[i] = (s.beatenByTier[i] ?? 0) + 1;
}

/** A minigame beaten (or an opportunity's game played) by these hikers. */
export function countGameBeaten(
  state: GameState,
  game: string,
  hikerIds: readonly HikerId[],
): void {
  if (!hikerIds.length) return;
  for (const s of sharesFor(state, hikerIds)) addOnce(s.gamesBeaten, game);
}

/** A hiker played an opportunity. */
export function countOpportunity(state: GameState, hikerId: HikerId): void {
  for (const s of sharesFor(state, [hikerId])) s.opportunities += 1;
}

/** A Dodge challenge won with no life lost, by these hikers. */
export function countDodgeClean(state: GameState, hikerIds: readonly HikerId[]): void {
  if (!hikerIds.length) return;
  for (const s of sharesFor(state, hikerIds)) s.dodgeClean += 1;
}

/** An item crafted: its type, its tier (none for a Present) and its id. */
export function countStampCraft(
  state: GameState,
  hikerId: HikerId,
  { type, tier, itemId }: { type: string; tier?: number; itemId?: string },
): void {
  for (const s of sharesFor(state, [hikerId])) {
    s.craftedByType[type] = (s.craftedByType[type] ?? 0) + 1;
    if (tier !== undefined) {
      const i = tierIndex(tier);
      s.craftedByTier[i] = (s.craftedByTier[i] ?? 0) + 1;
    }
    if (itemId) addOnce(s.craftedIds, itemId);
  }
}

/** A hiker's Morale changed: the hike's lowest follows it down. */
export function noteMorale(state: GameState, hiker: Hiker): void {
  if (hiker.status === 'abandoned') return;
  const c = stampCounts(state);
  if (hiker.stats.morale < c.lowMorale) c.lowMorale = hiker.stats.morale;
}
