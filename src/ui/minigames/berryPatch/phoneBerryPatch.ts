/**
 * Berry Patch on a phone (60-phone-controls.md, section 8): the WALK stick,
 * four ways like the keys (it holds the arrows, the bigger push wins), and
 * HONEY (it holds E).
 */
import type { PhoneScheme } from '../phone/scheme';

export const BERRY_PATCH_PHONE: PhoneScheme = {
  game: 'berryPatch',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'four' }],
  right: [{ kind: 'button', id: 'honey', label: 'HONEY', key: 'e' }],
  hint: 'STICK WALKS · ANY BERRY COUNTS FOR ITS COLOR · HONEY DROPS THE HONEY · STAND STILL IN TALL GRASS',
};

/** The way a stick's knob points for a maze way (0 up, 1 right, 2 down, 3 left). */
export const DIR_VECTOR: readonly { x: number; y: number }[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];
