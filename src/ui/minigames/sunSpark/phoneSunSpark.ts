/** Sun Spark on a phone (98-new-games.md, section 2.2): taps on the board, and UNDO in the right strip. */
import type { PhoneScheme } from '../phone/scheme';

export const PHONE: PhoneScheme = {
  game: 'sunSpark',
  right: [{ kind: 'button', id: 'undo', label: 'UNDO', key: 'u' }],
  onGame: [{ gesture: 'tap', does: 'move a piece a square, or flip a mirror' }],
  hint: 'TAP NEAR A SIDE TO MOVE IT · TAP A MIRROR’S MIDDLE TO FLIP IT',
};
