/**
 * The live camera (68-hike-lag-and-crashes.md, section 2): a small store
 * outside React. A pan, a pinch, the wheel and the zoom buttons move it at
 * once, and the map writes it straight to the page, at most once a frame;
 * the game screen's own camera (React state) hears of it only when the
 * gesture ends (or, for the wheel and the buttons, every
 * MAP_STYLE.camera.commitMs). What must follow the map while it moves (the
 * water, the weather, the night, the side rail, the wheel and the move
 * pop-up) listens to the store, so the game screen doesn't re-render every
 * frame of a pan.
 */
import { useLayoutEffect, useSyncExternalStore } from 'react';
import { STAGE_BOX, type StageBox } from '../stage/fitStage';
import { panBy, stageToWorld, zoomAt, type Bounds, type Camera, type Point } from './mapLayout';

export interface CameraStore {
  get(): Camera;
  /** Moves the camera; listeners hear only of a real change. */
  set(cam: Camera): void;
  subscribe(listener: () => void): () => void;
  /**
   * The camera to hand to React state now (a gesture's end), or null when
   * React state already has it. When it comes back through `sync`, it's
   * skipped: the store may have moved on since.
   */
  commit(): Camera | null;
  /** React state's camera after a render: the store takes it, unless it's a commit coming back. */
  sync(cam: Camera): void;
  /**
   * A gesture (a pan, a pinch, the wheel, a fling) starts or ends moving the
   * camera (74-stamps-daily-and-pass-and-play.md, section 5.2).
   */
  gesture(on: boolean): void;
  /** Is a gesture moving the camera, or did one end less than `ms` before `now`? */
  moving(now: number, ms: number): boolean;
  /** Hears each time a gesture starts or ends. */
  onGesture(listener: (on: boolean) => void): () => void;
}

export const sameCamera = (a: Camera, b: Camera): boolean =>
  a.x === b.x && a.y === b.y && a.zoom === b.zoom;

export function createCameraStore(
  initial: Camera,
  clock: () => number = () => performance.now(),
): CameraStore {
  let cam = initial;
  let gestureOn = false;
  let gestureEnd = -Infinity;
  const gestureListeners = new Set<(on: boolean) => void>();
  // The camera React state has, as far as the store knows, and a commit on its way back.
  let base = initial;
  let pending: Camera | null = null;
  const listeners = new Set<() => void>();
  const set = (next: Camera) => {
    if (sameCamera(next, cam)) return;
    cam = next;
    for (const l of [...listeners]) l();
  };
  return {
    get: () => cam,
    set,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    commit() {
      if (sameCamera(cam, base)) return null;
      base = cam;
      pending = cam;
      return cam;
    },
    sync(next) {
      const echo = !!pending && sameCamera(next, pending);
      pending = null;
      if (echo) return;
      base = next;
      set(next);
    },
    gesture(on) {
      if (on === gestureOn) return;
      gestureOn = on;
      if (!on) gestureEnd = clock();
      for (const l of [...gestureListeners]) l(on);
    },
    moving: (now, ms) => gestureOn || now - gestureEnd < ms,
    onGesture(listener) {
      gestureListeners.add(listener);
      return () => gestureListeners.delete(listener);
    },
  };
}

/**
 * Calls `fn` with the latest camera once per animation frame in which it
 * changed (several moves in one frame are one call). Returns the unsubscribe.
 */
export function onCameraFrame(store: CameraStore, fn: (cam: Camera) => void): () => void {
  let frame = 0;
  const off = store.subscribe(() => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      fn(store.get());
    });
  });
  return () => {
    off();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
}

/**
 * Where a canvas the size of the stage goes in the world so it covers the
 * whole stage for this camera (the water, the weather, the night). `box`:
 * the part of the stage it covers, in stage px (the map's box: the whole
 * window on the phone stage, 70-phone-hike.md, section 2).
 */
export function stageCover(
  cam: Camera,
  b?: Bounds,
  box: StageBox = STAGE_BOX,
): { left: number; top: number; width: number; height: number } {
  const at = stageToWorld(cam, { x: box.left, y: box.top }, b);
  return {
    left: at.x,
    top: at.y,
    width: (box.right - box.left) / cam.zoom,
    height: (box.bottom - box.top) / cam.zoom,
  };
}

/** The canvas's size in pixels for a cover of `box` (one pixel a stage pixel): 1600 × 1000 on the stage. */
export function coverSize(box: StageBox = STAGE_BOX): { width: number; height: number } {
  return {
    width: Math.max(1, Math.round(box.right - box.left)),
    height: Math.max(1, Math.round(box.bottom - box.top)),
  };
}

/** Puts an element where `stageCover` says, straight on the page. */
export function placeCover(el: HTMLElement | null, cam: Camera, b?: Bounds, box?: StageBox): void {
  if (!el) return;
  const c = stageCover(cam, b, box);
  el.style.left = `${c.left}px`;
  el.style.top = `${c.top}px`;
  el.style.width = `${c.width}px`;
  el.style.height = `${c.height}px`;
}

// ── The gestures' math: the map's pointer and wheel handlers move the store only through these. ──

/** A drag (one finger, the mouse, a wheel's scroll) of (dx, dy) stage pixels. */
export function panCamera(store: CameraStore, dx: number, dy: number, b: Bounds): void {
  store.set(panBy(store.get(), dx, dy, b));
}

/** A zoom by `factor` around a stage point (the wheel with ctrl, a trackpad pinch, the buttons). */
export function zoomCamera(store: CameraStore, factor: number, anchor: Point, b: Bounds): void {
  store.set(zoomAt(store.get(), factor, anchor, b));
}

/**
 * A step of a two-finger pinch, in stage pixels: zoom around the fingers'
 * middle, and pan with it (`pinchStep` in ui/touch, divided by the stage's scale).
 */
export function pinchCamera(
  store: CameraStore,
  step: { factor: number; at: Point; dx: number; dy: number },
  b: Bounds,
): void {
  store.set(panBy(zoomAt(store.get(), step.factor, step.at, b), step.dx, step.dy, b));
}

// ── React ──
// The game screen hands its store down as a prop (MapView, SideRail, MapControls, FollowCamera):
// not through context, since the Next Trail preview's own MapView sits inside the hike's tree.

/**
 * Keeps the store on the camera React state has (`committed`): the map calls
 * it before writing the store to the page, so a camera set by the game
 * screen (CENTRE, a new section, the wheel's fit) shows in the same frame.
 */
export function useSyncCamera(store: CameraStore, committed: Camera): void {
  const { x, y, zoom } = committed;
  useLayoutEffect(() => store.sync({ x, y, zoom }), [store, x, y, zoom]);
}

/** The live camera, re-rendering on every change: only for small components. */
export function useLiveCamera(store: CameraStore): Camera {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

/** The live zoom: re-renders on a zoom, not on a pan (the map tools' percent). */
export function useLiveZoom(store: CameraStore): number {
  const zoom = () => store.get().zoom;
  return useSyncExternalStore(store.subscribe, zoom, zoom);
}
