import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCameraStore } from './cameraStore';
import { glideCamera, glideStep } from './cameraGlide';

describe('glideCamera (70-phone-hike.md, sections 4 and 8)', () => {
  let frames: ((t: number) => void)[] = [];
  let now = 0;
  const tick = (ms = 16) => {
    now += ms;
    const run = frames;
    frames = [];
    for (const f of run) f(now);
  };
  beforeEach(() => {
    frames = [];
    now = 0;
    vi.stubGlobal('requestAnimationFrame', (f: (t: number) => void) => {
      frames.push(f);
      return frames.length;
    });
    vi.stubGlobal('cancelAnimationFrame', () => {
      frames = [];
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('lands on the target and calls onLand once', () => {
    const store = createCameraStore({ x: 0, y: 0, zoom: 1 });
    const land = vi.fn();
    glideCamera(store, { x: 100, y: 50, zoom: 1 }, 250, land);
    for (let i = 0; i < 30; i++) tick();
    expect(store.get()).toEqual({ x: 100, y: 50, zoom: 1 });
    expect(land).toHaveBeenCalledTimes(1);
  });

  it('gives way to a pan made during the glide', () => {
    const store = createCameraStore({ x: 0, y: 0, zoom: 1 });
    const land = vi.fn();
    glideCamera(store, { x: 100, y: 50, zoom: 1 }, 250, land);
    tick();
    tick();
    const panned = { x: -40, y: 7, zoom: 1 };
    store.set(panned);
    for (let i = 0; i < 30; i++) tick();
    expect(store.get()).toEqual(panned);
    expect(land).toHaveBeenCalledTimes(1);
  });

  it('a newer glide takes over, and the older one lands where it was', () => {
    const store = createCameraStore({ x: 0, y: 0, zoom: 1 });
    const [first, second] = [vi.fn(), vi.fn()];
    glideCamera(store, { x: 100, y: 50, zoom: 1 }, 250, first);
    glideCamera(store, { x: -60, y: 10, zoom: 1 }, 250, second);
    for (let i = 0; i < 40; i++) tick();
    expect(store.get()).toEqual({ x: -60, y: 10, zoom: 1 });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('stops where it got to when stopped, without onLand', () => {
    const store = createCameraStore({ x: 0, y: 0, zoom: 1 });
    const land = vi.fn();
    const stop = glideCamera(store, { x: 100, y: 0, zoom: 1 }, 250, land);
    tick();
    tick();
    stop();
    const at = store.get();
    for (let i = 0; i < 30; i++) tick();
    expect(store.get()).toBe(at);
    expect(land).not.toHaveBeenCalled();
  });

  it('eases out', () => {
    const a = { x: 0, y: 0, zoom: 1 };
    const b = { x: 100, y: 0, zoom: 1 };
    expect(glideStep(a, b, 0.5).x).toBeGreaterThan(50);
    expect(glideStep(a, b, 1)).toBe(b);
  });
});
