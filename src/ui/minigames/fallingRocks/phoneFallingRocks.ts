/**
 * Falling Rocks on a phone (60-phone-controls.md, section 8): the WALK
 * stick, left and right only (it holds → and ←: walk and back up). The game
 * itself takes no finger. Its hint names no key, so it keeps its words,
 * moved to the left strip.
 */
import type { PhoneScheme } from '../phone/scheme';

export const FALLING_ROCKS_PHONE: PhoneScheme = {
  game: 'fallingRocks',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'x' }],
};
