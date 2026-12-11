/**
 * Pile Jump and Cliff Dive on a phone (60-phone-controls.md, section 8): the
 * STEER stick, left and right only (it holds ← and →). One scheme serves
 * both skins (one id, `pileJump`); the hint is the skin's.
 */
import type { PhoneScheme } from '../phone/scheme';

export const PILE_JUMP_PHONE: PhoneScheme = {
  game: 'pileJump',
  left: [{ kind: 'stick', id: 'steer', label: 'STEER', keys: true, mode: 'x' }],
};
