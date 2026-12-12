/**
 * The demo marks' plain parts (64-touch-reworks.md, section 13): a walking
 * game's way as a swipe's, and a swipe arrow's line and head, in scene
 * units. DemoMarks.tsx draws them.
 */
import { BALANCE } from '../../../config/balance';
import type { DemoMark } from './store';
import type { Way } from './gestures';

const D = BALANCE.phone.touch.demo;

/** A walking game's way (0 up, 1 right, 2 down, 3 left: Berry Patch's and Corral's) as a swipe's. */
export const DIR_WAY: readonly Way[] = ['up', 'right', 'down', 'left'];

/** A way as a unit step on the screen (y grows down). */
export function wayVector(way: Way): { x: number; y: number } {
  const x = way.includes('left') ? -1 : way.includes('right') ? 1 : 0;
  const y = way.startsWith('up') ? -1 : way.startsWith('down') ? 1 : 0;
  const k = Math.hypot(x, y) || 1;
  return { x: x / k, y: y / k };
}

/** A swipe arrow from where the finger lands: the line's end and its head's two barbs (scene units). */
export function arrowOf(mark: Extract<DemoMark, { kind: 'swipe' }>, length: number = D.arrow) {
  const v = wayVector(mark.way);
  const end = { x: mark.x + v.x * length, y: mark.y + v.y * length };
  const barb = length * 0.35;
  // The head's barbs: back along the line, turned 35° each side.
  const back = (turn: number) => {
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    return { x: end.x - barb * (v.x * c - v.y * s), y: end.y - barb * (v.x * s + v.y * c) };
  };
  return { end, left: back(0.6), right: back(-0.6) };
}
