/**
 * Sleeping Bear on a phone (60-phone-controls.md, sections 8 and 8.9): SNEAK
 * in the right strip, or a finger held anywhere on the game: either is the
 * same hold, and lifting the finger is letting go.
 */
import type { PhoneScheme } from '../phone/scheme';

export const SLEEPING_BEAR_PHONE: PhoneScheme = {
  game: 'sleepingBear',
  right: [{ kind: 'button', id: 'sneak', label: 'SNEAK' }],
  onGame: [{ gesture: 'hold', does: 'sneak; let go to freeze' }],
};

/** The hint while nobody has to freeze, in a phone's words (Claude's call: the computer's names Space). */
export const SLEEPING_BEAR_PHONE_HINT = 'HOLD TO SNEAK · LET GO TO FREEZE';
