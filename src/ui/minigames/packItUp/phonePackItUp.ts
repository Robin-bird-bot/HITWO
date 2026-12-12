/**
 * Pack It Up on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`). TURN in the
 * right strip; on the game, drag a piece, tap a placed one to turn it, and
 * (64-touch-reworks.md, section 12) while a finger holds a piece, a second
 * finger's swipe anywhere, the strips too (`screen`), turns it.
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8; words from 59-60-game-text.md). TURN is R. */
export const PHONE: PhoneScheme = {
  game: 'packItUp',
  right: [{ kind: 'button', id: 'turn', label: 'TURN', key: 'r' }],
  onGame: [
    { gesture: 'drag', does: 'move a piece' },
    { gesture: 'tap', does: 'turn a placed piece' },
    { gesture: 'swipe', does: 'with a second finger: turn the piece held' },
  ],
  screen: true,
};

/** The hint at the top of the left strip (64-game-text.md). */
export const PHONE_HINT =
  'DRAG THE GEAR IN · TO TURN A PIECE: TAP IT, TAP TURN, OR SWIPE WITH A SECOND FINGER';
