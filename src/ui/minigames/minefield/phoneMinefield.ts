/**
 * Minefield on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8.6; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'minefield',
  right: [{ kind: 'toggle', id: 'tap', halves: ['MOW', 'BAG IT'] }],
  onGame: [
    { gesture: 'tap', does: 'mow a square, or bag it' },
    { gesture: 'hold', does: 'bag a square' },
  ],
  hint: 'TAP TO MOW · SET BAG IT TO BAG A PILE',
};
