/**
 * The flashlights on a phone (60-phone-controls.md, section 8.1): Spooky
 * Ghost!, Find the Object (Dark and Dark + windy), Resource Memory's
 * flashlight and Safari at night. The pop-up's switch is LIGHT: FINGER /
 * STICK, FINGER first.
 *
 * - FINGER: while a finger is down, the light's middle sits [28] scene px
 *   above it and glides there ([0.06 s]), so the beam is never under the
 *   finger. Lifting leaves the light where it was. A quick tap on something
 *   inside the light picks it (the light then moves above that finger); a
 *   tap on the dark only moves the light.
 * - STICK: the right stick moves the light at the push times [140] scene px
 *   a second. A tap on something in the light picks it.
 * - Safari's light only moves left and right (`axis: 'x'`).
 *
 * Plain functions in scene units; `useFlashlight` runs them.
 */
import { BALANCE } from '../../../config/balance';

const L = BALANCE.phone.search.light;

export interface LightPoint {
  x: number;
  y: number;
}

/** Both ways, or only left and right (Safari). */
export type LightAxis = 'both' | 'x';

/** The switch's two picks. */
export type LightWay = 'finger' | 'stick';

/** The switch's pick for a flashlight ('' or anything else reads as FINGER, the first). */
export const lightWay = (choice: string): LightWay => (choice === 'stick' ? 'stick' : 'finger');

/** FINGER: where the light's middle goes for a finger here (left-right only: the finger's x, the light's own y). */
export function aboveFinger(
  finger: LightPoint,
  light: LightPoint,
  axis: LightAxis = 'both',
  above: number = L.abovePx,
): LightPoint {
  return axis === 'x' ? { x: finger.x, y: light.y } : { x: finger.x, y: finger.y - above };
}

/** How close counts as there (scene px): the glide ends. */
const THERE = 0.25;

/**
 * FINGER: the light glides toward where it's going, 95% of the way in
 * `sec`, and stops once it's there.
 */
export function glide(
  from: LightPoint,
  to: LightPoint,
  dt: number,
  sec: number = L.glideSec,
): LightPoint {
  if (!(dt > 0)) return from;
  const k = sec > 0 ? 1 - Math.pow(0.05, dt / sec) : 1;
  const next = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k };
  return Math.hypot(to.x - next.x, to.y - next.y) < THERE ? { ...to } : next;
}

/** STICK: the light moves by the push times `speed` scene px a second (only x for Safari). */
export function stickLight(
  from: LightPoint,
  stick: { x: number; y: number },
  dt: number,
  axis: LightAxis = 'both',
  speed: number = L.stickSpeed,
): LightPoint {
  if (!(dt > 0)) return from;
  return {
    x: from.x + stick.x * speed * dt,
    y: axis === 'x' ? from.y : from.y + stick.y * speed * dt,
  };
}

/** Is a point inside the light? (Safari's band: only its x counts.) */
export function inLight(
  p: LightPoint,
  light: LightPoint,
  radius: number,
  axis: LightAxis = 'both',
): boolean {
  return axis === 'x'
    ? Math.abs(p.x - light.x) <= radius
    : Math.hypot(p.x - light.x, p.y - light.y) <= radius;
}

/**
 * A quick tap on the game: what it does. FINGER picks what's under it when
 * that was inside the light as the finger came down (else it only moves
 * the light); STICK picks what's in the light (else nothing).
 */
export function lightTap(
  way: LightWay,
  at: LightPoint,
  light: LightPoint,
  radius: number,
  axis: LightAxis = 'both',
): 'pick' | 'move' | 'none' {
  if (inLight(at, light, radius, axis)) return 'pick';
  return way === 'finger' ? 'move' : 'none';
}
