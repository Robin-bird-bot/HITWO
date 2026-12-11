/**
 * Resource Memory on a phone (60-phone-controls.md, sections 8 and 8.1): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'resourceMemory',
  onGame: [{ gesture: 'tap', does: 'flip a card' }],
};

/** In the dark: the FINGER or STICK flashlight too (section 8.1). */
export const PHONE_DARK: PhoneScheme = {
  game: 'resourceMemory',
  right: [{ kind: 'stick', id: 'light', label: 'LIGHT', when: 'stick' }],
  onGame: [
    { gesture: 'drag', does: 'the light sits above your finger', when: 'finger' },
    { gesture: 'tap', does: 'flip a card in the light' },
  ],
};
