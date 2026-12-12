/**
 * Leaf Raker on a phone. RAKE: DRAG · STICKS (64-touch-reworks.md, section
 * 8; mock-up `phone-leaf-drag.png`), DRAG first:
 *
 * - DRAG: no sticks. A finger on the lawn: the rake points from the hiker
 *   toward it, and the hiker walks to stand the rake's reach behind it, so
 *   the head ends up under it (`dragTo`, the logic's). Let go, they stop and
 *   the rake stays; a second finger does nothing.
 * - STICKS, today's (60-phone-controls.md, section 8): the WALK stick (it
 *   holds the arrows, eight ways) and the RAKE stick, which points the rake
 *   and leaves it where it was left. A drag on the game points it too.
 */
import { BALANCE } from '../../../config/balance';
import { pointerFor } from '../../../minigames/leafRaker/logic';
import type { PhoneScheme } from '../phone/scheme';

export const LEAF_RAKER_PHONE: PhoneScheme = {
  game: 'leafRaker',
  left: [{ kind: 'stick', id: 'walk', label: 'WALK', keys: true, when: 'sticks' }],
  right: [{ kind: 'stick', id: 'rake', label: 'RAKE', when: 'sticks' }],
  onGame: [
    { gesture: 'drag', does: 'rake the leaves there', when: 'drag' },
    { gesture: 'drag', does: 'point the rake', when: 'sticks' },
  ],
  hint: 'LEFT STICK WALKS · RIGHT STICK POINTS THE RAKE',
  hints: { drag: 'DRAG THE LEAVES WHERE THEY GO · YOUR RAKE FOLLOWS YOUR FINGER' },
};

/**
 * DRAG: which finger rakes. The first one down takes the rake; any other
 * finger does nothing until it lifts. Returns the finger raking after
 * `finger` comes down (`down`) or lifts (`up`), and whether it's that one.
 */
export function rakeFinger(
  raking: number | null,
  finger: number,
  change: 'down' | 'up',
): { raking: number | null; mine: boolean } {
  if (change === 'down')
    return raking === null ? { raking: finger, mine: true } : { raking, mine: false };
  return raking === finger ? { raking: null, mine: true } : { raking, mine: false };
}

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
