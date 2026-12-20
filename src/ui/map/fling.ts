/**
 * The fling (Wyatt, Dec 20; 74-stamps-daily-and-pass-and-play.md, section
 * 5.2): a quick one-finger touch pan coasts on after the finger lifts, its
 * speed capped (`BALANCE.phone.hike.fling`) and halving as it goes, and it
 * stops at the sheet's edge, under the slowest speed, or when something else
 * moves the camera (a new touch, CENTRE). Like the glide, it moves only the
 * live camera, with no React state; the screen hears of it when it ends.
 */
import { BALANCE } from '../../config/balance';
import { panCamera, type CameraStore } from './cameraStore';
import type { Bounds } from './mapLayout';

const F = BALANCE.phone.hike.fling;

/** Where the finger was (stage px), and when (ms, the frames' clock). */
export interface FlingSample {
  t: number;
  x: number;
  y: number;
}

/** A speed in stage px a second. */
export interface Velocity {
  x: number;
  y: number;
}

/** The moves worth keeping for a fling: the last [100] ms. */
export const recentSamples = (samples: readonly FlingSample[], now: number): FlingSample[] =>
  samples.filter((s) => now - s.t <= F.sampleMs);

/** At most [3000] stage px a second, in the same direction. */
export function capVelocity(v: Velocity): Velocity {
  const speed = Math.hypot(v.x, v.y);
  if (speed <= F.maxPxPerSec) return v;
  const k = F.maxPxPerSec / speed;
  return { x: v.x * k, y: v.y * k };
}

/**
 * The finger's speed as it lifts at `now`: its move over the last [100] ms,
 * up to the lift (so a finger that stopped before lifting is slow), capped.
 * Null when it's slower than [200] px a second: no fling.
 */
export function flingVelocity(samples: readonly FlingSample[], now: number): Velocity | null {
  const recent = recentSamples(samples, now);
  const first = recent[0];
  const last = recent[recent.length - 1];
  if (!first || !last || recent.length < 2) return null;
  const sec = (now - first.t) / 1000;
  if (!(sec > 0)) return null;
  const v = { x: (last.x - first.x) / sec, y: (last.y - first.y) / sec };
  if (Math.hypot(v.x, v.y) < F.minPxPerSec) return null;
  return capVelocity(v);
}

/** The speed `ms` later: it halves every [150] ms. */
export function flingDecay(v: Velocity, ms: number): Velocity {
  const k = 0.5 ** (Math.max(0, ms) / F.halfLifeMs);
  return { x: v.x * k, y: v.y * k };
}

/**
 * Coasts the store's camera from `v` (stage px a second; `scale` is the
 * map's stage px for one of the pan's, as the drag divides by it), then
 * calls `onEnd`: when it slows under [20] px a second, or when both
 * directions have reached the sheet's edge, or at once if something else
 * moved the camera. Returns a stop: the camera stays, and `onEnd` isn't called.
 */
export function flingCamera(
  store: CameraStore,
  v0: Velocity,
  scale: number,
  b: Bounds,
  onEnd: () => void,
): () => void {
  if (typeof requestAnimationFrame === 'undefined') {
    onEnd();
    return () => {};
  }
  let v = capVelocity(v0);
  // The camera this fling last put in the store: any other means someone else moved it.
  let mine = store.get();
  let last = -1;
  let frame = requestAnimationFrame(function step(now) {
    if (store.get() !== mine) {
      frame = 0;
      onEnd();
      return;
    }
    if (last >= 0) {
      const ms = now - last;
      const next = flingDecay(v, ms);
      // The average speed over the frame.
      const dx = (((v.x + next.x) / 2) * ms) / 1000;
      const dy = (((v.y + next.y) / 2) * ms) / 1000;
      const before = store.get();
      panCamera(store, dx / scale, dy / scale, b);
      const after = store.get();
      // A direction the sheet's edge held still stops there.
      v = { x: after.x === before.x ? 0 : next.x, y: after.y === before.y ? 0 : next.y };
      mine = after;
      if (Math.hypot(v.x, v.y) < F.stopPxPerSec) {
        frame = 0;
        onEnd();
        return;
      }
    }
    last = now;
    frame = requestAnimationFrame(step);
  });
  return () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
}
