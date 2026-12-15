/**
 * The live camera (68-hike-lag-and-crashes.md, section 2): the store a pan
 * moves without rendering the game screen, the hand-over to React state at a
 * gesture's end, and the gestures' math.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { STAGE_HEIGHT, STAGE_WIDTH } from '../stage/fitStage';
import {
  createCameraStore,
  onCameraFrame,
  panCamera,
  pinchCamera,
  stageCover,
  zoomCamera,
} from './cameraStore';
import { panBy, worldToStage, zoomAt, type Bounds } from './mapLayout';

const bounds: Bounds = {
  minX: 0,
  minY: 0,
  maxX: 4000,
  maxY: 3000,
  minZoom: 0.5,
  maxZoom: 3,
  edgePx: 80,
};
const start = { x: 2000, y: 1500, zoom: 1 };

describe('the camera store', () => {
  it('tells its listeners of a real change only', () => {
    const store = createCameraStore(start);
    const heard = vi.fn();
    const off = store.subscribe(heard);
    store.set({ ...start });
    expect(heard).not.toHaveBeenCalled();
    store.set({ ...start, x: 2010 });
    expect(heard).toHaveBeenCalledTimes(1);
    expect(store.get()).toEqual({ ...start, x: 2010 });
    off();
    store.set(start);
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('hands React state the camera once a gesture ends, and nothing when it never moved', () => {
    const store = createCameraStore(start);
    expect(store.commit()).toBeNull();
    panCamera(store, 30, 0, bounds);
    const cam = store.commit();
    expect(cam).toEqual(store.get());
    // Already handed over: nothing new.
    expect(store.commit()).toBeNull();
  });

  it('a commit coming back through React doesn’t pull back a map that moved on', () => {
    const store = createCameraStore(start);
    panCamera(store, 30, 0, bounds);
    const cam = store.commit()!;
    // A new drag starts before React renders the commit…
    panCamera(store, 50, 0, bounds);
    const moved = store.get();
    // …and the render hands the committed camera back: skipped.
    store.sync(cam);
    expect(store.get()).toEqual(moved);
  });

  it('a camera the screen picks (CENTRE, a new section) moves the store', () => {
    const store = createCameraStore(start);
    const heard = vi.fn();
    store.subscribe(heard);
    store.sync({ x: 900, y: 800, zoom: 1.25 });
    expect(store.get()).toEqual({ x: 900, y: 800, zoom: 1.25 });
    expect(heard).toHaveBeenCalledTimes(1);
    // React state has it now: a gesture's end with no move hands nothing over.
    expect(store.commit()).toBeNull();
  });

  it('the gestures do the map’s own math, inside the bounds', () => {
    const store = createCameraStore(start);
    panCamera(store, 120, -40, bounds);
    expect(store.get()).toEqual(panBy(start, 120, -40, bounds));
    const before = store.get();
    zoomCamera(store, 1.25, { x: 700, y: 400 }, bounds);
    expect(store.get()).toEqual(zoomAt(before, 1.25, { x: 700, y: 400 }, bounds));
    const mid = store.get();
    pinchCamera(store, { factor: 1.5, at: { x: 800, y: 500 }, dx: 10, dy: 20 }, bounds);
    expect(store.get()).toEqual(
      panBy(zoomAt(mid, 1.5, { x: 800, y: 500 }, bounds), 10, 20, bounds),
    );
    // Phone mode's furthest zoom holds.
    for (let i = 0; i < 20; i++) zoomCamera(store, 1.25, { x: 768, y: 500 }, bounds);
    expect(store.get().zoom).toBe(3);
  });
});

describe('following the map', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('hears of the camera once a frame, however many moves it took', () => {
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => frames.push(fn));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    const store = createCameraStore(start);
    const seen = vi.fn();
    const off = onCameraFrame(store, seen);
    for (let i = 1; i <= 5; i++) panCamera(store, 10, 0, bounds);
    expect(frames).toHaveLength(1);
    frames.shift()!(0);
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen).toHaveBeenLastCalledWith(store.get());
    off();
    panCamera(store, 10, 0, bounds);
    expect(frames).toHaveLength(0);
  });

  it('a canvas the size of the stage covers the whole stage for the camera', () => {
    for (const cam of [start, { x: 1234, y: 987, zoom: 0.75 }, { x: 3000, y: 400, zoom: 2.5 }]) {
      const c = stageCover(cam, bounds);
      const topLeft = worldToStage(cam, { x: c.left, y: c.top }, bounds);
      const bottomRight = worldToStage(cam, { x: c.left + c.width, y: c.top + c.height }, bounds);
      expect(topLeft.x).toBeCloseTo(0, 6);
      expect(topLeft.y).toBeCloseTo(0, 6);
      expect(bottomRight.x).toBeCloseTo(STAGE_WIDTH, 6);
      expect(bottomRight.y).toBeCloseTo(STAGE_HEIGHT, 6);
    }
  });
});
