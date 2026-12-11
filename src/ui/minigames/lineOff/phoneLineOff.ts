/**
 * Line-Off on a phone (60-phone-controls.md, section 8): a swipe on the
 * game turns the line that way. Nothing in the strips; its hint names no
 * key (GameShell moves it to the left strip).
 */
import type { PhoneScheme } from '../phone/scheme';

export const LINE_OFF_PHONE: PhoneScheme = {
  game: 'lineOff',
  onGame: [{ gesture: 'swipe', does: 'turn that way' }],
};
