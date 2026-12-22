/**
 * The Daily Challenge window's words (74-stamps-daily-and-pass-and-play.md,
 * section 4.10; 74-game-text.md, "The Daily Challenge"). Pure, so they can
 * be tested without a page.
 */
import { HELPERS, TWISTS } from '../../content/customRules';
import {
  DAILY_RULE_WORDS,
  DAILY_THEME_BY_ID,
  HOUSEHOLD_PLURALS,
  type DailyTheme,
} from '../../content/dailies';
import { isHikeOver, type GameState, type LoadResult } from '../../engine';
import { DODGE_CREATURES, GALLERY_TILES, type GalleryTile } from '../../minigames/galleryTiles';
import { capToll } from '../../engine/daily';
import type { Daily } from '../../store/daily';
import { dateOfKey } from '../../store/dailyDay';
import { passColorHex, type TrailPass } from '../../store/passes';
import type { DailyModeState } from '../menu/menuFlow';

const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;
const MONTHS = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const;

/** `DEC 20`. */
export function dateWords(dayKey: string): string {
  const d = dateOfKey(dayKey);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** `SUN · DEC 20`. */
export const dayWords = (dayKey: string): string =>
  `${DAYS[dateOfKey(dayKey).getDay()]} · ${dateWords(dayKey)}`;

/** The kicker: `DAILY CHALLENGE · SUN · DEC 20`. */
export const dailyKicker = (dayKey: string): string => `DAILY CHALLENGE · ${dayWords(dayKey)}`;

/** A try from an earlier day: `FROM SAT · DEC 19 · NO REWARD`. */
export const olderTryWords = (dayKey: string): string => `FROM ${dayWords(dayKey)} · NO REWARD`;

/** The theme's line, with Family Reunion's family in it. */
export const themeLine = (theme: DailyTheme, daily: Pick<Daily, 'hikers'>): string =>
  theme.line.replace(
    '{family}',
    (daily.hikers.household && HOUSEHOLD_PLURALS[daily.hikers.household]) ?? 'one family',
  );

/** The countdown to the next day (local midnight): `NEW IN 6 H 12 M`, or `NEW IN 12 M` under an hour. */
export function countdownWords(now: Date): string {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const minutes = Math.max(1, Math.ceil((midnight.getTime() - now.getTime()) / 60_000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `NEW IN ${h} H ${m} M` : `NEW IN ${m} M`;
}

export interface RuleBox {
  name: string;
  line: string;
}

/** One Game's game, as the rules box names it. */
const GAME_NAMES: Readonly<Record<string, string>> = { dodge: 'Dodge' };

/**
 * THE RULES (4.5): a box for each twist and helper (their Custom names and
 * lines) and each of the daily's own rules (74-game-text.md). None: an
 * empty list, and the window says `No extra rules today.`
 */
export function ruleBoxes(daily: Pick<Daily, 'theme' | 'hikers' | 'games'>): RuleBox[] {
  const game = daily.games.one ? (GAME_NAMES[daily.games.one] ?? daily.games.one) : '';
  return daily.theme.rules.flatMap((r): RuleBox[] => {
    if ('twist' in r) {
      const def = TWISTS.find((t) => t.id === r.twist);
      if (!def) return [];
      const name = def.stepNames[(r.step ?? 1) - 1] ?? def.name;
      return [{ name, line: def.line }];
    }
    if ('helper' in r) {
      const def = HELPERS.find((h) => h.id === r.helper);
      return def ? [{ name: def.name, line: def.line }] : [];
    }
    const words = DAILY_RULE_WORDS[r.own];
    const fill = (text: string) =>
      text
        .replaceAll('{game}', game)
        .replaceAll('{n}', String(daily.hikers.ids.length))
        .replaceAll('{first}', String(capToll(1)))
        .replaceAll('{second}', String(capToll(2)));
    return [{ name: fill(words.name), line: fill(words.line) }];
  });
}

/**
 * A game's short name under its poster: a Dodge creature's own (BEES), else
 * the card's. An opportunity with a challenge's name adds "(OPPORTUNITY)"
 * (Raccoon Shuffle; 77-new-hikers-citro-tub-and-sounds.md, section 7).
 */
export function posterName(tile: GalleryTile): string {
  const creature = DODGE_CREATURES.find((c) => c.tileKey === tile.key);
  const name = (creature?.name ?? tile.name).replace(/!$/, '').toUpperCase();
  const twin =
    tile.kind === 'opportunity' &&
    GALLERY_TILES.some((t) => t.kind !== 'opportunity' && t.name === tile.name);
  return twin ? `${name} (OPPORTUNITY)` : name;
}

/** How many posters TODAY'S GAMES shows before AND MORE. */
export const POSTERS_SHOWN = 3;

/** The reward box's numbers: `+30` golden and `+2` prismatic (none: left out). */
export const bonusParts = (bonus: Daily['bonus']): { gold: string; prism: string | null } => ({
  gold: `+${bonus.gold}`,
  prism: bonus.prism > 0 ? `+${bonus.prism}` : null,
});

/** The footer's middle: `YOUR TRY IS SAVED IN THE DAILY SLOT · TRIES TODAY: 1`. */
export const footerWords = (tries: number): string =>
  `YOUR TRY IS SAVED IN THE DAILY SLOT · TRIES TODAY: ${tries}`;

/** Today's tries on a pass. */
export const triesToday = (pass: TrailPass, today: string): number =>
  pass.daily?.tries?.day === today ? pass.daily.tries.n : 0;

/** The daily's bonus has been paid on this pass today. */
export const paidToday = (pass: TrailPass, today: string): boolean => pass.daily?.paidDay === today;

export interface BestRow {
  passId: string;
  name: string;
  /** `A, DAY 13`, `TRIED` or `NOT YET`. */
  words: string;
  /** The pass's own color, for the dot. */
  color: string;
}

/**
 * BEST TODAY ON THIS DEVICE (4.8): every pass, its best summit today (the
 * grade and the days), else TRIED or NOT YET; best grade first, then fewest
 * days, then those that tried, then the rest, each in the list's order.
 */
export function bestRows(passes: readonly TrailPass[], today: string): BestRow[] {
  const rank = (p: TrailPass) => {
    const best = p.daily?.best?.day === today ? p.daily.best : undefined;
    if (best) return { group: 0, average: best.average, days: best.days, best };
    return { group: p.daily?.tried === today ? 1 : 2, average: 0, days: 0, best: undefined };
  };
  return passes
    .map((p, i) => ({ p, i, r: rank(p) }))
    .sort(
      (a, b) =>
        a.r.group - b.r.group || b.r.average - a.r.average || a.r.days - b.r.days || a.i - b.i,
    )
    .map(({ p, r }) => ({
      passId: p.id,
      name: p.name,
      words: r.best ? `${r.best.grade}, DAY ${r.best.days}` : r.group === 1 ? 'TRIED' : 'NOT YET',
      color: passColorHex(p.color),
    }));
}

/** The level chip's colors (4.10): EASY green, MEDIUM gold, HARD red, VERY HARD ink. */
export const LEVEL_CHIP: Readonly<Record<DailyTheme['level'], string>> = {
  easy: '#3E8E5E',
  medium: '#C98F1E',
  hard: '#C1502E',
  veryHard: '#2B2520',
};

/** The daily's purple (the mode's color). */
export const DAILY_PURPLE = '#7A5AA6';

// ── What the window shows for a pass (4.6, 4.10) ──────────────────────────

/** An unfinished try in the pass's daily slot: today's, or an earlier day's (no bonus). */
export interface DailyTry {
  state: GameState;
  dayKey: string;
  /** From an earlier day: it can be finished, without the bonus. */
  older: boolean;
}

/** The unfinished try in the daily slot, if there is one. */
export function dailyTryOf(read: LoadResult, today: string): DailyTry | null {
  if (!read.ok || isHikeOver(read.state) || !read.state.daily) return null;
  const dayKey = read.state.daily.dayKey;
  return { state: read.state, dayKey, older: dayKey !== today };
}

/** How Do You Hike?'s daily row (4.10): CONTINUE with a try, DONE TODAY ✓ once paid, else PLAY TODAY. */
export function dailyModeState(
  pass: TrailPass,
  today: string,
  open: DailyTry | null,
): DailyModeState {
  if (open) return 'continue';
  return paidToday(pass, today) ? 'done' : 'play';
}

/** The menu's Continue line for a daily try (74-game-text.md): Continue, `DAILY · DODGE DAY`. */
export function dailyContinueLine(open: DailyTry): string {
  const theme = DAILY_THEME_BY_ID.get(open.state.daily?.themeId ?? '');
  return theme ? `DAILY · ${theme.name.toUpperCase()}` : 'DAILY';
}
