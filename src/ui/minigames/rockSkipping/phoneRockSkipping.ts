/**
 * Rock Skipping on a phone (60-phone-controls.md, section 8.5): each ring
 * shows its arrow, the way the keys do, and a swipe that way, anywhere,
 * skips. A wrong way sinks the stone, as a wrong key does. The one-button
 * SKIP is gone.
 */
import type { Way } from '../phone';
import type { PhoneScheme } from '../phone/scheme';

export const ROCK_SKIPPING_PHONE: PhoneScheme = {
  game: 'rockSkipping',
  onGame: [{ gesture: 'swipe', does: 'the arrow’s way skips' }],
  hint: "SWIPE THE ARROW'S WAY BEFORE EACH RING CLOSES",
};

const ARROW_OF: Readonly<Partial<Record<Way, string>>> = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
};

/** A swipe as the arrow key it stands for (four ways only). */
export const swipeKey = (way: Way): string | null => ARROW_OF[way] ?? null;
