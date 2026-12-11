/**
 * Campfire Sing-Along on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'campfireSingAlong',
  onGame: [{ gesture: 'tap', does: 'tap the lane as the note reaches the fire' }],
  // The game's hint names its keys: the phone's way (Claude's words, section 5).
  hint: 'TAP THE LANE AS EACH NOTE REACHES THE LINE.',
};
