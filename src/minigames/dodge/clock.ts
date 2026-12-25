/**
 * Dodge's clock: the game moves in steps this long (seconds), whatever the
 * screen draws. With several devices (88-minigames-online.md, section 2) the
 * steps made are counted from one moment, so each device is at the same place
 * in the same game; one that fell behind catches up.
 */
import { step } from './logic';
import type { DodgeState } from './types';
import type { Point } from './shapes';

export const FIXED = 1 / 120;

/** Steps behind (a quarter of a second) that are played as usual. Any more, and it's catching up. */
const PLAYED = 0.25 / FIXED;
/** The most steps made at once while catching up (2 seconds of the game). */
export const MOST_STEPS = 2 / FIXED;

/**
 * `steps` more steps with the player's input. The ones it's catching up on
 * (nobody saw them) can't hurt the hiker, who stands still. `behind`: how
 * far behind it is in all, when that's more than these steps.
 */
export function run(s: DodgeState, steps: number, input: Point, behind = steps): DodgeState {
  let out = s;
  for (let i = 0; i < steps && !out.over; i++) {
    out =
      out.together && behind - i > PLAYED
        ? step({ ...out, safeFor: Math.max(out.safeFor, 2 * FIXED) }, FIXED, { x: 0, y: 0 })
        : step(out, FIXED, input);
  }
  return out;
}
