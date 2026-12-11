/**
 * Sketchy Bridge on a phone (60-phone-controls.md, sections 8 and 8.9): hold
 * anywhere on the game, or the strip's HOLD; lifting is letting go. Its hint
 * names no key, so it keeps its words, moved to the left strip.
 */
import type { PhoneScheme } from '../phone/scheme';

export const SKETCHY_BRIDGE_PHONE: PhoneScheme = {
  game: 'sketchyBridge',
  right: [{ kind: 'button', id: 'hold', label: 'HOLD' }],
  onGame: [{ gesture: 'hold', does: 'raise the zone' }],
};
