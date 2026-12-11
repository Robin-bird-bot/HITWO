/**
 * Firefly Catch on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/**
 * Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md:
 * MOVE THE RING, as the pop-up and the hint say it).
 */
export const PHONE: PhoneScheme = {
  game: 'fireflyCatch',
  // The stick holds the arrows; CATCH is Space.
  left: [{ kind: 'stick', id: 'move', label: 'MOVE THE RING', keys: true }],
  right: [{ kind: 'button', id: 'catch', label: 'CATCH', size: 'catch', key: ' ' }],
  hint: 'STICK MOVES THE RING · CATCH WHEN A FIREFLY’S IN IT',
};
