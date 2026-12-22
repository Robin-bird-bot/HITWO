/**
 * A balance bar in the style of Stardew Valley's fishing bar, shared by
 * Sketchy Bridge (23-minigames-final.md, section 1) and Citro Tub's reel
 * (82-woods-monster-citro-tub-and-fixes.md, section 2). **The zone** is
 * yours: hold and it rises, let go and it falls, bouncing softly off the
 * bottom. **The icon** moves by itself, a small step at a time. Heights are
 * up from the bar's bottom. The numbers are Sketchy Bridge's.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';

const B = BALANCE.minigames.sketchyBridge;

/** The bar's height, in its own units. */
export const BAR_H = B.barH;

/** The zone: its bottom on the bar, its speed (up is +), its height. */
export interface BarZone {
  zoneY: number;
  zoneV: number;
  zoneH: number;
}

/**
 * The zone moves: up while held, down when not, never faster than [140]
 * units a second, bouncing softly off the bottom, stopping at the top.
 */
export function moveZone(
  z: BarZone,
  holding: boolean,
  dt: number,
): Pick<BarZone, 'zoneY' | 'zoneV'> {
  let v = z.zoneV + (holding ? B.rise : -B.fall) * dt;
  v = Math.max(-B.maxSpeed, Math.min(B.maxSpeed, v));
  let y = z.zoneY + v * dt;
  if (y < 0) {
    y = 0;
    v = -v * B.bounce;
  }
  const top = B.barH - z.zoneH;
  if (y > top) {
    y = top;
    v = Math.min(0, v);
  }
  return { zoneY: y, zoneV: v };
}

/** Whether the icon is inside the zone. */
export const inZone = (s: { iconY: number; zoneY: number; zoneH: number }): boolean =>
  s.iconY >= s.zoneY && s.iconY <= s.zoneY + s.zoneH;

export const between = (rng: RngState, [a, b]: readonly [number, number]): number =>
  a + nextFloat(rng) * (b - a);

/**
 * The icon's next target (Nov 26 evening): a small step from where it is,
 * [24–40] up or down (`times` that), turned around when that would leave the
 * bar.
 */
export function nextTarget(iconY: number, rng: RngState, times = 1): number {
  const lo = B.iconMargin;
  const hi = B.barH - B.iconMargin;
  const step = between(rng, B.targetStep) * times;
  const up = nextFloat(rng) < 0.5;
  let t = iconY + (up ? step : -step);
  if (t < lo || t > hi) t = iconY + (up ? -step : step);
  return Math.max(lo, Math.min(hi, t));
}

/** How long until the icon picks its next target. */
export const nextPick = (rng: RngState): number => between(rng, B.retargetSec);

/** A dart: now and then the icon jumps (0 when it doesn't). */
export const dart = (rng: RngState): number =>
  nextFloat(rng) < B.dartChance ? between(rng, B.dart) * (nextFloat(rng) < 0.5 ? -1 : 1) : 0;

/** One value moved toward another, at most `by`. */
export const toward = (from: number, to: number, by: number): number =>
  from + Math.sign(to - from) * Math.min(Math.abs(to - from), by);
