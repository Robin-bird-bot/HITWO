/**
 * Codes, typed into Settings on the menu. A code changes the pass it's typed
 * on. Pure.
 *
 * - **DEV:** unlocks everything on the pass: every Locked hiker (WIP hikers
 *   stay WIP; they can't be played yet), every game and every tile in the
 *   Minigame Gallery, every poster on the Art wall, and every item and
 *   ranger in the Art gallery (76, section 5.6). Typing it again picks up
 *   anything added since.
 * - **SYLLABUS** (76-daily-paths-geocache-and-gallery.md, section 10; for the
 *   tutorial booklet): golden caps, once a pass (`codesUsed`).
 *
 * Codes ignore case and spaces around them.
 */
import { ART_ITEMS, ART_RANGER_IDS } from '../content/artGallery';
import { lockOf } from '../content/hikerLocks';
import { POSTER_KEYS } from '../content/posters';
import { ROSTER } from '../content/roster';
import { BALANCE } from '../config/balance';
import { MINIGAMES_BY_CATEGORY } from '../minigames/catalog';
import { CARD_TILE_KEYS } from '../minigames/galleryTiles';
import { earnCaps } from './goldenCaps';
import type { TrailPass } from './passes';

/** Every code there is. */
export const CODES = ['DEV', 'SYLLABUS'] as const;
export type Code = (typeof CODES)[number];

/** The code this text is, or null. */
export function codeOf(text: string): Code | null {
  const t = text.trim().toUpperCase();
  return (CODES as readonly string[]).includes(t) ? (t as Code) : null;
}

const add = (have: readonly string[], more: readonly string[]): string[] => [
  ...new Set([...have, ...more]),
];

/** DEV: every Locked hiker, every Gallery game and tile, every poster, item and ranger, on this pass. */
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
      seenItems: add(
        r.seenItems,
        ART_ITEMS.map((d) => d.id),
      ),
      metRangers: add(r.metRangers, ART_RANGER_IDS),
    },
  };
}

/**
 * What Settings says after a code: everything unlocked (DEV), the caps given
 * (SYLLABUS), a code already used on this pass, or not a code.
 */
export type CodeSaid = 'unlocked' | 'caps' | 'used' | 'no';

/** The pass with this code used on it, and what to say (the same pass when nothing changed). */
export function applyCode(pass: TrailPass, text: string): { pass: TrailPass; said: CodeSaid } {
  const code = codeOf(text);
  if (code === 'DEV') return { pass: unlockEverything(pass), said: 'unlocked' };
  if (code === 'SYLLABUS') {
    const used = pass.codesUsed ?? [];
    if (used.includes(code)) return { pass, said: 'used' };
    const paid = earnCaps(pass, { gold: BALANCE.codes.syllabus }, 'code');
    return { pass: { ...paid, codesUsed: [...used, code] }, said: 'caps' };
  }
  return { pass, said: 'no' };
}

/** Settings' line after a code (76-game-text.md, "Settings: codes"). */
export const CODE_LINES: Readonly<Record<CodeSaid, string>> = {
  unlocked: 'Code accepted. Everything on this pass is unlocked.',
  caps: `Code accepted. +${BALANCE.codes.syllabus} golden caps.`,
  used: 'That code was already used on this pass.',
  no: 'That code doesn’t work.',
};
