/**
 * Golden and prismatic caps (55-medium-fixes-caps-and-the-shop.md, sections 9
 * and 21): what a finished hike pays its pass, and the one way caps go onto a
 * pass. They aren't the hike's caps: the UI always says "golden caps" or
 * "prismatic caps" in full, with their bottle caps.
 *
 * Pure: the payout from a hike's level, length, grade and how far it got.
 * `recordEnd` pays it once, when the hike's end is recorded, so the tutorial
 * (a sandbox) and the Minigame Gallery (no hike) never pay.
 */
import { BALANCE } from '../config/balance';
import type { DifficultyId, HikeLength } from '../config/difficulty';
import type { GameState } from '../engine';
import {
  capsMultiplier,
  customAbandonedCaps,
  customCapsOff,
  customHardness,
  customSummitCaps,
  shownHardness,
  type CustomRules,
} from '../engine/custom';
import { blackDiamondScore, trailLength } from '../engine/score';

const G = BALANCE.goldenCaps;

export interface CapsAmount {
  gold: number;
  prism: number;
}

/** How a hike's caps were worked out: the end board's small line. */
export type EarnHow =
  | {
      kind: 'summit';
      level: Exclude<DifficultyId, 'blackDiamond'>;
      /** The level's base for the hike's length. */
      base: number;
      grade: string;
      /** The grade's multiplier. */
      times: number;
    }
  /** `share`: of the trail climbed, 0 to 1. */
  | { kind: 'abandoned'; share: number }
  | { kind: 'blackDiamond'; rows: number; summit: boolean; newBest: boolean }
  /**
   * A Custom hike (56-custom-black-diamond-and-shop.md, sections 5 and 8):
   * its hardness as shown, the twists' and helpers' multiplier, and `off`
   * when a minigame or an item was switched off (no golden caps).
   */
  | { kind: 'custom'; hardness: number; times: number; off: boolean; summit: boolean };

export interface Earned extends CapsAmount {
  how: EarnHow;
}

/** What the payout reads from a finished hike. */
export interface EarnInput {
  level: DifficultyId;
  length: HikeLength;
  summit: boolean;
  /** The overall grade ("A", "P+"): a summit's. */
  grade: string;
  /** Rows climbed, of the whole trail's rows. */
  climbed: number;
  of: number;
  /** Black Diamond: this try beat the pass's best (or was the first). */
  newBest: boolean;
  /** A Custom hike's rules: its own payout, at half caps (section 5). */
  custom?: CustomRules;
}

/** What a finished hike pays (section 9.1). */
export function capsEarned(h: EarnInput): Earned {
  if (h.custom) return customEarned(h, h.custom);
  if (h.level === 'blackDiamond') {
    const b = G.blackDiamond;
    const rows = Math.max(0, Math.round(h.climbed));
    return {
      gold: rows * b.goldPerRow,
      prism:
        Math.floor(rows / b.prismEvery) * b.prismEach +
        (h.summit ? b.summit : 0) +
        (h.newBest ? b.newBest : 0),
      how: { kind: 'blackDiamond', rows, summit: h.summit, newBest: h.newBest },
    };
  }
  const base = G.base[h.level][h.length];
  if (!h.summit) {
    const share = h.of > 0 ? Math.max(0, Math.min(1, h.climbed / h.of)) : 0;
    return {
      gold: Math.max(G.abandoned.min, Math.round(base * G.abandoned.share * share)),
      prism: 0,
      how: { kind: 'abandoned', share },
    };
  }
  // A summit's grade is always a letter; anything else pays as F.
  const times = G.grade[h.grade] ?? G.grade.F ?? 1;
  return {
    gold: Math.round(base * times),
    prism: 0,
    how: { kind: 'summit', level: h.level, base, grade: h.grade, times },
  };
}

/**
 * A Custom hike's golden caps (section 5): its own rates at its hardness, the
 * grade's multiplier, half, and the twists' and helpers' multiplier; an
 * abandoned one is Standard's share of that, halved. None with a minigame or
 * an item off, and never prismatic caps (Claude's call in the spec).
 */
function customEarned(h: EarnInput, rules: CustomRules): Earned {
  const off = customCapsOff(rules);
  const share = h.of > 0 ? Math.max(0, Math.min(1, h.climbed / h.of)) : 0;
  const times = G.grade[h.grade] ?? G.grade.F ?? 1;
  return {
    gold: h.summit ? customSummitCaps(rules, times) : customAbandonedCaps(rules, share),
    prism: 0,
    how: {
      kind: 'custom',
      hardness: shownHardness(customHardness(rules)),
      times: Math.round(capsMultiplier(rules) * 100) / 100,
      off,
      summit: h.summit,
    },
  };
}

/** The payout's input for a finished hike: its record's level, length and grade, and how far it got. */
export function earnInputOf(
  state: GameState,
  hike: {
    level: DifficultyId;
    length: HikeLength;
    summit: boolean;
    card: { overall: string };
    blackDiamond?: { newBest?: true } | undefined;
  },
): EarnInput {
  return {
    level: hike.level,
    length: hike.length,
    summit: hike.summit,
    grade: hike.card.overall,
    climbed: blackDiamondScore(state).climbed,
    of: trailLength(state),
    newBest: !!hike.blackDiamond?.newBest,
    // A daily pays the usual hike's caps, as Medium (74, section 4.6), not Custom's half.
    ...(state.custom && !state.daily ? { custom: state.custom } : {}),
  };
}

/**
 * Where caps come from. The tutorial and the Minigame Gallery never pay
 * (section 9.1); `repeat` is a pack's repeat reward (13.4), and `refund` a
 * pack's price back when it has no one left to give (14). `code` is a code
 * from Settings (76-daily-paths-geocache-and-gallery.md, section 10: SYLLABUS).
 */
export type EarnSource = 'hike' | 'welcome' | 'repeat' | 'refund' | 'tutorial' | 'gallery' | 'code';

const PAYS: Readonly<Record<EarnSource, boolean>> = {
  hike: true,
  welcome: true,
  repeat: true,
  refund: true,
  tutorial: false,
  gallery: false,
  code: true,
};

/**
 * What counts as earned by playing (YOUR HIKERS' "Golden caps earned"): not
 * the welcome gift, a refund or a code (Claude's call, 76 section 10).
 */
const PLAYED: Readonly<Record<EarnSource, boolean>> = {
  hike: true,
  welcome: false,
  repeat: true,
  refund: false,
  tutorial: false,
  gallery: false,
  code: false,
};

const plus = (a: CapsAmount, gold: number, prism: number): CapsAmount => ({
  gold: a.gold + gold,
  prism: a.prism + prism,
});

/**
 * Adds caps to a pass: every golden and prismatic cap a pass earns goes
 * through here. Caps earned by playing also go on its lifetime count.
 */
export function earnCaps<P extends { caps: CapsAmount; capsEarned?: CapsAmount }>(
  pass: P,
  amount: Partial<CapsAmount>,
  source: EarnSource,
): P {
  if (!PAYS[source]) return pass;
  const gold = Math.max(0, Math.round(amount.gold ?? 0));
  const prism = Math.max(0, Math.round(amount.prism ?? 0));
  if (!gold && !prism) return pass;
  const paid = { ...pass, caps: plus(pass.caps, gold, prism) };
  return PLAYED[source] && pass.capsEarned
    ? { ...paid, capsEarned: plus(pass.capsEarned, gold, prism) }
    : paid;
}

/** A kept amount, read leniently: whole and never below 0. */
export function readCaps(v: unknown): CapsAmount {
  const o = typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {};
  const whole = (x: unknown) =>
    typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.round(x)) : 0;
  return { gold: whole(o.gold), prism: whole(o.prism) };
}

/** A kept `how`, read leniently: none when it's not one of the three. */
export function readHow(v: unknown): EarnHow | null {
  if (typeof v !== 'object' || v === null) return null;
  const o = v as Record<string, unknown>;
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : 0);
  if (o.kind === 'summit' && (o.level === 'easy' || o.level === 'medium' || o.level === 'hard')) {
    return {
      kind: 'summit',
      level: o.level,
      base: n(o.base),
      grade: typeof o.grade === 'string' ? o.grade : 'B',
      times: n(o.times),
    };
  }
  if (o.kind === 'abandoned')
    return { kind: 'abandoned', share: Math.max(0, Math.min(1, n(o.share))) };
  if (o.kind === 'custom') {
    return {
      kind: 'custom',
      hardness: Math.max(
        BALANCE.custom.hardness.min,
        Math.min(BALANCE.custom.hardness.max, n(o.hardness)),
      ),
      times: n(o.times) > 0 ? n(o.times) : 1,
      off: o.off === true,
      summit: o.summit === true,
    };
  }
  if (o.kind === 'blackDiamond') {
    return {
      kind: 'blackDiamond',
      rows: Math.max(0, Math.round(n(o.rows))),
      summit: o.summit === true,
      newBest: o.newBest === true,
    };
  }
  return null;
}
