/**
 * The fling (Wyatt, Dec 20; 74-stamps-daily-and-pass-and-play.md, section
 * 5.2): a quick touch pan coasts, capped at [3000] stage px a second, slowing
 * as it goes, and stopping at the sheet's edge or for a new touch.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../../config/balance';
import { createCameraStore } from './cameraStore';
import { capVelocity, flingCamera, flingDecay, flingVelocity, type FlingSample } from './fling';
import type { Bounds } from './mapLayout';
import mapView from './MapView.tsx?raw';
import mapCss from './MapView.module.css?raw';
import water from './water/MapWater.tsx?raw';

const F = BALANCE.phone.hike.fling;
/** Room enough that nothing clamps (the clamp lets the view reach the sheet's edge). */
const WIDE: Bounds = { minX: -100_000, minY: -100_000, maxX: 100_000, maxY: 100_000 };

/** A finger moving at (vx, vy) px a second, a sample every 16 ms, up to `until`. */
const moving = (vx: number, vy: number, until = 200): FlingSample[] =>
  Array.from({ length: Math.floor(until / 16) + 1 }, (_, i) => ({
    t: i * 16,
    x: (vx * i * 16) / 1000,
    y: (vy * i * 16) / 1000,
  }));

describe('the fling’s speed', () => {
  it('reads the last [100] ms of the move', () => {
    const s = moving(1200, -600);
    const v = flingVelocity(s, s[s.length - 1]!.t)!;
    expect(v.x).toBeCloseTo(1200, 0);
    expect(v.y).toBeCloseTo(-600, 0);
  });

  it('never more than [3000] px a second, in the same direction', () => {
    const s = moving(9000, 4000);
    const v = flingVelocity(s, s[s.length - 1]!.t)!;
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(F.maxPxPerSec, 6);
    expect(v.y / v.x).toBeCloseTo(4000 / 9000, 6);
    expect(capVelocity({ x: 100, y: 0 })).toEqual({ x: 100, y: 0 });
  });

  it('a slow lift, or a finger that stopped before lifting, doesn’t fling', () => {
    const slow = moving(100, 50);
    expect(flingVelocity(slow, slow[slow.length - 1]!.t)).toBeNull();
    const fast = moving(1500, 0);
    // Held still for longer than the samples last.
    expect(flingVelocity(fast, fast[fast.length - 1]!.t + F.sampleMs + 1)).toBeNull();
    expect(flingVelocity([], 0)).toBeNull();
  });

  it('halves every [150] ms', () => {
    const v = flingDecay({ x: 1000, y: -400 }, F.halfLifeMs);
    expect(v.x).toBeCloseTo(500, 6);
    expect(v.y).toBeCloseTo(-200, 6);
  });
});

describe('flingCamera', () => {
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

  it('coasts the way the finger went, slows, and ends once', () => {
    const store = createCameraStore({ x: 0, y: 0, zoom: 1 });
    const end = vi.fn();
    flingCamera(store, { x: 2000, y: 0 }, 1, WIDE, end);
    tick();
    tick();
    // A finger moving right drags the map right: the camera goes left.
    expect(store.get().x).toBeLessThan(0);
    for (let i = 0; i < 200 && !end.mock.calls.length; i++) tick();
    expect(end).toHaveBeenCalledTimes(1);
    // About v × half-life ÷ ln 2 in all: 2000 × 0.15 / 0.693 ≈ 433 px.
    expect(-store.get().x).toBeGreaterThan(300);
    expect(-store.get().x).toBeLessThan(500);
  });

  it('never faster than the cap, even when asked', () => {
    const store = createCameraStore({ x: 0, y: 0, zoom: 1 });
    flingCamera(store, { x: 0, y: 50_000 }, 1, WIDE, () => {});
    tick();
    let y = store.get().y;
    for (let i = 0; i < 5; i++) {
      tick(16);
      const step = Math.abs(store.get().y - y);
      expect(step).toBeLessThanOrEqual((F.maxPxPerSec * 16) / 1000 + 1e-9);
      y = store.get().y;
    }
  });

  it('stops at the sheet’s edge', () => {
    const edge: Bounds = { minX: -50, minY: -50, maxX: 50, maxY: 50 };
    const store = createCameraStore({ x: 0, y: 0, zoom: 1 });
    const end = vi.fn();
    flingCamera(store, { x: -3000, y: 0 }, 1, edge, end);
    for (let i = 0; i < 20 && !end.mock.calls.length; i++) tick();
    expect(end).toHaveBeenCalledTimes(1);
    const at = store.get().x;
    tick();
    expect(store.get().x).toBe(at);
  });

  it('gives way when something else moves the camera, and its stop keeps it there', () => {
    const store = createCameraStore({ x: 0, y: 0, zoom: 1 });
    const end = vi.fn();
    flingCamera(store, { x: 2500, y: 0 }, 1, WIDE, end);
    tick();
    tick();
    store.set({ x: 900, y: 0, zoom: 1 });
    tick();
    expect(end).toHaveBeenCalledTimes(1);
    expect(store.get()).toEqual({ x: 900, y: 0, zoom: 1 });

    const end2 = vi.fn();
    const stop = flingCamera(store, { x: 2500, y: 0 }, 1, WIDE, end2);
    tick();
    tick();
    stop();
    const held = store.get();
    for (let i = 0; i < 10; i++) tick();
    expect(store.get()).toBe(held);
    expect(end2).not.toHaveBeenCalled();
  });
});

describe('the map while a gesture moves it (74, section 5.2)', () => {
  it('the store knows a gesture is on, and for how long after it ended', () => {
    let t = 1000;
    const store = createCameraStore({ x: 0, y: 0, zoom: 1 }, () => t);
    const heard: boolean[] = [];
    store.onGesture((on) => heard.push(on));
    expect(store.moving(1000, 300)).toBe(false);
    store.gesture(true);
    store.gesture(true);
    expect(store.moving(5000, 300)).toBe(true);
    t = 2000;
    store.gesture(false);
    expect(store.moving(2299, 300)).toBe(true);
    expect(store.moving(2300, 300)).toBe(false);
    expect(heard).toEqual([true, false]);
  });

  it('the world is a layer only while a gesture moves it; only a touch pan flings', () => {
    const world = mapCss.match(/\n\.world \{([^}]*)\}/)?.[1] ?? '';
    expect(world).not.toMatch(/will-change/);
    expect(mapView).toMatch(/w\.style\.willChange = 'transform'/);
    expect(mapView).toMatch(/BALANCE\.phone\.hike\.gestureEndMs/);
    expect(mapView).toMatch(/const touch = e\.pointerType === 'touch';/);
    expect(mapView).toMatch(/touch && lifted && !pinched \? flingVelocity/);
  });

  it('the water holds its last frame while the map moves on the phone stage', () => {
    expect(water).toMatch(
      /latest\.current\.phoneStage && store\.moving\(now, BALANCE\.phone\.hike\.waterResumeMs\)\) return;/,
    );
    // Not through `paused`, which would start its clock again.
    expect(water).toMatch(/\[off, paused, model, store, fps\]/);
  });
});
