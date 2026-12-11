/**
 * Safari on a phone (60-phone-controls.md, sections 8 and 8.1): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'safari',
  onGame: [{ gesture: 'tap', does: 'answer with a sign' }],
};

/**
 * At night (section 8.1): the light moves only left and right, with the
 * right stick (STICK) or the finger's x (FINGER).
 */
export const PHONE_NIGHT: PhoneScheme = {
  game: 'safari',
  right: [{ kind: 'stick', id: 'light', label: 'LIGHT', when: 'stick' }],
  onGame: [
    { gesture: 'drag', does: 'the light follows your finger', when: 'finger' },
    { gesture: 'tap', does: 'answer with a sign' },
  ],
};
