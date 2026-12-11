/**
 * Ember Watch on a phone (60-phone-controls.md, sections 8 and 8.7): a tap
 * aims and throws water there at once.
 */
import type { PhoneScheme } from '../phone/scheme';

export const EMBER_WATCH_PHONE: PhoneScheme = {
  game: 'emberWatch',
  onGame: [{ gesture: 'tap', does: 'throw water there' }],
};

/** The hint in a phone's words (Claude's call: the game text lists none; the computer's says CLICK). */
export const emberWatchPhoneHint = (allowed: number): string =>
  `TAP WHERE TO THROW WATER · LOSE NO MORE THAN ${allowed} TENT${allowed === 1 ? '' : 'S'}`;
