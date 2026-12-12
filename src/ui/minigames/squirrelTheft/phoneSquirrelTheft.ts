/**
 * Squirrel Theft on a phone (60-phone-controls.md, section 8): a tap throws
 * a nut there, as a click does.
 *
 * AIM: STICK (63-phone-patch.md, section 11): the left strip's AIM stick
 * moves an aim mark (Squirrel Theft gets one), and the right strip's THROW
 * throws a nut there: one per press, holding doesn't repeat (Wyatt, Dec 11).
 * During the intro THROW skips it, as a tap does.
 */
import { BALANCE } from '../../../config/balance';
import { throwNut, type SquirrelTheftState } from '../../../minigames/squirrelTheft/logic';
import { AIM_STICK, THROW_BUTTON, type AimBox, type AimPoint } from '../phone/aim';
import type { PhoneScheme } from '../phone/scheme';

export const SQUIRREL_THEFT_PHONE: PhoneScheme = {
  game: 'squirrelTheft',
  left: [AIM_STICK],
  right: [THROW_BUTTON],
  onGame: [{ gesture: 'tap', does: 'throw a nut there', when: 'tap' }],
  hints: { stick: 'AIM WITH THE STICK · HOLD THROW' },
};

/** Where a nut can be thrown (and the mark can go): the gallery, between the top bar and the hand. */
export const SQUIRREL_AIM_BOX: AimBox = { x0: 0, y0: 24, x1: 320, y1: 194 };

/** Where the mark starts. */
export const SQUIRREL_MARK_START: AimPoint = BALANCE.phone.aim.squirrelStart;

/** THROW: a nut at the mark (the game says whether the thrower has one). */
export const throwAtMark = (s: SquirrelTheftState, mark: AimPoint): SquirrelTheftState =>
  throwNut(s, { x: mark.x, y: mark.y });
