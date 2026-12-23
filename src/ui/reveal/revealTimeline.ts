/**
 * The card reveal's timing (47-opportunities-and-new-challenges.md, section
 * 3): a "!" pops over the landing hiker, the card deals down from the top,
 * flips to its poster, and waits face up until a click lifts it into the
 * window. Pure, so the timing and the cues are tested without a DOM.
 *
 * Time is in seconds from the landing (`map.challengeLand`).
 *
 * - **Already revealed** (the card was face up on the map): no "!" and no
 *   sting; the card deals face up from its tile, and the music still changes.
 * - **Reduced motion:** no "!", deal or flip: the face-up card fades in where
 *   it would settle, with the sting and the music change.
 * - **Skipping:** any click, tap or key jumps to the face-up card. The sting
 *   still plays (and isn't cut short), and the game's music starts.
 * - **The Woods Monster** has his own timeline, on top of this one
 *   (`monsterTimeline.ts`; 84-woods-monster-entrance-gift-and-song.md, section 2).
 */
import { BALANCE } from '../../config/balance';

const R = BALANCE.ui.cardReveal;

export type RevealKind = 'challenge' | 'opportunity';

export interface RevealOptions {
  /** The card was face up on the map before anyone landed. */
  faceUp: boolean;
  reduced: boolean;
}

/** A card back's colors by tier (47, section 3.2). */
export const BACK_COLORS: Readonly<
  Record<RevealKind, Readonly<Record<1 | 2 | 3 | 4 | 5, { bg: string; line: string }>>>
> = {
  challenge: {
    1: { bg: '#D9533F', line: '#6E140C' },
    2: { bg: '#A3202F', line: '#45060E' },
    3: { bg: '#64091A', line: '#250207' },
    4: { bg: '#151213', line: '#C7313A' },
    5: { bg: '#0E0B0C', line: '#7E1222' },
  },
  opportunity: {
    1: { bg: '#8DBBE0', line: '#1E4F7C' },
    2: { bg: '#2F6FA8', line: '#0E2E50' },
    3: { bg: '#173A5C', line: '#06172A' },
    4: { bg: '#11151A', line: '#4E8FCC' },
    5: { bg: '#0B0D12', line: '#24467A' },
  },
};

/** A tier as 1 to 5. */
export const tierOf = (tier: number): 1 | 2 | 3 | 4 | 5 =>
  Math.max(1, Math.min(5, Math.round(tier) || 1)) as 1 | 2 | 3 | 4 | 5;

/** The card back's colors. */
export const backColors = (kind: RevealKind, tier: number) => BACK_COLORS[kind][tierOf(tier)];

/**
 * The "!"'s color: the tier color, which is the back's background below Tier
 * IV and its line color from Tier IV (47, section 3.1). Opportunities show a
 * white star.
 */
export function bangColor(kind: RevealKind, tier: number): string {
  if (kind === 'opportunity') return '#FFFFFF';
  const c = backColors(kind, tier);
  return tierOf(tier) >= 4 ? c.line : c.bg;
}

/**
 * The name ribbon's color: the tier color, as the "!" (the back's line from
 * Tier IV). The Tier I opportunity's light blue was too light under cream
 * text, so its ribbon takes the same blue darkened to pass 4.5:1
 * (49-tutorial-gallery-and-rewards.md, section 8.3). The card back keeps its
 * light blue.
 */
export const RIBBON_OPPORTUNITY_1 = '#2F74AC';

export function ribbonTone(kind: RevealKind, tier: number): string {
  if (kind === 'opportunity' && tierOf(tier) === 1) return RIBBON_OPPORTUNITY_1;
  const c = backColors(kind, tier);
  return tierOf(tier) >= 4 ? c.line : c.bg;
}

/** The back's file under `public/assets/` (47, section 3.2). */
export const backFile = (kind: RevealKind, tier: number): string =>
  `cards/backs/${kind}-${tierOf(tier)}.webp`;

/**
 * The sting (47, section 3.3): drums alone for Tiers I and II, a drum with an
 * orchestra stab from Tier III, and an arpeggio run for opportunities (high
 * from Tier III).
 */
export function stingFor(kind: RevealKind, tier: number): string {
  const t = tierOf(tier);
  return kind === 'opportunity' ? `reveal.opportunity.${Math.min(3, t)}` : `reveal.challenge.${t}`;
}

/** When the card is face up and settled. */
export function faceUpAt(o: RevealOptions): number {
  if (o.reduced) return R.bangAtSec + R.flipSec;
  if (o.faceUp) return R.dealAtSec + R.dealSec;
  return R.flipAtSec + R.flipSec;
}

export type Cue = 'sting' | 'musicStop' | 'deal' | 'flip' | 'musicStart';

/** The reveal's sounds and music changes, in order. */
export function revealCues(o: RevealOptions): { at: number; cue: Cue }[] {
  const settled = faceUpAt(o);
  if (o.reduced) {
    return [
      ...(o.faceUp ? [] : [{ at: R.bangAtSec, cue: 'sting' as const }]),
      { at: R.bangAtSec, cue: 'musicStop' },
      { at: settled, cue: 'musicStart' },
    ];
  }
  if (o.faceUp) {
    return [
      { at: R.dealAtSec, cue: 'musicStop' },
      { at: R.dealAtSec, cue: 'deal' },
      { at: settled, cue: 'musicStart' },
    ];
  }
  return [
    { at: R.bangAtSec, cue: 'sting' },
    { at: R.bangAtSec, cue: 'musicStop' },
    { at: R.dealAtSec, cue: 'deal' },
    { at: R.flipAtSec, cue: 'flip' },
    { at: settled, cue: 'musicStart' },
  ];
}

/**
 * A skip: the cues still owed. The sting plays if it hasn't (a skip never
 * loses it), and the game's music starts; the deal and flip sounds and the
 * stop are dropped, since the card is already face up.
 */
export function cuesOnSkip(o: RevealOptions, fired: ReadonlySet<Cue>): Cue[] {
  const owed = new Set(revealCues(o).map((c) => c.cue));
  return (['sting', 'musicStart'] as const).filter((c) => owed.has(c) && !fired.has(c));
}

export interface RevealFrame {
  /** The "!" (or the opportunity's star), when it shows. */
  bang: { opacity: number; scale: number; shakeX: number } | null;
  card: {
    opacity: number;
    /** 1 at its start (above the top, or on its tile), 0 settled; a little below 0 overshoots. */
    from: number;
    rotate: number;
    /** The flip's squeeze: 1 flat, 0 edge-on. */
    scaleX: number;
    /** The poster side is showing. */
    front: boolean;
  };
  /** The map's dim, 0 to `R.dim`. */
  dim: number;
  /** CLICK TO OPEN's opacity. */
  hint: number;
  /**
   * The face-up card's slow bob (px). CardReveal draws the same wave in CSS
   * once the card has settled (68-hike-lag-and-crashes.md, section 5).
   */
  bob: number;
  settled: boolean;
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const easeOutCubic = (p: number) => 1 - (1 - p) ** 3;
/** Ease out with a slight overshoot (the deal settling). */
function easeOutBack(p: number): number {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * (p - 1) ** 3 + c1 * (p - 1) ** 2;
}

/** The "!"'s scale: 0 → `bangScale` → 1 over `bangPopSec`. */
function bangScale(p: number): number {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const peak = 0.6;
  return p < peak
    ? R.bangScale * easeOutCubic(p / peak)
    : R.bangScale + (1 - R.bangScale) * ((p - peak) / (1 - peak));
}

/** CLICK TO OPEN's fade in (s). */
const HINT_FADE_SEC = 0.4;

/** Everything's look at time `t` (seconds from the landing). */
export function revealFrame(t: number, o: RevealOptions): RevealFrame {
  const settledAt = faceUpAt(o);
  const settled = t >= settledAt;
  const hint = settled ? clamp01((t - settledAt - R.hintAfterSec) / HINT_FADE_SEC) : 0;
  const bob = settled ? R.bobPx * Math.sin(((t - settledAt) / R.bobSec) * Math.PI * 2) : 0;

  if (o.reduced) {
    const p = clamp01((t - R.bangAtSec) / R.flipSec);
    return {
      bang: null,
      card: { opacity: p, from: 0, rotate: 0, scaleX: 1, front: true },
      dim: R.dim * p,
      hint,
      bob: 0,
      settled,
    };
  }

  const deal = clamp01((t - R.dealAtSec) / R.dealSec);
  const dealt = t >= R.dealAtSec;
  const dim = R.dim * easeOutCubic(deal);
  const from = dealt ? 1 - easeOutBack(deal) : 1;
  const rotate = o.faceUp ? 0 : R.dealTiltDeg * (1 - easeOutCubic(deal));

  if (o.faceUp) {
    return {
      bang: null,
      card: { opacity: dealt ? Math.min(1, deal * 4) : 0, from, rotate, scaleX: 1, front: true },
      dim,
      hint,
      bob,
      settled,
    };
  }

  // The "!" pops, shakes a little, and fades as the card arrives.
  const popped = t >= R.bangAtSec;
  const shakeFor = (t - R.bangAtSec - R.bangPopSec) / 0.25;
  const bang = popped
    ? {
        opacity: 1 - deal,
        scale: bangScale((t - R.bangAtSec) / R.bangPopSec),
        shakeX:
          shakeFor > 0 && shakeFor < 1
            ? R.shakePx * Math.sin(shakeFor * Math.PI * 6) * (1 - shakeFor)
            : 0,
      }
    : null;
  // The flip: a scaleX squeeze, the poster side from halfway.
  const flip = clamp01((t - R.flipAtSec) / R.flipSec);
  return {
    bang: bang && bang.opacity > 0 ? bang : null,
    card: {
      opacity: dealt ? 1 : 0,
      from,
      rotate,
      scaleX: Math.abs(Math.cos(flip * Math.PI)),
      front: flip >= 0.5,
    },
    dim,
    hint,
    bob,
    settled,
  };
}

/**
 * When nothing changes any more but the bob (68-hike-lag-and-crashes.md,
 * section 5): every card face up (a Split Path's second a little later),
 * every cue played and CLICK TO OPEN faded in. From here the reveal stops
 * drawing frames until the click, and the bob is CSS; a reopened hike's
 * reveal starts here.
 */
export function stillAt(o: RevealOptions, split: boolean): number {
  const up = faceUpAt(o);
  const cues = revealCues(o).map((c) => c.at);
  return Math.max(up + (split ? R.splitGapSec : 0), up + R.hintAfterSec + HINT_FADE_SEC, ...cues);
}

/** The lift into the window: 0 → 1 over `liftSec`, eased. */
export const liftAt = (sec: number): number => easeOutCubic(clamp01(sec / R.liftSec));

/** Where the reveal stands, for its clicks and keys. */
export interface RevealInputState {
  settled: boolean;
  split: boolean;
  lifting: boolean;
  /** A Split Path's highlighted card. */
  chosen: number;
}

export type RevealInput = 'skip' | 'none' | { open: number } | { choose: number };

/**
 * A press: on the background (`'back'`) or on a card. Before the card is
 * face up, any press skips; then a press anywhere opens the one card, and a
 * Split Path opens the card pressed (the background does nothing).
 */
export function revealPress(s: RevealInputState, on: 'back' | number): RevealInput {
  if (s.lifting) return 'none';
  if (!s.settled) return 'skip';
  if (!s.split) return { open: 0 };
  return on === 'back' ? 'none' : { open: on };
}

/** A key: any skips before face up; then ← → choose on a Split Path, and Enter or Space opens. */
export function revealKey(s: RevealInputState, key: string): RevealInput {
  if (s.lifting) return 'none';
  if (!s.settled) return 'skip';
  if (s.split && (key === 'ArrowLeft' || key === 'ArrowRight')) {
    return { choose: key === 'ArrowLeft' ? 0 : 1 };
  }
  if (key === 'Enter' || key === ' ') return { open: s.split ? s.chosen : 0 };
  return 'none';
}
