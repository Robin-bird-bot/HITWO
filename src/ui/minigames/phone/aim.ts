/**
 * AIM: TAP · STICK (63-phone-patch.md, section 11), for the throwing games:
 * Hailstorm, Ember Watch and Squirrel Theft. TAP is today's (tap where to
 * throw). STICK: the left strip's `AIM` stick moves an aim mark at up to
 * [180] scene units a second (the stick's leash and numbers apply), and the
 * right strip's tall `THROW` (Rafting's paddle size) throws where the mark
 * is. Hailstorm and Ember Watch keep throwing while THROW is held, as fast
 * as the game lets them; Squirrel Theft throws once per press (Wyatt, Dec
 * 11). The games' rules don't change.
 *
 * Plain functions in scene units; `useAimStick` runs them.
 */
import { BALANCE } from '../../../config/balance';
import type { ButtonControl, StickControl } from './scheme';

const A = BALANCE.phone.aim;

/** The switch's two picks ('' or anything else reads as TAP, the first). */
export type AimWay = 'tap' | 'stick';

export const aimWay = (choice: string): AimWay => (choice === 'stick' ? 'stick' : 'tap');

export interface AimPoint {
  x: number;
  y: number;
}

/** Where the mark may go (scene units). */
export interface AimBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** The left strip's stick and the right strip's button, with AIM: STICK (63-game-text.md). */
export const AIM_STICK: StickControl = { kind: 'stick', id: 'aim', label: 'AIM', when: 'stick' };
export const THROW_BUTTON: ButtonControl = {
  kind: 'button',
  id: 'throw',
  label: 'THROW',
  size: 'tall',
  when: 'stick',
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Keeps a point in the box. */
export const inBox = (p: AimPoint, box: AimBox): AimPoint => ({
  x: clamp(p.x, box.x0, box.x1),
  y: clamp(p.y, box.y0, box.y1),
});

/** STICK: the mark moves by the push times [180] scene units a second, and stays in its box. */
export function moveMark(
  from: AimPoint,
  stick: { x: number; y: number },
  dt: number,
  box: AimBox,
  speed: number = A.speed,
): AimPoint {
  if (!(dt > 0) || (!stick.x && !stick.y)) return from;
  return inBox({ x: from.x + stick.x * speed * dt, y: from.y + stick.y * speed * dt }, box);
}

/**
 * THROW: does this frame throw? While it's held, every frame when the game
 * keeps throwing (`repeat`: its own wait between throws decides when), or
 * only on the frame it's pressed.
 */
export function throwsNow(held: boolean, wasHeld: boolean, repeat: boolean): boolean {
  return held && (repeat || !wasHeld);
}
