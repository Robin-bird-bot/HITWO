/**
 * Leaf Raker on a phone (60-phone-controls.md, section 8): the WALK stick
 * (it holds the arrows, eight ways) and the RAKE stick, which points the
 * rake and leaves it where it was left. A drag on the game points it too.
 */
import { BALANCE } from '../../../config/balance';
import { pointerFor } from '../../../minigames/leafRaker/logic';
import type { PhoneScheme } from '../phone/scheme';

export const LEAF_RAKER_PHONE: PhoneScheme = {
  game: 'leafRaker',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true }],
  right: [{ kind: 'stick', id: 'rake', label: 'RAKE' }],
  onGame: [{ gesture: 'drag', does: 'point the rake' }],
  hint: 'LEFT STICK WALKS · RIGHT STICK POINTS THE RAKE',
};

/**
 * Where the RAKE stick points the rake: a pointer [60] scene units from the
 * screen's middle, its way; null while the stick is let go (the rake stays
 * where it was left).
 */
export function rakePointer(
  v: { x: number; y: number; push: number },
  far: number = BALANCE.phone.move.leafRaker.rakeFar,
): { x: number; y: number } | null {
  if (!(v.push > 0)) return null;
  return pointerFor(Math.atan2(v.y, v.x), far);
}
