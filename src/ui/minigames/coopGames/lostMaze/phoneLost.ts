/** Lost in the Maze on a phone (89-co-op-games.md, section 7.3): the WALK stick holds the arrows, and HOLLER holds Space. */
import type { PhoneScheme } from '../../phone/scheme';

export const LOST_PHONE: PhoneScheme = {
  game: 'lostMaze',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'four' }],
  right: [{ kind: 'button', id: 'holler', label: 'HOLLER', key: ' ', size: 'jump' }],
  hint: 'STICK WALKS · HOLLER SHOWS THE OTHERS WHERE YOU ARE',
};
