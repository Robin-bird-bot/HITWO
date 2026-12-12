/**
 * Pile Jump and Cliff Dive on a phone (60-phone-controls.md, section 8): the
 * STEER stick, left and right only (it holds ← and →). One scheme serves
 * both skins (one id, `pileJump`); the hint is the skin's.
 *
 * STEER: BUTTONS · STICK (63-phone-patch.md, section 12): BUTTONS, the
 * default on a phone, puts a tall `◀ STEER` in the left strip (it holds ←)
 * and `STEER ▶` in the right (it holds →), exactly like Rafting's paddles.
 * STICK is the stick above. Cliff Dive is a skin of this game, so the one
 * switch covers both.
 */
import type { PhoneScheme } from '../phone/scheme';

export const PILE_JUMP_PHONE: PhoneScheme = {
  game: 'pileJump',
  left: [
    {
      kind: 'button',
      id: 'steerLeft',
      label: '◀\uFE0E STEER',
      size: 'tall',
      key: 'ArrowLeft',
      when: 'buttons',
    },
    { kind: 'stick', id: 'steer', label: 'STEER', keys: true, mode: 'x', when: 'stick' },
  ],
  right: [
    {
      kind: 'button',
      id: 'steerRight',
      label: 'STEER ▶\uFE0E',
      size: 'tall',
      key: 'ArrowRight',
      when: 'buttons',
    },
  ],
  hints: { buttons: 'HOLD A SIDE TO STEER' },
};
