/**
 * Squirrel Theft on a phone (60-phone-controls.md, section 8): a tap throws
 * a nut there, as a click does.
 */
import type { PhoneScheme } from '../phone/scheme';

export const SQUIRREL_THEFT_PHONE: PhoneScheme = {
  game: 'squirrelTheft',
  onGame: [{ gesture: 'tap', does: 'throw a nut there' }],
};
