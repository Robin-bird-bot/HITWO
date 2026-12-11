/**
 * Crossroads on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'crossroads',
  onGame: [{ gesture: 'tap', does: 'walk that way' }],
};

/** The walking hint on a phone: the game's own, without its keys (Claude's call, section 5). */
export const PHONE_HINT = 'TAP THE TRAIL OR SWIPE THE WAY TO GO';
