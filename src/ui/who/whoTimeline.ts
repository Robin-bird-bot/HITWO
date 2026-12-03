/**
 * Who's Hiking's timing (46-menu-and-trail-passes.md, sections 2.5, 2.6 and
 * 4.10; docs/mockups/menu/prototype/whohiking.html), as pure functions of
 * the time so they can be tested. The screen and the white flash read them
 * every frame.
 */
import { BALANCE } from '../../config/balance';

const W = BALANCE.ui.who;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
/** How far through `[a, a + d]` the time is, 0–1. */
export const span = (t: number, a: number, d: number): number => clamp01((t - a) / d);
export const smooth = (x: number): number => x * x * (3 - 2 * x);
export const outCubic = (x: number): number => 1 - (1 - x) ** 3;
export const inCubic = (x: number): number => x * x * x;
/** Overshoots a little and settles (the prototype's back-out). */
export const backOut = (x: number): number => {
  const c = 1.7;
  return x <= 0 ? 0 : x >= 1 ? 1 : 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};

/** Each pass's tilt in turn (section 2.2): −1.5°, 2°, −1°. */
export const TILTS = [-1.5, 2, -1] as const;
export const tiltOf = (i: number): number => TILTS[i % TILTS.length]!;

export interface Move {
  x: number;
  y: number;
  /** Degrees, on top of the card's tilt. */
  r: number;
  s: number;
}
const still: Move = { x: 0, y: 0, r: 0, s: 1 };

// ------------------------------------------------------------- launch

/** The screen's opening, `t` seconds after it shows. */
export function launchAt(
  t: number,
  { count, reduced, fadeIn }: { count: number; reduced: boolean; fadeIn: boolean },
): { black: number; bannerY: number; bottomY: number; cards: Move[]; deals: number[] } {
  const L = W.launch;
  if (reduced) {
    return {
      black: 0,
      bannerY: 0,
      bottomY: 0,
      cards: Array.from({ length: count }, () => still),
      deals: [],
    };
  }
  const mid = (count - 1) / 2;
  return {
    black: fadeIn ? 1 - span(t, 0, L.black) : 0,
    bannerY: (1 - backOut(span(t, ...L.banner))) * -260,
    bottomY: (1 - outCubic(span(t, ...L.bottom))) * 200,
    cards: Array.from({ length: count }, (_, i) => {
      const deal = backOut(span(t, L.deal[0] + i * L.dealGap, L.deal[1]));
      return { x: 0, y: (1 - deal) * 1000, r: (1 - deal) * (i - mid) * 12, s: 1 };
    }),
    /** When each card's deal sound plays. */
    deals: Array.from({ length: count }, (_, i) => L.deal[0] + i * L.dealGap),
  };
}

/** A pass dealt in later (from a save code), `t` seconds after. */
export const dealInAt = (t: number, reduced: boolean): Move =>
  reduced ? still : { x: 0, y: (1 - backOut(span(t, 0, W.dealIn))) * 1000, r: 0, s: 1 };

// -------------------------------------------------------------- the pick

export interface PickFrame {
  /** The picked pass. */
  picked: Move;
  /** The others, in row order (the picked one's place skipped). */
  others: Move[];
  /** The ink mark: 0 or 0.9, and its scale as it settles. */
  ink: { opacity: number; scale: number };
  /** The stamp: its drop above the pass (px, ≤ 0) and whether it shows. */
  stamp: { y: number; show: boolean };
  bannerY: number;
  bottomY: number;
}

/**
 * The stamp's moments (section 7's sounds): it lands, then the pass flies.
 * TODO(wyatt): a stamp sound of its own, later (`score.stamp` for now).
 */
export const pickSounds = (reduced: boolean): { at: number; id: string }[] =>
  reduced
    ? [{ at: 0, id: 'score.stamp' }]
    : [
        { at: W.stampFall[1], id: 'score.stamp' },
        { at: W.flyOff[0], id: 'dodge.whoosh' },
      ];

/**
 * `t` seconds after a pass is picked (section 2.6): the press, the stamp
 * falling, the ink, the squash and shake, the stamp lifting, the pass flying
 * off up and to the right, and the others dropping. Reduced motion: the ink
 * mark only (section 4.10).
 */
export function pickAt(
  t: number,
  { others, reduced }: { others: number; reduced: boolean },
): PickFrame {
  if (reduced) {
    return {
      picked: still,
      others: Array.from({ length: others }, () => still),
      ink: { opacity: t >= 0 ? 0.9 : 0, scale: 1 },
      stamp: { y: 0, show: false },
      bannerY: 0,
      bottomY: 0,
    };
  }
  const land = W.stampFall[1];
  const picked = { ...still };
  if (t < W.press[1]) picked.y += 5;
  if (t >= land && t < land + W.inkSettle) picked.s *= 0.97 + 0.03 * span(t, land, W.inkSettle);
  if (t >= land && t < land + W.shake) {
    picked.x += Math.sin(t * 120) * 4 * (1 - span(t, land, W.shake));
  }
  const fly = inCubic(span(t, W.flyOff[0], W.flyOff[1] - W.flyOff[0]));
  picked.x += fly * 1100;
  picked.y += fly * -1300;
  picked.r += fly * 38;
  picked.s *= 1 + fly * 0.35;

  const down =
    t < land
      ? inCubic(span(t, W.stampFall[0], land - W.stampFall[0]))
      : 1 - outCubic(span(t, W.stampLift[0], W.stampLift[1] - W.stampLift[0]));
  const dropLen = W.othersDrop[1] - W.othersDrop[0];
  const away = inCubic(span(t, W.othersDrop[0], dropLen));
  return {
    picked,
    others: Array.from({ length: others }, (_, k) => ({
      ...still,
      y: inCubic(span(t, W.othersDrop[0] + k * W.othersGap, dropLen)) * 1100,
    })),
    ink: {
      opacity: t >= land ? 0.9 : 0,
      scale: t >= land ? 1.25 - 0.25 * outCubic(span(t, land, W.inkSettle)) : 1,
    },
    stamp: { y: -(1 - down) * 760, show: t >= W.stampFall[0] && t < W.stampGone },
    bannerY: -away * 300,
    bottomY: away * 200,
  };
}

// -------------------------------------------------------- the white flash

/** When the screen switches under the white (s after the pick). */
export const switchAt = (reduced: boolean): number =>
  reduced ? W.reducedInk + W.reducedFade / 2 : W.songAt;

/** When the white flash is over, given how long it held at white. */
export const flashDoneAt = (reduced: boolean, hold = 0): number =>
  (reduced ? W.reducedInk + W.reducedFade : Math.max(W.whiteDown[1], W.songAt + W.adjust)) + hold;

export interface WhiteFrame {
  /** The white's opacity. */
  white: number;
  /**
   * The eyes adjusting on the new screen: 1 at the switch, 0 when done; null
   * before the switch and with reduced motion.
   */
  adjust: number | null;
}

/**
 * The slow white flash (section 2.6), `t` seconds after the pick, having held
 * at full white `hold` seconds longer while the next screen got ready.
 * Reduced motion: a quick fade through white, with no eyes adjusting.
 */
export function whiteAt(
  t: number,
  { reduced, hold = 0 }: { reduced: boolean; hold?: number },
): WhiteFrame {
  const at = switchAt(reduced);
  if (reduced) {
    const half = W.reducedFade / 2;
    if (t < at + hold) return { white: span(t, W.reducedInk, half), adjust: null };
    return { white: 1 - span(t - hold, at, half), adjust: null };
  }
  if (t < at + hold)
    return { white: smooth(span(t, W.whiteUp[0], W.whiteUp[1] - W.whiteUp[0])), adjust: null };
  const u = t - hold;
  const white =
    u < W.whiteDown[0] ? 1 : 1 - outCubic(span(u, W.whiteDown[0], W.whiteDown[1] - W.whiteDown[0]));
  return { white, adjust: 1 - outCubic(span(u, at, W.adjust)) };
}

/** The eyes-adjust filter at strength `a` (1 at the switch, 0 done). */
export const adjustFilter = (a: number, blurScale = 1): string =>
  a <= 0
    ? 'none'
    : `brightness(${(1 + 1.4 * a).toFixed(3)}) saturate(${(1 - 0.65 * a).toFixed(3)}) contrast(${(1 - 0.3 * a).toFixed(3)}) blur(${(7 * a * blurScale).toFixed(2)}px)`;
