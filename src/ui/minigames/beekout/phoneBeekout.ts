/**
 * Honey Beekout on a phone (60-phone-controls.md, section 8): LAUNCH in the
 * right strip (it's Space); on the game, a finger drags the dipper left and
 * right (keep it low, under the play), and a tap launches too.
 */
import type { PhoneScheme } from '../phone/scheme';

export const BEEKOUT_PHONE: PhoneScheme = {
  game: 'beekout',
  right: [{ kind: 'button', id: 'launch', label: 'LAUNCH', key: ' ' }],
  onGame: [
    { gesture: 'drag', does: 'the dipper follows your finger' },
    { gesture: 'tap', does: 'launch' },
  ],
  hint: 'DRAG THE PADDLE · LAUNCH THE BEE',
};
