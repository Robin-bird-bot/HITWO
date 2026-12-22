/**
 * Citro Tub (the game `goneFishin`) on a phone (60-phone-controls.md, sections 8 and 8.9): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, sections 8 and 8.9; words from 59-60-game-text.md): as now. */
export const PHONE: PhoneScheme = {
  game: 'goneFishin',
  onGame: [
    { gesture: 'drag', does: 'the hook follows your finger left and right' },
    { gesture: 'hold', does: 'drop and reel; let go to ease off' },
  ],
};
