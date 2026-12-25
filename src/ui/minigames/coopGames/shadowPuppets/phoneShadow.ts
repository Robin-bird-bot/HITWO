/** Shadow Puppets on a phone (89-co-op-games.md, section 9.3): its hand shapes are tapped on the game itself. */
import type { PhoneScheme } from '../../phone/scheme';

export const SHADOW_PHONE: PhoneScheme = {
  game: 'shadowPuppets',
  left: [],
  right: [],
  onGame: [{ gesture: 'tap', does: 'hold a hand that way' }],
  hint: 'TAP A SHAPE FOR EACH HAND',
};
