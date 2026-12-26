/** Water Filter on a phone (98-new-games.md, section 4.2): a tap lifts a canteen, another pours it; UNDO and RESTART in the right strip. */
import type { PhoneScheme } from '../phone/scheme';

export const PHONE: PhoneScheme = {
  game: 'waterFilter',
  right: [
    { kind: 'button', id: 'restart', label: 'RESTART', key: 'r' },
    { kind: 'button', id: 'undo', label: 'UNDO', key: 'u' },
  ],
  onGame: [{ gesture: 'tap', does: 'lift a canteen, then where it pours' }],
  hint: 'TAP A CANTEEN, THEN WHERE IT POURS',
};
