/**
 * Hailstorm on a phone (60-phone-controls.md, sections 8 and 8.7): a tap
 * aims and throws at once. The hiker turns to the tap and the aim line
 * flashes there [0.2 s], then the snowball flies. Nothing in the strips.
 */
import { BALANCE } from '../../../config/balance';
import type { PhoneScheme } from '../phone/scheme';

export const HAILSTORM_PHONE: PhoneScheme = {
  game: 'hailstorm',
  onGame: [{ gesture: 'tap', does: 'turn and throw there' }],
  hint: 'TAP TO THROW A SNOWBALL THERE',
};

/** Is the aim line flashing (a tap's throw `at` game seconds, now `time`)? */
export function aimFlashing(
  at: number | null,
  time: number,
  sec: number = BALANCE.phone.move.hailstorm.flashSec,
): boolean {
  return at !== null && time >= at && time - at < sec;
}
