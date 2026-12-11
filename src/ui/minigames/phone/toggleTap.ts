/**
 * The toggles of Minefield, Thin Ice and Trail Map on a phone
 * (60-phone-controls.md, section 8.6; mock-up phone-mines.png): the right
 * strip's toggle sets what a tap on the game does (MOW / BAG IT, STEP /
 * FLAG, TURN / TURN BACK). It springs back to the first half after [one]
 * tap (Claude's call), so a slip doesn't bag a whole row. A long-press does
 * the second half too, whatever the toggle says.
 */
import { BALANCE } from '../../../config/balance';
import type { PhoneInput } from './usePhoneInput';

export interface ToggleTap {
  /** What this tap does: 0 the first half (MOW), 1 the second (BAG IT). */
  does: 0 | 1;
  /** The toggle springs back to its first half now. */
  springBack: boolean;
  /** Taps on the second half so far, after this one. */
  taps: number;
}

/**
 * A tap on the game with the toggle lit at `lit` (0 or 1), after `taps`
 * taps on the second half already: what it does, and whether the toggle
 * springs back. A long-press does the second half and leaves the toggle.
 */
export function toggleTap(
  lit: number,
  taps: number,
  long = false,
  springAfter: number = BALANCE.phone.search.toggleTaps,
): ToggleTap {
  if (long) return { does: 1, springBack: false, taps };
  if (lit !== 1) return { does: 0, springBack: false, taps: 0 };
  const n = taps + 1;
  return n >= springAfter
    ? { does: 1, springBack: true, taps: 0 }
    : { does: 1, springBack: false, taps: n };
}

/**
 * Reads a toggle for one tap on the game and springs it back when it's time
 * (`taps` keeps the count between taps): 0 the first half, 1 the second.
 */
export function readToggleTap(
  phone: PhoneInput,
  id: string,
  taps: { current: number },
  long = false,
): 0 | 1 {
  const out = toggleTap(phone.toggle(id), taps.current, long);
  taps.current = out.taps;
  if (out.springBack) phone.takeToggle(id);
  return out.does;
}
