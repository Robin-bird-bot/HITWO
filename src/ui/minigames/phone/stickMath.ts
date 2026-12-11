/**
 * The stick's math (60-phone-controls.md, section 6), as plain functions:
 * the finger's offset from the stick's middle becomes a vector (−1 to 1
 * each way) with a dead middle and an "all the way"; for games built on
 * keys, the vector becomes held arrow keys (eight ways, four ways, or left
 * and right only).
 */
import { BALANCE } from '../../../config/balance';

export interface StickVector {
  /** −1 (left) to 1 (right). */
  x: number;
  /** −1 (up) to 1 (down). */
  y: number;
  /** How far it's pushed, 0 to 1 (0 inside the dead middle). */
  push: number;
  /** Pushed all the way (running in the stations). */
  full: boolean;
}

export const STICK_STILL: StickVector = { x: 0, y: 0, push: 0, full: false };

type StickNumbers = Pick<typeof BALANCE.phone.stick, 'deadZone' | 'allTheWay' | 'keyAxis'>;

/**
 * The stick's output from the finger's offset (dx, dy) from its middle and
 * how far the finger can reach (`radius`, the same units). The middle
 * [12]% does nothing; past it the push starts again from 0, so a small push
 * still moves slowly. Past [90]% of the reach is all the way.
 */
export function stickVector(
  dx: number,
  dy: number,
  radius: number,
  S: StickNumbers = BALANCE.phone.stick,
): StickVector {
  const dist = Math.hypot(dx, dy);
  if (!(radius > 0) || !dist) return STICK_STILL;
  const raw = Math.min(1, dist / radius);
  if (raw <= S.deadZone) return STICK_STILL;
  const push = (raw - S.deadZone) / (1 - S.deadZone);
  return { x: (dx / dist) * push, y: (dy / dist) * push, push, full: raw >= S.allTheWay };
}

/** Where the knob sits: with the finger, never past `reach` from the middle. */
export function knobAt(dx: number, dy: number, reach: number): { x: number; y: number } {
  const dist = Math.hypot(dx, dy);
  const k = dist > reach && dist > 0 ? reach / dist : 1;
  return { x: dx * k, y: dy * k };
}

/**
 * How a game built on keys reads the stick: `eight` ways (an axis past
 * [0.4] holds its key), `four` (only the bigger axis: Berry Patch, Corral)
 * or `x` (left and right only: Trails, Pile Jump, Falling Rocks).
 */
export type StickMode = 'eight' | 'four' | 'x';

export interface HeldWays {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export function stickToKeys(
  v: { x: number; y: number },
  mode: StickMode = 'eight',
  S: StickNumbers = BALANCE.phone.stick,
): HeldWays {
  let { x, y } = v;
  if (mode === 'x') y = 0;
  if (mode === 'four') {
    if (Math.abs(x) >= Math.abs(y)) y = 0;
    else x = 0;
  }
  return { up: y < -S.keyAxis, down: y > S.keyAxis, left: x < -S.keyAxis, right: x > S.keyAxis };
}

/** The keys a stick holds for each way: the game's own key set. */
export interface WayKeys {
  up: string;
  down: string;
  left: string;
  right: string;
}

export const ARROW_KEYS: WayKeys = {
  up: 'ArrowUp',
  down: 'ArrowDown',
  left: 'ArrowLeft',
  right: 'ArrowRight',
};

/** The keys held now: each held way's key. */
export function heldKeys(ways: HeldWays, keys: WayKeys = ARROW_KEYS): string[] {
  return (['up', 'down', 'left', 'right'] as const).filter((w) => ways[w]).map((w) => keys[w]);
}

/** What changed between two sets of held keys: the keys to press, and the keys to let go. */
export function keyChanges(
  before: readonly string[],
  after: readonly string[],
): { down: string[]; up: string[] } {
  return {
    down: after.filter((k) => !before.includes(k)),
    up: before.filter((k) => !after.includes(k)),
  };
}

/** A key's `code`, for games that read it (KeyW, Space, ArrowUp). */
export function codeOf(key: string): string {
  if (key === ' ') return 'Space';
  if (/^[a-z]$/i.test(key)) return `Key${key.toUpperCase()}`;
  if (/^\d$/.test(key)) return `Digit${key}`;
  if (key === 'Shift') return 'ShiftLeft';
  return key;
}
