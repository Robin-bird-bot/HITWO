/**
 * Ember Watch on a phone (60-phone-controls.md, sections 8 and 8.7): a tap
 * aims and throws water there at once.
 *
 * AIM: STICK (63-phone-patch.md, section 11): the left strip's AIM stick
 * moves the aim, and the right strip's THROW throws water there, again and
 * again while held, at the game's own wait between throws.
 */
import { AIM_FIELD, throwAt, type EmberWatchState } from '../../../minigames/emberWatch/logic';
import { AIM_STICK, THROW_BUTTON, type AimBox } from '../phone/aim';
import { HUD_BOTTOM } from '../phone/layout';
import type { PhoneScheme } from '../phone/scheme';

export const EMBER_WATCH_PHONE: PhoneScheme = {
  game: 'emberWatch',
  left: [AIM_STICK],
  right: [THROW_BUTTON],
  onGame: [{ gesture: 'tap', does: 'throw water there', when: 'tap' }],
  hints: { stick: 'AIM WITH THE STICK · HOLD THROW TO SPLASH' },
};

/** The hint in a phone's words (Claude's call: the game text lists none; the computer's says CLICK). */
export const emberWatchPhoneHint = (allowed: number): string =>
  `TAP WHERE TO THROW WATER · LOSE NO MORE THAN ${allowed} TENT${allowed === 1 ? '' : 'S'}`;

/** How far the crosshair's ticks reach from its middle (EmberWatch.tsx draws it). */
export const EMBER_MARK_HALF = 8;

/**
 * Where the stick's aim may go: where water can be thrown, with the whole
 * crosshair below the top bar. Embers start at the crater, well below, so
 * nothing goes out of reach.
 */
export const EMBER_AIM_BOX: AimBox = { ...AIM_FIELD, y0: HUD_BOTTOM + EMBER_MARK_HALF };

/** THROW: water at the aim, if the game's wait between throws allows. */
export const throwAtAim = (s: EmberWatchState, seat = 0): EmberWatchState =>
  throwAt(s, s.aim.x, s.aim.y, seat);
