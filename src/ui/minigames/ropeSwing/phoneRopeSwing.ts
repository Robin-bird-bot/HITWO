/**
 * Rope Swing on a phone (60-phone-controls.md, sections 8 and 8.9): hold
 * anywhere on the game, or the strip's HOLD, to power up; let go to jump.
 */
import type { PhoneScheme } from '../phone/scheme';

export const ROPE_SWING_PHONE: PhoneScheme = {
  game: 'ropeSwing',
  right: [{ kind: 'button', id: 'hold', label: 'HOLD' }],
  onGame: [{ gesture: 'hold', does: 'power up; let go to jump' }],
  hint: 'HOLD TO POWER UP · LET GO TO JUMP',
};
