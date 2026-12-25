/**
 * Hailstorm on a phone (60-phone-controls.md, sections 8 and 8.7): a tap
 * aims and throws at once. The hiker turns to the tap and the aim line
 * flashes there [0.2 s], then the snowball flies. Nothing in the strips.
 *
 * AIM: STICK (63-phone-patch.md, section 11): the left strip's AIM stick
 * moves an aim mark, and the right strip's THROW throws, again and again
 * while held, as fast as the game lets you. Hailstorm aims by angle, so the
 * mark sets the angle and the snowball flies through it (and on past, as a
 * tap's does).
 */
import { BALANCE } from '../../../config/balance';
import { SCENE } from '../../../minigames/screen';
import { BAR_TOP, HUD_BOTTOM } from '../phone/layout';
import {
  aimAt,
  throwBall,
  throwerOf,
  type HailstormState,
} from '../../../minigames/hailstorm/logic';
import { AIM_STICK, THROW_BUTTON, type AimBox, type AimPoint } from '../phone/aim';
import type { PhoneScheme } from '../phone/scheme';
import { CROSSHAIR } from './hailArt';

export const HAILSTORM_PHONE: PhoneScheme = {
  game: 'hailstorm',
  left: [AIM_STICK],
  right: [THROW_BUTTON],
  onGame: [{ gesture: 'tap', does: 'turn and throw there', when: 'tap' }],
  hint: 'TAP TO THROW A SNOWBALL THERE',
  hints: { stick: 'AIM WITH THE STICK · HOLD THROW' },
};

/** Is the aim line flashing (a tap's throw `at` game seconds, now `time`)? */
export function aimFlashing(
  at: number | null,
  time: number,
  sec: number = BALANCE.phone.move.hailstorm.flashSec,
): boolean {
  return at !== null && time >= at && time - at < sec;
}

/** Half the crosshair (its sprite is drawn from its top-left). */
export const CROSS_HALF = CROSSHAIR.length / 2;

/** Where the aim mark may go: the clearing between the bars, the whole crosshair in sight. */
export const HAIL_AIM_BOX: AimBox = {
  x0: CROSS_HALF,
  y0: HUD_BOTTOM + CROSS_HALF,
  x1: SCENE.width - CROSS_HALF,
  y1: BAR_TOP - CROSS_HALF,
};

/**
 * The mark moved: the hiker aims through it. Right by the hiker the angle
 * means nothing, so it stays as it was there (Claude's call).
 */
export function aimThrough(
  s: HailstormState,
  mark: AimPoint,
  near: number = BALANCE.phone.aim.hailNearPx,
  seat = 0,
): HailstormState {
  const at = throwerOf(s, seat);
  return !at || Math.hypot(mark.x - at.x, mark.y - at.y) < near
    ? s
    : aimAt(s, mark.x, mark.y, seat);
}

/** THROW: a snowball through the mark, if the game's wait between throws allows. */
export const throwThrough = (s: HailstormState, mark: AimPoint, seat = 0): HailstormState =>
  throwBall(aimThrough(s, mark, undefined, seat), seat);
