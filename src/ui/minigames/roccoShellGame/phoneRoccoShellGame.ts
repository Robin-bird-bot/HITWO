/**
 * Raccoon Shuffle, the opportunity (`roccoShellGame`), on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md): Raccoon Shuffle's screen, giving. */
export const PHONE: PhoneScheme = {
  game: 'roccoShellGame',
  onGame: [{ gesture: 'tap', does: 'pick a bin' }],
};
