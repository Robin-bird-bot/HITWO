/**
 * Coastal Cliff on a phone (60-phone-controls.md, section 8): ◀ RUN in the
 * left strip, RUN ▶ in the right with JUMP above it. They press A, D and
 * Space, so the run and the jump are the keys' own.
 */
import type { PhoneScheme } from '../phone/scheme';

export const COASTAL_CLIFF_PHONE: PhoneScheme = {
  game: 'coastalCliff',
  left: [{ kind: 'button', id: 'left', label: '◀\uFE0E RUN', key: 'a' }],
  right: [
    { kind: 'button', id: 'jump', label: 'JUMP', size: 'jump', key: ' ' },
    { kind: 'button', id: 'right', label: 'RUN ▶\uFE0E', key: 'd' },
  ],
  hint: 'TAP ◀\uFE0E AND ▶\uFE0E IN TURN TO RUN · JUMP BEFORE THE EDGE',
};
