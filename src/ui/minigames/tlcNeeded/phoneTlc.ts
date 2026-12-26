/**
 * TLC Needed on a phone (98-new-games.md, section 6.5): everything's on the
 * game itself. A finger taps, drags the bezel, the dial and the crank, and
 * swipes the manual's pages; the switch's button is along the bottom.
 */
import type { PhoneScheme } from '../phone/scheme';

export const TLC_PHONE: PhoneScheme = {
  game: 'tlcNeeded',
  onGame: [
    { gesture: 'tap', does: 'cut, press, flip or check' },
    { gesture: 'drag', does: 'turn the bezel, the dial or the crank' },
    { gesture: 'swipe', does: 'turn the manual’s pages' },
  ],
  hint: 'TAP AND DRAG THE PARTS · SWIPE THE MANUAL’S PAGES',
};
