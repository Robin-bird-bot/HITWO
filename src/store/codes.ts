/**
 * Codes, typed into Settings on the menu. A code changes the pass it's typed
 * on. Pure.
 *
 * - **DEV:** unlocks everything on the pass: every Locked hiker (WIP hikers
 *   stay WIP; they can't be played yet), every game and every tile in the
 *   Minigame Gallery, and every poster on the Art wall. Typing it again picks up anything added since.
 *
 * Codes ignore case and spaces around them.
 */
import { lockOf } from '../content/hikerLocks';
import { POSTER_KEYS } from '../content/posters';
import { ROSTER } from '../content/roster';
import { MINIGAMES_BY_CATEGORY } from '../minigames/catalog';
import { CARD_TILE_KEYS } from '../minigames/galleryTiles';
import type { TrailPass } from './passes';

/** Every code there is. */
export const CODES = ['DEV'] as const;
export type Code = (typeof CODES)[number];

/** The code this text is, or null. */
export function codeOf(text: string): Code | null {
  const t = text.trim().toUpperCase();
  return (CODES as readonly string[]).includes(t) ? (t as Code) : null;
}

const add = (have: readonly string[], more: readonly string[]): string[] => [
  ...new Set([...have, ...more]),
];

/** DEV: every Locked hiker, every Gallery game and tile, and every poster, on this pass. */
export function unlockEverything(pass: TrailPass): TrailPass {
  const hikers = ROSTER.filter((h) => lockOf(h.id, [], false) === 'locked').map((h) => h.id);
  const games = MINIGAMES_BY_CATEGORY.flatMap((c) => c.games.map((g) => g.id));
  const r = pass.record;
  return {
    ...pass,
    record: {
      ...r,
      unlocked: add(r.unlocked, hikers),
      metGames: add(r.metGames, games),
      // The tiles' keys too: versions without a poster yet (Trail Blocked!'s blocks).
      seenCards: add(r.seenCards, [...POSTER_KEYS, ...CARD_TILE_KEYS]),
    },
  };
}

/** The pass with this code used on it, or null when the text isn't a code. */
export function applyCode(pass: TrailPass, text: string): TrailPass | null {
  const code = codeOf(text);
  if (code === 'DEV') return unlockEverything(pass);
  return null;
}
