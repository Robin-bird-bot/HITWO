/**
 * Thin Ice on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8.6; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'thinIce',
  right: [{ kind: 'toggle', id: 'tap', halves: ['STEP', 'FLAG'] }],
  onGame: [
    { gesture: 'tap', does: 'step, test with a pick, or flag' },
    { gesture: 'hold', does: 'flag a square' },
  ],
};
