/**
 * Raccoon Cards on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md): its own buttons. */
export const PHONE: PhoneScheme = {
  game: 'raccoonCards',
  onGame: [{ gesture: 'tap', does: 'HIGHER, LOWER and TAKE THE POT' }],
};
