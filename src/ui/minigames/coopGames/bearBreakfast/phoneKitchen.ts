/** Bear Breakfast on a phone (98-new-games.md, section 7.7): the WALK stick holds the arrows, GRAB is E, and USE holds Space. */
import type { PhoneScheme } from '../../phone/scheme';

export const KITCHEN_PHONE: PhoneScheme = {
  game: 'bearBreakfast',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'four' }],
  right: [
    { kind: 'button', id: 'use', label: 'USE', key: ' ' },
    { kind: 'button', id: 'grab', label: 'GRAB', size: 'jump', key: 'e' },
  ],
  hint: 'STICK WALKS · GRAB PICKS UP AND PUTS DOWN · HOLD USE TO CHOP OR WASH',
};
