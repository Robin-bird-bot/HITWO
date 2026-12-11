/**
 * Traildle on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md): its own ▲ ▼ and GO. */
export const PHONE: PhoneScheme = {
  game: 'traildle',
  onGame: [{ gesture: 'tap', does: 'set a number with ▲ ▼, guess with GO' }],
};
