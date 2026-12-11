/**
 * Corral on a phone (60-phone-controls.md, section 8): the WALK stick, four
 * ways like the keys (it holds the arrows, the bigger push wins). The game
 * itself takes no finger.
 */
import type { PhoneScheme } from '../phone/scheme';

export const CORRAL_PHONE: PhoneScheme = {
  game: 'corral',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'four' }],
  hint: 'STICK WALKS THE FENCE · STEP OFF TO LAY ROPE',
};
