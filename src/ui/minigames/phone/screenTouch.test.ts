/**
 * Touches beyond the game (64-touch-reworks.md, section 4): with `screen`, a
 * finger on a strip's empty part reaches the game's gestures at its scene
 * position (x below 0 on the left strip, above 320 on the right); on one of
 * the strip's controls it doesn't. A tap that picks a spot ignores those
 * points; the float area keeps to its strip.
 */
import { createElement, type PointerEvent as ReactPointerEvent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BERRY_PATCH_PHONE } from '../berryPatch/phoneBerryPatch';
import { PHONE as COCOA_PHONE } from '../cocoaCounter/phoneCocoaCounter';
import { CORRAL_PHONE } from '../corral/phoneCorral';
import { LEAF_RAKER_PHONE } from '../leafRaker/phoneLeafRaker';
import layerSource from './PhoneGameLayer.tsx?raw';
import gesturesSource from './useGameGestures.ts?raw';
import type { Way } from './gestures';
import { floatReachPx, screenFor } from './scheme';
import { inScene, onControl, stripTouch, STRIP_CONTROLS } from './screenTouch';
import { createPhoneStore, PhoneStoreContext, type ScreenTouch } from './store';
import { useGameGestures, type ScenePoint } from './useGameGestures';

/** The scene on an iPhone 15 (60, section 5): 496 × 372, after the left strip's 178 px. */
const SCENE_BOX = { left: 178, top: 10, width: 496, height: 372, right: 674, bottom: 382 };
const sceneRef = { current: { getBoundingClientRect: () => SCENE_BOX } as unknown as HTMLElement };

/** A finger's event: where it is, and what it landed on (a control or the strip's empty part). */
function finger(id: number, x: number, y: number, onAControl = false) {
  return {
    pointerId: id,
    clientX: x,
    clientY: y,
    target: { closest: (sel: string) => (onAControl && sel === STRIP_CONTROLS ? {} : null) },
    currentTarget: { setPointerCapture: () => undefined },
  } as unknown as ReactPointerEvent<HTMLElement>;
}

/** The game's gestures, as the hook hands them over (rendered once, on a phone layer's store). */
function gameGestures() {
  const seen: { tap: ScenePoint[]; swipe: { way: Way; at: ScenePoint }[]; down: ScenePoint[] } = {
    tap: [],
    swipe: [],
    down: [],
  };
  let handlers: Partial<ScreenTouch> = {};
  const store = createPhoneStore();
  function Game() {
    handlers = useGameGestures(
      sceneRef,
      {
        onTap: (at) => seen.tap.push(at),
        onSwipe: (way, at) => seen.swipe.push({ way, at }),
        onDown: (at) => seen.down.push(at),
      },
      { on: true, screen: true },
    );
    return null;
  }
  renderToStaticMarkup(
    createElement(PhoneStoreContext.Provider, { value: store }, createElement(Game)),
  );
  // What the hook's effect does on the phone layer: the store passes a strip's finger to them.
  store.setScreen(handlers);
  return { seen, strip: stripTouch(() => store.screen()) };
}

describe('`screen`: touches beyond the game (64, section 4)', () => {
  it('a finger on a strip’s empty part reaches the game at its scene position', () => {
    const { seen, strip } = gameGestures();
    // The left strip: a swipe right from x 60 (118 px left of the scene).
    strip.onPointerDown(finger(1, 60, 200));
    strip.onPointerMove(finger(1, 100, 202));
    strip.onPointerUp(finger(1, 104, 202));
    expect(seen.swipe).toHaveLength(1);
    expect(seen.swipe[0]!.way).toBe('right');
    const k = 320 / SCENE_BOX.width;
    expect(seen.swipe[0]!.at.x).toBeCloseTo((60 - SCENE_BOX.left) * k);
    expect(seen.swipe[0]!.at.x).toBeLessThan(0);
    // The right strip: a tap, above 320.
    strip.onPointerDown(finger(2, 760, 150));
    strip.onPointerUp(finger(2, 760, 150));
    expect(seen.tap).toHaveLength(1);
    expect(seen.tap[0]!.x).toBeGreaterThan(320);
    expect(seen.tap[0]!.y).toBeCloseTo((150 - SCENE_BOX.top) * (240 / SCENE_BOX.height));
  });

  it('on one of the strip’s controls it doesn’t', () => {
    const { seen, strip } = gameGestures();
    strip.onPointerDown(finger(3, 760, 300, true));
    strip.onPointerMove(finger(3, 720, 300, true));
    strip.onPointerUp(finger(3, 720, 300, true));
    expect(seen).toEqual({ tap: [], swipe: [], down: [] });
    // The controls: the sticks (and Float's area), the buttons, toggles and STOP.
    expect(onControl({ closest: (sel: string) => (sel === STRIP_CONTROLS ? {} : null) })).toBe(
      true,
    );
    expect(onControl({ closest: () => null })).toBe(false);
    expect(onControl(null)).toBe(false);
    expect(STRIP_CONTROLS).toBe('button, [data-stick], [data-float-area]');
  });

  it('a tap that picks a spot ignores points off the scene', () => {
    expect(inScene({ x: 0, y: 0 })).toBe(true);
    expect(inScene({ x: 320, y: 240 })).toBe(true);
    expect(inScene({ x: -1, y: 100 })).toBe(false);
    expect(inScene({ x: 321, y: 100 })).toBe(false);
  });

  it('who uses it: Berry Patch and Corral with SWIPE, Cocoa Counter with TAP', () => {
    for (const s of [BERRY_PATCH_PHONE, CORRAL_PHONE]) {
      expect(screenFor(s, 'swipe')).toBe(true);
      expect(screenFor(s, 'stick')).toBe(false);
    }
    expect(screenFor(COCOA_PHONE, 'tap')).toBe(true);
    expect(screenFor(COCOA_PHONE, 'stick')).toBe(false);
    expect(screenFor(LEAF_RAKER_PHONE, 'drag')).toBe(false);
  });

  it('a scheme using it keeps the float area to its strip', () => {
    expect(floatReachPx(BERRY_PATCH_PHONE, 'swipe', 496)).toBe(0);
    expect(floatReachPx({ game: 'x', screen: true }, '', 496)).toBe(0);
    expect(floatReachPx(BERRY_PATCH_PHONE, 'stick', 496)).toBe(99);
  });

  it('the layer and the gestures are wired to it', () => {
    // The strips pass on a finger with `screen`, through the store.
    // (Not while watching someone's practice: 97, section 4.2.)
    expect(layerSource).toMatch(
      /const touch =\s+!watching && screenFor\(scheme, choice\) \? stripTouch\(\(\) => store\.screen\(\)\) : null;/,
    );
    expect(layerSource).toMatch(/data-screen=\{touch \? '' : undefined\}[\s\S]*\{\.\.\.touch\}/);
    // The gestures hand themselves to the layer's store while `screen` is on.
    expect(gesturesSource).toContain('if (!store || !screen) return;');
    expect(gesturesSource).toContain('store.setScreen(pass);');
    expect(gesturesSource).toContain('mine.current = on ? handlers : null;');
  });
});
