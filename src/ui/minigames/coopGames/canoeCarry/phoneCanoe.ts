/** Canoe Carry on a phone (89-co-op-games.md, section 10): the stick walks this player's end, and LIFT holds Space where there are logs. */
import type { PhoneScheme } from '../../phone/scheme';

export const CANOE_PHONE: PhoneScheme = {
  game: 'canoeCarry',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'eight' }],
  right: [],
  hint: 'STICK WALKS YOUR END OF THE CANOE',
};
export const LIFT_PHONE: PhoneScheme = {
  ...CANOE_PHONE,
  right: [{ kind: 'button', id: 'lift', label: 'LIFT', key: ' ', size: 'jump' }],
  hint: 'STICK WALKS YOUR END · LIFT TOGETHER AT A LOG',
};
