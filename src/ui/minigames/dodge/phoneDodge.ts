/**
 * Dodge on a phone (60-phone-controls.md, section 8.3). The pop-up's switch
 * is MOVE: STICK / DRAG, STICK first.
 *
 * - STICK: the left stick moves the heart at its speed times the push.
 * - DRAG: anywhere on the game, the heart moves by as much as the finger,
 *   times [1.2], like a trackpad. It still has its top speed (as with the
 *   keys and the stick): what the finger has moved and the heart hasn't yet
 *   waits, up to [0.25 s] of walking, and lifting the finger leaves the
 *   heart where it is.
 */
import { BALANCE } from '../../../config/balance';
import type { Point } from '../../../minigames/dodge/logic';
import type { PhoneScheme, StickControl } from '../phone/scheme';

const PD = BALANCE.phone.dodge;

/** Dodge's MOVE stick (Play Together's test moves with it too, always shown there). */
export const MOVE_STICK: StickControl = { kind: 'stick', id: 'move', label: 'MOVE' };

export const PHONE: PhoneScheme = {
  game: 'dodge',
  left: [{ ...MOVE_STICK, when: 'stick' }],
  onGame: [{ gesture: 'drag', does: 'moves your heart, like a trackpad', when: 'drag' }],
};

const NONE: Point = { x: 0, y: 0 };

/** The finger moved `by` (scene units): what waits for the heart to walk, never more than `most`. */
export function addDrag(
  pending: Point,
  by: Point,
  most: number,
  gain: number = PD.dragGain,
): Point {
  const next = { x: pending.x + by.x * gain, y: pending.y + by.y * gain };
  const len = Math.hypot(next.x, next.y);
  return len > most ? { x: (next.x / len) * most, y: (next.y / len) * most } : next;
}

/**
 * This frame's input from what waits (a vector up to 1, as the stick's),
 * walking it at `speed` (scene units a second) for `dt` seconds, and what
 * is left after.
 */
export function dragInput(
  pending: Point,
  dt: number,
  speed: number,
): { input: Point; rest: Point } {
  const dist = Math.hypot(pending.x, pending.y);
  if (!(dt > 0) || !(speed > 0) || dist < 1e-6) return { input: NONE, rest: pending };
  const reach = speed * dt;
  const k = Math.min(1, dist / reach);
  const ux = pending.x / dist;
  const uy = pending.y / dist;
  const walked = k * reach;
  return {
    input: { x: ux * k, y: uy * k },
    rest: { x: pending.x - ux * walked, y: pending.y - uy * walked },
  };
}
