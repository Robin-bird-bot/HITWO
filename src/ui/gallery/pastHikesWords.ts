/**
 * Past Hikes' words (51-past-hikes-pop-up-shops-and-trail-signs.md, section
 * 1.3; 51-game-text.md, "Past Hikes"): a hike's date block, result, line and
 * subtitle, its WATCH button, and its record as the end screen's card.
 */
import { biome } from '../../content/biomes';
import { DAILY_THEME_BY_ID } from '../../content/dailies';
import type { FailLetter, Letter, ScoreCard } from '../../engine/score';
import type { PastHike } from '../../store/pastHikes';

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

/** The date block: the month over a big day number (local time). */
export function pastDate(h: PastHike): { month: string; day: number } {
  const d = new Date(h.ended);
  if (Number.isNaN(d.getTime())) return { month: '', day: 0 };
  return { month: MONTHS[d.getMonth()]!, day: d.getDate() };
}

/** SUMMIT REACHED or HIKE ABANDONED (a cashed out one says so: 95-96-game-text.md). */
export const pastResult = (h: PastHike): string =>
  h.summit ? 'SUMMIT REACHED' : h.cashedOut ? 'HIKE ABANDONED · CASHED OUT' : 'HIKE ABANDONED';

/**
 * "{DIFFICULTY} · {n} DAYS · {biome} → {biome} → {biome}": the biomes the
 * party reached. An Easy or Medium hike at full length: "MEDIUM · FULL · …"
 * (54-game-text.md, "Past Hikes' line").
 */
export function pastLine(h: PastHike): string {
  // A Custom hike's chip says its level (56, section 8).
  const parts = h.custom ? [] : [h.difficulty.toUpperCase()];
  if (h.fullLength) parts.push('FULL');
  // An older device record doesn't know its days.
  if (!h.older) parts.push(`${h.day} DAY${h.day === 1 ? '' : 'S'}`);
  const names = h.biomes.slice(0, Math.max(1, h.reached)).map((b) => biome(b).name);
  if (names.length) parts.push(names.join(' → '));
  return parts.join(' · ');
}

/**
 * A Custom hike's chip in place of the level's mark (56-game-text.md, "During
 * and after"): `CUSTOM 1.4`, and the preset's name if one was loaded. A
 * daily's: `DAILY · DODGE DAY`.
 */
export function pastCustom(
  h: PastHike,
): { chip: string; preset: string | null; daily?: true } | null {
  // A daily is a Custom hike underneath, but it's never shown as one (74, section 4.6).
  if (h.daily) {
    const theme = DAILY_THEME_BY_ID.get(h.daily.themeId);
    return {
      chip: theme ? `DAILY · ${theme.name.toUpperCase()}` : 'DAILY',
      preset: null,
      daily: true,
    };
  }
  if (!h.custom) return null;
  return {
    chip: `CUSTOM ${h.custom.hardness.toFixed(1)}`,
    preset: h.custom.preset ?? null,
  };
}

/** The board's subtitle: "{PEAK} · DAY {n} · {DATE}" (only the date on an older record). */
export function pastSub(h: PastHike): string {
  const { month, day } = pastDate(h);
  const date = `${month} ${day}`;
  return h.older ? date : `${h.peak.toUpperCase()} · DAY ${h.day} · ${date}`;
}

/** The button under the board, after the game's right triangle. */
export const watchLabel = (h: PastHike): string =>
  h.summit ? 'WATCH THE SUMMIT AGAIN' : 'WATCH THE END AGAIN';

/** An older device record has no party or look to play: its board only (Claude's call). */
export const canWatch = (h: PastHike): boolean => !h.older && h.party.length > 0;

/** The record as the end screen's card. */
export function cardOf(h: PastHike): ScoreCard {
  return {
    rows: h.card.rows.map((r) => ({
      id: r.id,
      name: r.name,
      shown: r.shown,
      pts: null,
      letter: r.letter as Letter | null,
      ...(r.penalty ? { penalty: true as const } : {}),
    })),
    average: h.card.average,
    overall: h.card.overall as Letter | FailLetter,
    ...(h.card.bonus ? { bonus: h.card.bonus } : {}),
  };
}
