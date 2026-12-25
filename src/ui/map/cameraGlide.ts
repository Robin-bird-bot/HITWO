/**
 * A glide of the live camera (68-hike-lag-and-crashes.md, section 2;
 * 70-phone-hike.md, section 4): the store moves every frame, with no React
 * state, and the screen hears of the camera once, when it lands.
 */
import type { CameraStore } from './cameraStore';
import type { Camera } from './mapLayout';

/** Ease-out cubic: quick to start, gentle to land. */
const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/** The camera `t` (0 to 1) of the way along a glide. */
export function glideStep(from: Camera, to: Camera, t: number): Camera {
  if (t >= 1) return to;
  const k = easeOut(Math.max(0, t));
  return {
    x: from.x + (to.x - from.x) * k,
    y: from.y + (to.y - from.y) * k,
    zoom: from.zoom + (to.zoom - from.zoom) * k,
  };
}

/** The newest glide of each camera: an older one gives way to it. */
const newest = new WeakMap<CameraStore, object>();

/**
 * Glides the store's camera to `to` over `ms` (at once when `ms` is 0, or
 * under reduced motion), then calls `onLand`. If something else moves the
 * camera meanwhile (a pan or pinch, CENTRE, a newer glide), the glide gives way there and
 * `onLand` is called at once. Returns a stop: the camera stays where it got
 * to, and `onLand` isn't called.
 */
export function glideCamera(
  store: CameraStore,
  to: Camera,
  ms: number,
  onLand: () => void,
): () => void {
  if (ms <= 0 || typeof requestAnimationFrame === 'undefined') {
    store.set(to);
    onLand();
    return () => {};
  }
  const me = {};
  newest.set(store, me);
  let from = store.get();
  // The camera this glide last put in the store: any other means someone else moved it.
  let mine = from;
  let start = -1;
  let frame = requestAnimationFrame(function step(now) {
    // It sets off from wherever the camera is by then, which an older glide may have moved.
    if (start < 0) mine = from = store.get();
    if (newest.get(store) !== me || store.get() !== mine) {
      frame = 0;
      onLand();
      return;
    }
    if (start < 0) start = now;
    const t = (now - start) / ms;
    store.set(glideStep(from, to, t));
    mine = store.get();
    if (t >= 1) {
      frame = 0;
      onLand();
      return;
    }
    frame = requestAnimationFrame(step);
  });
  return () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
}
