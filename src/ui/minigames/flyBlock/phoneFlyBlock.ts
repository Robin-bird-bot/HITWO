/**
 * Fly Block on a phone (60-phone-controls.md, section 8): ◀ and ▶ in the
 * strips (they hold A and D, so holding repeats); a swipe left or right on
 * the game moves one panel (right is clockwise, as D is). The swat (76,
 * section 8.2): SWAT under ◀ (Space), or a tap on the game.
 */
import type { Way } from '../phone';
import type { PhoneScheme } from '../phone/scheme';

export const FLY_BLOCK_PHONE: PhoneScheme = {
  game: 'flyBlock',
  left: [
    { kind: 'button', id: 'left', label: '◀\uFE0E', key: 'a' },
    { kind: 'button', id: 'swat', label: 'SWAT', key: ' ' },
  ],
  right: [{ kind: 'button', id: 'right', label: '▶\uFE0E', key: 'd' }],
  onGame: [
    { gesture: 'swipe', does: 'one panel that way' },
    { gesture: 'tap', does: 'swat' },
  ],
  hint: 'HOLD ◀\uFE0E OR ▶\uFE0E TO MOVE ROUND THE RING. TAP TO SWAT.',
};

/** A swipe's step: right is clockwise (1), left back (−1); up and down move nothing. */
export const swipeStep = (way: Way): 1 | -1 | 0 => (way === 'right' ? 1 : way === 'left' ? -1 : 0);
