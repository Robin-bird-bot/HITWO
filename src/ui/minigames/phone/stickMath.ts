/**
 * The stick's math (60-phone-controls.md, section 6), as plain functions:
 * the finger's offset from the stick's middle becomes a vector (−1 to 1
 * each way) with a dead middle and an "all the way"; for games built on
 * keys, the vector becomes held arrow keys (eight ways, four ways, or left
 * and right only).
 *
 * The smoother stick (63-phone-patch.md, section 9): past its reach the
 * stick's middle follows the finger on a leash (`leash`), the dead middle is
 * [8]%, and four-way games hold a way past [0.25] and change it only once
 * the thumb is [10°] past the diagonal (`fourWay`).
 */
import { BALANCE } from '../../../config/balance';
import type { Way4 } from './gestures';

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

type StickNumbers = Pick<
  typeof BALANCE.phone.stick,
  'deadZone' | 'allTheWay' | 'keyAxis' | 'keyAxisFour' | 'turnDeg'
>;

/**
 * The stick's output from the finger's offset (dx, dy) from its middle and
 * how far the finger can reach (`radius`, the same units). The middle
 * [8]% does nothing; past it the push starts again from 0, so a small push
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

/**
 * The leash (63-phone-patch.md, section 9.1): when the finger goes past the
 * stick's reach (`radius`, as `stickVector` takes it), the stick's middle
 * follows it, staying one reach behind the finger. So turning round needs
 * only a short slide back, not a trip across the ring. Within the reach the
 * middle stays put; when the finger lifts, the stick puts it back home.
 */
export function leash(
  middle: { x: number; y: number },
  finger: { x: number; y: number },
  radius: number,
): { x: number; y: number } {
  const dx = finger.x - middle.x;
  const dy = finger.y - middle.y;
  const dist = Math.hypot(dx, dy);
  if (!(radius > 0) || dist <= radius) return middle;
  const k = (dist - radius) / dist;
  return { x: middle.x + dx * k, y: middle.y + dy * k };
}

/** Where the knob sits: with the finger, never past `reach` from the middle. */
export function knobAt(dx: number, dy: number, reach: number): { x: number; y: number } {
  const dist = Math.hypot(dx, dy);
  const k = dist > reach && dist > 0 ? reach / dist : 1;
  return { x: dx * k, y: dy * k };
}

/**
 * How a game built on keys reads the stick: `eight` ways (an axis past
 * [0.4] holds its key), `four` (only the bigger axis, past [0.25], with
 * `fourWay`'s no-flicker rule: Berry Patch, Corral) or `x` (left and right
 * only, past [0.4]: Trails, Pile Jump, Falling Rocks).
 */
export type StickMode = 'eight' | 'four' | 'x';

export interface HeldWays {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export const NO_WAYS: HeldWays = { up: false, down: false, left: false, right: false };

/** The one way a four-way stick holds, if any. */
export function wayHeld(ways: HeldWays): Way4 | null {
  return (['up', 'down', 'left', 'right'] as const).find((w) => ways[w]) ?? null;
}

/** Each way's direction on the screen (y grows down). */
const UNIT: Readonly<Record<Way4, { x: number; y: number }>> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

/**
 * A four-way stick (63-phone-patch.md, sections 9.2 and 9.3): once the
 * bigger axis passes [0.25] it holds the nearest way. The way held (`was`)
 * changes only when the thumb is more than [10°] past the diagonal into the
 * new way, so a thumb near a diagonal doesn't flicker between two.
 */
export function fourWay(
  v: { x: number; y: number },
  was: Way4 | null = null,
  S: StickNumbers = BALANCE.phone.stick,
): Way4 | null {
  const ax = Math.abs(v.x);
  const ay = Math.abs(v.y);
  if (Math.max(ax, ay) <= S.keyAxisFour) return null;
  const nearest: Way4 = ax >= ay ? (v.x < 0 ? 'left' : 'right') : v.y < 0 ? 'up' : 'down';
  if (!was || was === nearest) return nearest;
  // How far the thumb points from the way held (degrees): the diagonal is 45.
  const u = UNIT[was];
  const cos = Math.max(-1, Math.min(1, (v.x * u.x + v.y * u.y) / Math.hypot(v.x, v.y)));
  const off = (Math.acos(cos) * 180) / Math.PI;
  return off > 45 + S.turnDeg ? nearest : was;
}

export function stickToKeys(
  v: { x: number; y: number },
  mode: StickMode = 'eight',
  S: StickNumbers = BALANCE.phone.stick,
  /** Four ways: the way held until now (no flicker near a diagonal). */
  was: HeldWays = NO_WAYS,
): HeldWays {
  if (mode === 'four') {
    const way = fourWay(v, wayHeld(was), S);
    return way ? { ...NO_WAYS, [way]: true } : NO_WAYS;
  }
  const { x } = v;
  const y = mode === 'x' ? 0 : v.y;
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
