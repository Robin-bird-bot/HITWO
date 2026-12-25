/**
 * Picture Puzzle on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`). At Tiers IV and
 * V, where pieces start turned, TURN is in the right strip (it's R;
 * 94-practice-postcards-and-version.md, section 3.3).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'picturePuzzle',
  onGame: [{ gesture: 'drag', does: 'move a piece' }],
};

/** With turned pieces: TURN turns the one in hand, or the one tapped. */
export const PHONE_TURNS: PhoneScheme = {
  ...PHONE,
  right: [{ kind: 'button', id: 'turn', label: 'TURN', key: 'r' }],
};
