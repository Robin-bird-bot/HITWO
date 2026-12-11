/**
 * Spooky Ghost! on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'spookyGhost',
  right: [{ kind: 'stick', id: 'light', label: 'LIGHT', when: 'stick' }],
  onGame: [
    { gesture: 'drag', does: 'the light sits above your finger', when: 'finger' },
    { gesture: 'tap', does: 'find a mitten in the light' },
  ],
};
