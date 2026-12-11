/**
 * How are you playing?'s halves (62-posters-covers-and-colors.md, section
 * 3): their words (61-62-game-text.md, "How are you playing?"), their pixel
 * icons, and what a key does on the screen. `DevicePick` draws them.
 */
import type { Device } from '../app/device';
import { LAPTOP_PIXELS, PHONE_PIXELS } from './deviceIcons';

/** The two halves, in order (61-62-game-text.md, "How are you playing?"). */
export const PICK_CHOICES: readonly {
  id: Device;
  name: string;
  sub: string;
  /** What a screen reader says for the half. */
  label: string;
  pixels: readonly string[];
}[] = [
  {
    id: 'computer',
    name: 'COMPUTER',
    sub: 'MOUSE AND KEYBOARD',
    label: 'Computer: mouse and keyboard',
    pixels: LAPTOP_PIXELS,
  },
  {
    id: 'phone',
    name: 'PHONE',
    sub: 'TOUCH, HELD SIDEWAYS',
    label: 'Phone: touch, held sideways',
    pixels: PHONE_PIXELS,
  },
];

/** The line along the bottom, for both devices (none is picked yet). */
export const PICK_FOOT = 'CLICK OR TAP A SIDE · YOU CAN SWITCH ANY TIME IN SETTINGS';

/**
 * What a key does here: an arrow lights a half (left or up the computer's,
 * right or down the phone's), Enter or Space picks the last pick unless a
 * half has the focus (the button takes its own key), anything else nothing.
 */
export function pickKey(
  key: string,
  last: Device | null,
  onHalf: boolean,
): { light: Device } | { pick: Device } | null {
  if (key === 'ArrowLeft' || key === 'ArrowUp') return { light: 'computer' };
  if (key === 'ArrowRight' || key === 'ArrowDown') return { light: 'phone' };
  if ((key === 'Enter' || key === ' ') && !onHalf && last) return { pick: last };
  return null;
}
