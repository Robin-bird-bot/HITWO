/** Tumble Box on a phone (98-new-games.md, section 3.1): swipes on the box, UNDO and RESTART in the right strip. */
import type { PhoneScheme } from '../phone/scheme';

export const PHONE: PhoneScheme = {
  game: 'tumbleBox',
  right: [
    { kind: 'button', id: 'restart', label: 'RESTART', key: 'r' },
    { kind: 'button', id: 'undo', label: 'UNDO', key: 'u' },
  ],
  onGame: [{ gesture: 'swipe', does: 'tilt the box that way' }],
  hint: 'SWIPE TO TILT',
  // A swipe can start on a strip too.
  screen: true,
};
