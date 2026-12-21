/**
 * Golden and prismatic caps' words (55-game-text.md, "The end board: caps
 * earned" and "The menu"): the strip under the end board, how it was worked
 * out, Past Hikes' row and the welcome gift. Always "golden caps" or
 * "prismatic caps" in full: they aren't the hike's caps.
 */
import { BALANCE } from '../../config/balance';
import { DIFFICULTY } from '../../config/difficulty';
import type { EarnHow } from '../../store/goldenCaps';

const B = BALANCE.goldenCaps.blackDiamond;

/** `+50 GOLDEN CAPS` */
export const goldLine = (n: number): string => `+${n} GOLDEN CAPS`;
/** `+3 PRISMATIC CAPS` */
export const prismLine = (n: number): string => `+${n} PRISMATIC CAPS`;

/**
 * A daily's bonus row (74-game-text.md, "The summit window"): its caps,
 * `ALREADY PAID TODAY`, or `NOT TODAY'S` (a try from an earlier day).
 */
export const dailyBonusWords = (bonus: 'paid' | 'old'): string =>
  bonus === 'paid' ? 'DAILY BONUS · ALREADY PAID TODAY' : 'DAILY BONUS · NOT TODAY’S';

/** A multiplier as the line writes it: 1.25, 1, 0.4. */
const times = (n: number): string => String(Math.round(n * 100) / 100);

/**
 * How it was worked out, small under the strip: `MEDIUM 40 × A 1.25`,
 * `ABANDONED · 50% OF THE TRAIL`, or `BLACK DIAMOND · 17 ROWS` with
 * `+3 FOR THE SUMMIT` and `+1 NEW BEST`.
 */
export function howLine(how: EarnHow): string[] {
  if (how.kind === 'custom') return [customCapsLine(how)];
  if (how.kind === 'summit') {
    return [
      `${DIFFICULTY[how.level].name.toUpperCase()} ${how.base} × ${how.grade} ${times(how.times)}`,
    ];
  }
  if (how.kind === 'abandoned') {
    return [`ABANDONED · ${Math.round(how.share * 100)}% OF THE TRAIL`];
  }
  return [
    `BLACK DIAMOND · ${how.rows} ROWS`,
    ...(how.summit ? [`+${B.summit} FOR THE SUMMIT`] : []),
    ...(how.newBest ? [`+${B.newBest} NEW BEST`] : []),
  ];
}

/**
 * A Custom hike's strip (56-game-text.md, "During and after"):
 * `CUSTOM · HARDNESS 1.4 · HALF CAPS` with `· ×1.18` when the twists and
 * helpers change it, or `CUSTOM · NO GOLDEN CAPS (MINIGAMES OR ITEMS WERE OFF)`.
 */
export function customCapsLine(how: Extract<EarnHow, { kind: 'custom' }>): string {
  if (how.off) return 'CUSTOM · NO GOLDEN CAPS (MINIGAMES OR ITEMS WERE OFF)';
  const line = `CUSTOM · HARDNESS ${how.hardness.toFixed(1)} · HALF CAPS`;
  return how.times !== 1 ? `${line} · ×${times(how.times)}` : line;
}

/** A Custom hike with a minigame or an item off: the strip shows only why (no amount). */
export const noCaps = (how: EarnHow): boolean => how.kind === 'custom' && how.off;

/** Past Hikes' row: `+50` beside a golden cap. */
export const pastEarned = (n: number): string => `+${n}`;

/** A new pass's welcome, on the menu. */
export const welcomeLine = (n: number): string =>
  `A welcome gift: ${n} golden caps for the Trading Post.`;

/** The wallet chip's words for a screen reader. */
export const walletLabel = (gold: number, prism: number): string =>
  `${gold} golden caps, ${prism} prismatic caps`;
