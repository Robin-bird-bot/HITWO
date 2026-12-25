/** Cover Me! on a phone (89-co-op-games.md, section 11): a picker's stick walks, and a slingshot fires where the game's tapped. */
import type { PhoneScheme } from '../../phone/scheme';

export const PICK_PHONE: PhoneScheme = {
  game: 'coverMe',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'eight' }],
  right: [],
  hint: 'STICK WALKS · STAND STILL BY A BUSH TO PICK',
};
export const SHOOT_PHONE: PhoneScheme = {
  ...PICK_PHONE,
  left: [],
  onGame: [{ gesture: 'tap', does: 'fire a pinecone there' }],
  hint: 'TAP AHEAD OF A WASP TO FIRE',
};
