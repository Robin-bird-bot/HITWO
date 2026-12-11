/**
 * Trail Map on a phone (60-phone-controls.md, section 8): its scheme,
 * beside the component (which calls `usePhoneInput(PHONE)`).
 */
import type { PhoneScheme } from '../phone/scheme';

/** Phone mode (60-phone-controls.md, section 8.6; words from 59-60-game-text.md). */
export const PHONE: PhoneScheme = {
  game: 'trailMap',
  right: [{ kind: 'toggle', id: 'tap', halves: ['TURN', 'TURN BACK'] }],
  onGame: [
    { gesture: 'tap', does: 'turn a tile (or turn it back)' },
    { gesture: 'hold', does: 'turn a tile back' },
  ],
  hint: 'TAP A TILE TO TURN IT · SET TURN BACK TO TURN IT THE OTHER WAY',
};
