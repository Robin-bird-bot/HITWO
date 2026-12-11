/**
 * Coastal Cliff on a phone (60-phone-controls.md, section 8): ◀ RUN in the
 * left strip, RUN ▶ in the right with JUMP above it. They press A, D and
 * Space, so the run and the jump are the keys' own.
 */
import type { PhoneScheme } from '../phone/scheme';

export const COASTAL_CLIFF_PHONE: PhoneScheme = {
  game: 'coastalCliff',
  left: [{ kind: 'button', id: 'left', label: '◀ RUN', key: 'a' }],
  right: [
    { kind: 'button', id: 'jump', label: 'JUMP', size: 'jump', key: ' ' },
    { kind: 'button', id: 'right', label: 'RUN ▶', key: 'd' },
  ],
  hint: 'TAP ◀ AND ▶ IN TURN TO RUN · JUMP BEFORE THE EDGE',
};
