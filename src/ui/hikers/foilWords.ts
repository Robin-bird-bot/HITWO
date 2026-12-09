/**
 * The words on a golden or prismatic card (55-game-text.md, "Card Art"), and
 * the Nightmare card (58-game-text.md, "The Nightmare card"): the header, the
 * ribbon, the footer's last word and the postmark.
 */
import type { Foil } from '../../store/passes';

/** The header across the top of the engraved panel. */
export const FOIL_HEADER: Readonly<Record<Foil, string>> = {
  gold: '★ HIKE IN THE WOODS ★',
  prism: '◆ HIKE IN THE WOODS ◆',
  nightmare: '◆ HIKE IN THE WOODS ◆',
};

/** The ribbon on the left edge. */
export const FOIL_RIBBON: Readonly<Record<Foil, string>> = {
  gold: 'GOLDEN',
  prism: 'PRISMATIC',
  nightmare: 'NIGHTMARE',
};

/** The footer's last word: `TRAIL POST · NO. 04 · GOLD`, `… · NIGHTMARE`. */
export const FOIL_FOOTER: Readonly<Record<Foil, string>> = {
  gold: 'GOLD',
  prism: 'PRISM',
  nightmare: 'NIGHTMARE',
};

/** The footer: `TRAIL POST · NO. {nn} · GOLD`, or without the number for a hiker who has none. */
export const foilFooter = (foil: Foil, no: number | undefined): string =>
  no === undefined
    ? `TRAIL POST · ${FOIL_FOOTER[foil]}`
    : `TRAIL POST · NO. ${String(no).padStart(2, '0')} · ${FOIL_FOOTER[foil]}`;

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

/**
 * The postmark's three lines: `{FAMILY}` / `{MON}` / `{YEAR}` (ELMERS / DEC /
 * 2026), from the month the card was bought, read in the player's own time
 * zone. A date that can't be read gives null.
 */
export function postmarkLines(family: string, iso: string): [string, string, string] | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return [family.toUpperCase(), MONTHS[d.getMonth()]!, String(d.getFullYear())];
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V'] as const;

/** The medallion's numeral: a Skill Trail tier, 1 to 5, as I to V (I for anything below). */
export const tierNumeral = (tier: number): string =>
  NUMERALS[Math.max(0, Math.min(NUMERALS.length - 1, Math.round(tier) - 1))] ?? 'I';
