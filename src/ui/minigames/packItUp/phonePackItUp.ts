/**
 * Pack It Up on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). TURN is R. */
export const PHONE: PhoneScheme = {
  game: 'packItUp',
  right: [{ kind: 'button', id: 'turn', label: 'TURN', key: 'r' }],
  onGame: [
    { gesture: 'drag', does: 'move a piece' },
    { gesture: 'tap', does: 'turn a placed piece' },
  ],
};
