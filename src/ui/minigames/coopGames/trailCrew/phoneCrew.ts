/** Trail Crew on a phone (89-co-op-games.md, section 5.4): the WALK stick holds the arrows, USE holds Space and SWAP holds E. */
import type { PhoneScheme } from '../../phone/scheme';

export const CREW_PHONE: PhoneScheme = {
  game: 'trailCrew',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, mode: 'four' }],
  right: [
    { kind: 'button', id: 'swap', label: 'SWAP', key: 'e' },
    { kind: 'button', id: 'use', label: 'USE', size: 'jump', key: ' ' },
  ],
  hint: 'STICK WALKS · USE WORKS ON WHAT YOU FACE · SWAP TOOLS BY A STUMP',
};
