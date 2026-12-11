/**
 * Snagged Pack on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'snaggedPack',
  onGame: [
    { gesture: 'drag', does: 'drag a rope' },
    { gesture: 'tap', does: 'clear a rope' },
  ],
};
