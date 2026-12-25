/** Build-a-Tent on a phone (89-co-op-games.md, section 4.6): the WALK stick holds the arrows, DROP holds E, and a finger on the game points the flashlight. */
import type { PhoneScheme } from '../../phone/scheme';

export const TENT_PHONE: PhoneScheme = {
  game: 'buildTent',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'four' }],
  right: [{ kind: 'button', id: 'drop', label: 'DROP', key: 'e' }],
  onGame: [{ gesture: 'drag', does: 'point the flashlight' }],
  hint: 'STICK WALKS · DROP PUTS IT DOWN OR HANDS IT OVER · FINGER ON THE MAZE POINTS THE FLASHLIGHT',
};
