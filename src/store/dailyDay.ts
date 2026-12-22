/**
 * The Daily Challenge's day and level band (74-stamps-daily-and-pass-and-play.md,
 * sections 4.1 and 4.7), kept apart from the day's picks (`daily.ts`) so
 * the pass's record can read them without the roster and the cards.
 */
import { BALANCE } from '../config/balance';
import type { DailyLevel } from '../content/dailies';
import { customHardness, type CustomRules } from '../engine/custom';

const D = BALANCE.daily;

const two = (n: number) => String(n).padStart(2, '0');

/** The device's date at local midnight, `YYYY-MM-DD`. */
export const dayKeyOf = (date: Date): string =>
  `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;

/** A real day written `YYYY-MM-DD` (not 2027-02-30). */
export const isDayKey = (v: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) && dayKeyOf(dateOfKey(v)) === v;

/** Debug's `?day=` (76, section 1.5): the day the Daily uses in place of the clock's. */
let dayOverride: string | null = null;

/**
 * Sets (or, with null or a day that doesn't read, clears) the Daily's day.
 * Only `main.tsx` calls it, with debug on; tests reset it with null.
 */
export function setDayOverride(dayKey: string | null): void {
  dayOverride = dayKey && isDayKey(dayKey) ? dayKey : null;
}

/** The Daily's today: debug's `?day=`, else the device's date. */
export const todayKey = (now: Date): string => dayOverride ?? dayKeyOf(now);

const parts = (dayKey: string): [number, number, number] => {
  const [y = 1970, m = 1, d = 1] = dayKey.split('-').map(Number);
  return [y, m, d];
};

/** A day key's date at local midnight. */
export function dateOfKey(dayKey: string): Date {
  const [y, m, d] = parts(dayKey);
  return new Date(y, m - 1, d);
}

/** The day `n` days after (or, negative, before) a day key. */
export function addDays(dayKey: string, n: number): string {
  const [y, m, d] = parts(dayKey);
  return dayKeyOf(new Date(y, m - 1, d + n));
}

/** Whole days from one day key to another (calendar days, so a clock change can't skew it). */
export function daysBetween(from: string, to: string): number {
  const utc = (k: string) => {
    const [y, m, d] = parts(k);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000);
}

/** A hardness score's band: Easy below [0.5], then Medium, Hard, and Very Hard from [2.1]. */
export function bandOfHardness(h: number): DailyLevel {
  if (h >= D.bands.veryHard) return 'veryHard';
  if (h >= D.bands.hard) return 'hard';
  if (h >= D.bands.medium) return 'medium';
  return 'easy';
}

/** The rules' band, from Custom's hardness score. */
export const dailyBand = (rules: CustomRules): DailyLevel => bandOfHardness(customHardness(rules));

/** The first summit of the day's bonus, by the rules' band. */
export const bonusOf = (rules: CustomRules): { gold: number; prism: number } => ({
  ...D.bonus[dailyBand(rules)],
});
