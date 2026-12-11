/**
 * Camp Cleanup on a phone (60-phone-controls.md, section 8): a swipe on the
 * game turns the line that way. Nothing in the strips. Its hint names no
 * key, so it keeps its live words, moved to the left strip.
 */
import type { PhoneScheme } from '../phone/scheme';

export const CAMP_CLEANUP_PHONE: PhoneScheme = {
  game: 'campCleanup',
  onGame: [{ gesture: 'swipe', does: 'turn that way' }],
};
