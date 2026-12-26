/** Clear the Trail on a phone (98-new-games.md, section 5.2): the four-way WALK stick, or a swipe for one square; UNDO and RESTART in the right strip. */
import type { PhoneScheme } from '../phone/scheme';

export const PHONE: PhoneScheme = {
  game: 'clearTrail',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'four' }],
  right: [
    { kind: 'button', id: 'restart', label: 'RESTART', key: 'r' },
    { kind: 'button', id: 'undo', label: 'UNDO', key: 'u' },
  ],
  onGame: [{ gesture: 'swipe', does: 'one square that way' }],
  hint: 'WALK INTO THINGS TO PUSH THEM',
};
