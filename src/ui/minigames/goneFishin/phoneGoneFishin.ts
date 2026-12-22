/**
 * Citro Tub (the game `goneFishin`) on a phone (60-phone-controls.md, sections 8 and 8.9): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/**
 * Phone mode (60-phone-controls.md, sections 8 and 8.9; 82, section 2): a finger
 * slides the hook and lifting drops it; then a hold anywhere, the strips too.
 */
export const PHONE: PhoneScheme = {
  game: 'goneFishin',
  onGame: [
    { gesture: 'drag', does: 'the hook follows your finger left and right; lift to drop it' },
    { gesture: 'hold', does: 'raise the green; let go to lower it' },
  ],
  screen: true,
};
