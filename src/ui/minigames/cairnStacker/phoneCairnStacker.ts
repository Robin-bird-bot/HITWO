/**
 * Cairn Stacker on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'cairnStacker',
  // Space: drops the row (on a phone, only while the row slides).
  right: [{ kind: 'button', id: 'drop', label: 'DROP', key: ' ' }],
  onGame: [
    { gesture: 'tap', does: 'drop the row' },
    { gesture: 'tap', does: 'TAKE IT or KEEP STACKING' },
  ],
};
