/**
 * Cocoa Counter on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'cocoaCounter',
  // The stick holds the arrows (walking); MUG holds E.
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true }],
  right: [{ kind: 'button', id: 'mug', label: 'MUG', key: 'e' }],
  hint: 'STICK WALKS · MUG POURS AND SLIDES',
};
