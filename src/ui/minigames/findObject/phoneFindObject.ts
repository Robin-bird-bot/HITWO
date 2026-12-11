/**
 * Find the Object on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md): tap a snack. */
export const PHONE: PhoneScheme = {
  game: 'findObject',
  onGame: [{ gesture: 'tap', does: 'pick a snack' }],
};

/** The dark modes: the FINGER or STICK light too (section 8.1). */
export const PHONE_DARK: PhoneScheme = {
  game: 'findObject',
  right: [{ kind: 'stick', id: 'light', label: 'LIGHT', when: 'stick' }],
  onGame: [
    { gesture: 'drag', does: 'the light sits above your finger', when: 'finger' },
    { gesture: 'tap', does: 'pick a snack in the light' },
  ],
};
