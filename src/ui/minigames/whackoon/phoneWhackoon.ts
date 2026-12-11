/**
 * Whaccoon! on a phone (60-phone-controls.md, section 8): a tap whacks, as a
 * click does.
 */
import type { PhoneScheme } from '../phone/scheme';

export const WHACKOON_PHONE: PhoneScheme = {
  game: 'whackoon',
  onGame: [{ gesture: 'tap', does: 'whack there' }],
};
