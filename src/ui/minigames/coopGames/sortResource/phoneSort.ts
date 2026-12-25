/** Sort Resource on a phone (89-co-op-games.md, section 3.8): the same as the mouse, on the game itself. */
import type { PhoneScheme } from '../../phone/scheme';

export const SORT_PHONE: PhoneScheme = {
  game: 'sortResource',
  onGame: [
    { gesture: 'drag', does: 'sort it' },
    { gesture: 'tap', does: 'point at it' },
  ],
  hint: 'DRAG TO SORT · TAP TO POINT',
};
