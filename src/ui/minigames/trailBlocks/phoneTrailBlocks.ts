/**
 * Trail Blocks on a phone, all four (60-phone-controls.md, section 8): TAP
 * in the right strip (it's Space, so the Rockslide's hold works too), or a
 * tap anywhere on the game.
 */
import type { PhoneScheme } from '../phone/scheme';

export const TRAIL_BLOCKS_PHONE: PhoneScheme = {
  game: 'trailBlocks',
  right: [{ kind: 'button', id: 'tap', label: 'TAP', key: ' ' }],
  onGame: [{ gesture: 'tap', does: 'swing (hold for the Rockslide)' }],
};
