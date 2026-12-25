/** Map & Compass on a phone (89-co-op-games.md, section 8.3): a walker's stick holds the arrows. A map reader has nothing to press. */
import type { PhoneScheme } from '../../phone/scheme';

export const MAP_PHONE: PhoneScheme = {
  game: 'mapCompass',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'eight' }],
  right: [],
  hint: 'STICK WALKS · SAY WHAT YOU SEE',
};
export const READ_PHONE: PhoneScheme = {
  ...MAP_PHONE,
  left: [],
  hint: 'YOU HAVE THE MAP · TELL THEM THE WAY',
};
