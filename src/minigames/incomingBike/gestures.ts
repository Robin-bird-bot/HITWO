/**
 * Incoming Bike! on a phone (60-phone-controls.md, section 8.4; mock-up
 * `docs/mockups/dec10/biker-phone-bubbles.png`): each bike's bubble shows
 * what to do instead of a key.
 *
 * - Tier I: a swipe (↑ ↓ ← →), anywhere on the game.
 * - Tier II: those, and a double tap (a target with 2X).
 * - Tier III: those, and two swipes in a row (numbered 1 2 under them).
 * - Tiers IV and V: those, and three swipes in a row.
 * - Tier V: also a crossed-out bubble: do nothing.
 *
 * The odds: `doubleTap` (BALANCE.phone.reaction) is the share of double
 * taps; the tier's `two` and `twoKeys` are the shares of two and three
 * swipes in a row (on a phone two bikes never come at once). Each swipe of
 * a combo must come within [0.6 s] of the last; later, the combo starts
 * over (Claude's call). A wrong swipe stumbles, as a wrong key does.
 *
 * Pure and seeded.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import type { Tier } from '../types';

const B = BALANCE.minigames.incomingBike;
const PB = BALANCE.phone.reaction.incomingBike;

export type SwipeSign = 'up' | 'down' | 'left' | 'right';
export type GestureSign = SwipeSign | 'double';

export const SWIPES: readonly SwipeSign[] = ['up', 'down', 'left', 'right'];
/** The double tap's sign. */
export const DOUBLE_TAP = 'double' as const;

/** Whether a sign is a phone gesture (not a key). */
export const isGestureSign = (sign: string): sign is GestureSign =>
  sign === DOUBLE_TAP || (SWIPES as readonly string[]).includes(sign);

/** The share of a tier's bikes that ask for a double tap. */
export const doubleTapShare = (tier: Tier): number => PB.doubleTap[tier - 1] ?? 0;

/** What a bubble can show at this tier: the swipes, and the double tap where it has a share. */
export const gestureSigns = (tier: Tier): GestureSign[] =>
  doubleTapShare(tier) > 0 ? [...SWIPES, DOUBLE_TAP] : [...SWIPES];

/** How many swipes in a row: three (`twoKeys`'s share), two (`two`'s), or one. */
export function comboLength(rng: RngState, tier: Tier): 1 | 2 | 3 {
  const t = B.tiers[tier];
  if (nextFloat(rng) < t.twoKeys) return 3;
  if (nextFloat(rng) < t.two) return 2;
  return 1;
}

const pickOf = <T>(rng: RngState, xs: readonly T[]): T =>
  xs[Math.min(xs.length - 1, Math.floor(nextFloat(rng) * xs.length))]!;

/**
 * A phone bike's signs: a double tap (its share), else a swipe or a combo.
 * A combo never asks for the same swipe twice running; its first swipe isn't
 * one already on the trail when another is free.
 */
export function phoneSigns(
  rng: RngState,
  tier: Tier,
  taken: ReadonlySet<string> = new Set(),
): GestureSign[] {
  if (!taken.has(DOUBLE_TAP) && nextFloat(rng) < doubleTapShare(tier)) return [DOUBLE_TAP];
  const n = comboLength(rng, tier);
  const free = SWIPES.filter((k) => !taken.has(k));
  const out: SwipeSign[] = [pickOf(rng, free.length ? free : SWIPES)];
  while (out.length < n)
    out.push(
      pickOf(
        rng,
        SWIPES.filter((k) => k !== out.at(-1)),
      ),
    );
  return out;
}

/** A combo gone cold: some of it done, and its last swipe more than [0.6 s] ago. */
export const comboCold = (done: number, lastAt: number | undefined, now: number): boolean =>
  done > 0 && lastAt !== undefined && now - lastAt > PB.comboGapSec;

/** A finger's gesture as a sign: a swipe's way (four ways), or the double tap; a single tap is nothing (it may be a double tap's first). */
export function gestureSign(
  g: { kind: 'swipe'; way: string } | { kind: 'double tap' } | { kind: 'tap' },
): GestureSign | null {
  if (g.kind === 'double tap') return DOUBLE_TAP;
  if (g.kind === 'swipe')
    return (SWIPES as readonly string[]).includes(g.way) ? (g.way as SwipeSign) : null;
  return null;
}
