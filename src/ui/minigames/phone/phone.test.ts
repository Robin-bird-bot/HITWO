/**
 * The phone controls kit (60-phone-controls.md, sections 5–7 and 14), as
 * plain functions: the layer's sizes, the stick's math and keys, the
 * gestures, two fingers at once, the toggle springing back, and the pop-up
 * switch remembered per game.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import type { StorageLike } from '../../../store/autosave';
import {
  classifyGesture,
  controlsFor,
  createPhoneStore,
  grab,
  heldKeys,
  holding,
  holdNow,
  isDoubleTap,
  keyChanges,
  letGo,
  NO_FINGERS,
  phoneChoiceSetting,
  PhoneControls,
  phoneLayout,
  PhoneStoreContext,
  picksOf,
  stickToKeys,
  stickVector,
  swipeNow,
  wayOf,
  type PhoneControl,
  type Sample,
} from '.';
import { codeOf } from './stickMath';

const G = BALANCE.phone.gesture;
const S = BALANCE.phone.stick;

describe('the phone layer’s sizes (section 5)', () => {
  it('iPhone 15 from the Home Screen: a 496 × 372 scene, strips 178 wide with 119 usable', () => {
    const L = phoneLayout(852, 393, { left: 59, right: 59, bottom: 21 });
    expect(L.scene).toEqual({ x: 178, y: 0, w: 496, h: 372 });
    expect(L.left.w).toBe(178);
    expect(L.right.w).toBe(178);
    expect(L.left.usable.w).toBe(119);
    expect(L.right.usable.w).toBe(119);
    expect(L.left.usable.x).toBe(59);
    expect(L.right.usable.x).toBe(674);
    // Above the home bar.
    expect(L.left.usable.h).toBe(372);
    expect(L.scale).toBeCloseTo(496 / 1280);
  });

  it('an iPhone SE (667 × 375): the scene shrinks to 443 × 332 so each strip keeps 112', () => {
    const L = phoneLayout(667, 375);
    expect([L.scene.w, L.scene.h]).toEqual([443, 332]);
    expect(L.left.usable.w).toBeGreaterThanOrEqual(BALANCE.phone.minStripPx);
    expect(L.right.usable.w).toBeGreaterThanOrEqual(BALANCE.phone.minStripPx);
    // Centered in the height it has.
    expect(L.scene.y).toBe(Math.round((375 - 332) / 2));
  });

  it('the scene shrinks only when a strip would be under 112 usable', () => {
    const roomy = phoneLayout(932, 430, { left: 59, right: 59, bottom: 21 });
    expect(roomy.scene.h).toBe(409);
    const tight = phoneLayout(800, 393, { left: 59, right: 59, bottom: 21 });
    expect(tight.scene.h).toBeLessThan(372);
    expect(tight.left.usable.w).toBeGreaterThanOrEqual(112);
    expect(tight.right.usable.w).toBeGreaterThanOrEqual(112);
  });
});

describe('the stick’s math (section 6)', () => {
  const r = 52;

  it('the middle [8]% does nothing (63, section 9.2; was 12%)', () => {
    expect(S.deadZone).toBe(0.08);
    expect(stickVector(0, 0, r).push).toBe(0);
    expect(stickVector(r * S.deadZone * 0.9, 0, r).push).toBe(0);
    const just = stickVector(r * 0.2, 0, r);
    expect(just.push).toBeGreaterThan(0);
    expect(just.push).toBeLessThan(0.2);
  });

  it('past [90]% is all the way, and it never goes past 1', () => {
    expect(stickVector(r * 0.85, 0, r).full).toBe(false);
    expect(stickVector(r * 0.95, 0, r).full).toBe(true);
    const far = stickVector(0, -r * 3, r);
    expect(far.push).toBe(1);
    expect(far.y).toBeCloseTo(-1);
    expect(far.full).toBe(true);
  });

  it('eight ways: an axis past [0.4] holds its key, so a diagonal holds two', () => {
    const d = Math.SQRT1_2;
    expect(stickToKeys({ x: d, y: -d })).toEqual({
      up: true,
      down: false,
      left: false,
      right: true,
    });
    expect(stickToKeys({ x: 0.39, y: 0 }).right).toBe(false);
    expect(stickToKeys({ x: 0.41, y: 0 }).right).toBe(true);
  });

  it('four ways (Berry Patch, Corral) take only the bigger axis, from [0.25] (63, section 9.2)', () => {
    expect(S.keyAxisFour).toBe(0.25);
    expect(stickToKeys({ x: 0.24, y: 0 }, 'four').right).toBe(false);
    expect(stickToKeys({ x: 0.26, y: 0 }, 'four').right).toBe(true);
    // Eight ways keep [0.4].
    expect(stickToKeys({ x: 0.3, y: 0 }).right).toBe(false);
    expect(stickToKeys({ x: 0.6, y: -0.7 }, 'four')).toEqual({
      up: true,
      down: false,
      left: false,
      right: false,
    });
    expect(stickToKeys({ x: -0.8, y: 0.5 }, 'four')).toEqual({
      up: false,
      down: false,
      left: true,
      right: false,
    });
  });

  it('left-right games (Trails, Pile Jump, Falling Rocks) read only x', () => {
    expect(stickToKeys({ x: 0.1, y: -1 }, 'x')).toEqual({
      up: false,
      down: false,
      left: false,
      right: false,
    });
    expect(stickToKeys({ x: -0.9, y: 0.9 }, 'x').left).toBe(true);
  });

  it('the stick holds the game’s own keys, and only the changes are pressed', () => {
    const wasd = { up: 'w', down: 's', left: 'a', right: 'd' };
    expect(heldKeys(stickToKeys({ x: 1, y: 1 }), wasd)).toEqual(['s', 'd']);
    expect(keyChanges(['w', 'd'], ['d', 's'])).toEqual({ down: ['s'], up: ['w'] });
    expect(codeOf(' ')).toBe('Space');
    expect(codeOf('w')).toBe('KeyW');
    expect(codeOf('ArrowUp')).toBe('ArrowUp');
  });
});

describe('gestures on the game (section 6)', () => {
  const at = (x: number, y: number, t: number): Sample => ({ x, y, t });

  it('a tap: under [10] px and [250 ms]', () => {
    expect(classifyGesture([at(0, 0, 0), at(3, 2, 120)])).toEqual({ kind: 'tap' });
    expect(classifyGesture([at(0, 0, 0), at(3, 2, G.tapMs + 10)])?.kind).not.toBe('tap');
  });

  it('a swipe: [24] px within [300 ms], the nearest of four ways (or eight)', () => {
    expect(classifyGesture([at(0, 0, 0), at(30, -4, 90)])).toEqual({
      kind: 'swipe',
      way: 'right',
    });
    expect(classifyGesture([at(0, 0, 0), at(-2, -40, 120)])).toEqual({ kind: 'swipe', way: 'up' });
    expect(classifyGesture([at(0, 0, 0), at(30, -30, 100)], 8)).toEqual({
      kind: 'swipe',
      way: 'up-right',
    });
    expect(wayOf(-5, 20)).toBe('down');
    // Too slow: a drag.
    expect(classifyGesture([at(0, 0, 0), at(10, 0, 200), at(30, 0, 600)])).toEqual({
      kind: 'drag',
    });
    // Known as soon as it's one.
    expect(swipeNow([at(0, 0, 0), at(12, 0, 50)])).toBeNull();
    expect(swipeNow([at(0, 0, 0), at(12, 0, 50), at(26, 1, 80)])).toBe('right');
  });

  it('a hold: pressed past [150 ms] without moving', () => {
    const still = [at(0, 0, 0), at(2, 1, 100)];
    expect(holdNow(still, 140)).toBe(false);
    expect(holdNow(still, G.holdMs + 20)).toBe(true);
    expect(holdNow([at(0, 0, 0), at(20, 0, 100)], 400)).toBe(false);
    expect(classifyGesture([at(0, 0, 0), at(1, 1, 600)])).toEqual({ kind: 'hold' });
  });

  it('a double tap: two taps within [320 ms] and [30] px', () => {
    expect(isDoubleTap(at(0, 0, 0), at(10, 10, 250))).toBe(true);
    expect(isDoubleTap(at(0, 0, 0), at(10, 10, G.doubleMs + 1))).toBe(false);
    expect(isDoubleTap(at(0, 0, 0), at(40, 0, 100))).toBe(false);
  });

  it('two fingers at once: a stick and a button each keep their own finger', () => {
    let f = grab(NO_FINGERS, 1, 'move');
    f = grab(f, 2, 'jump');
    expect(holding(f, 'move') && holding(f, 'jump')).toBe(true);
    // A third finger can't take a control that's held.
    expect(grab(f, 3, 'move')).toBe(f);
    // The stick's finger lifts: the button stays held.
    const up = letGo(f, 1);
    expect(up.control).toBe('move');
    expect(holding(up.fingers, 'move')).toBe(false);
    expect(holding(up.fingers, 'jump')).toBe(true);
    // A cancelled finger lets go too; an unknown one changes nothing.
    expect(letGo(up.fingers, 2).control).toBe('jump');
    expect(letGo(up.fingers, 9)).toEqual({ fingers: up.fingers, control: null });
  });

  it('the store: two controls held at once, released by their own fingers', () => {
    const store = createPhoneStore();
    expect(store.grab(1, 'move')).toBe(true);
    expect(store.grab(2, 'jump')).toBe(true);
    expect(store.grab(3, 'jump')).toBe(false);
    expect(store.held('move') && store.held('jump')).toBe(true);
    expect(store.letGo(2)).toBe('jump');
    expect(store.held('jump')).toBe(false);
    expect(store.held('move')).toBe(true);
  });
});

describe('toggles and the demo (section 6)', () => {
  it('a toggle springs back to its top half after one tap', () => {
    const store = createPhoneStore();
    expect(store.toggle('mode')).toBe(0);
    store.setToggle('mode', 1);
    expect(store.toggle('mode')).toBe(1);
    expect(store.takeToggle('mode')).toBe(1);
    expect(store.toggle('mode')).toBe(0);
    expect(store.takeToggle('mode')).toBe(0);
  });

  it('a stick counts as used once pushed (the station’s lamp)', () => {
    const store = createPhoneStore();
    expect(store.stick('look').used).toBe(false);
    store.setStick('look', stickVector(40, 0, 52));
    store.setStick('look', stickVector(0, 0, 52));
    expect(store.stick('look')).toMatchObject({ push: 0, used: true });
  });

  it('in the pop-up’s demo, a lit button shows as held', () => {
    const demo = createPhoneStore(true);
    demo.setLook('jump', { lit: true });
    expect(demo.held('jump')).toBe(true);
    const play = createPhoneStore();
    play.setLook('jump', { lit: true });
    expect(play.held('jump')).toBe(false);
  });

  it('draws a strip’s controls with words, never key letters', () => {
    const controls: PhoneControl[] = [
      { kind: 'stick', id: 'walk', label: 'WALK', sub: 'ALL THE WAY: RUN' },
      { kind: 'button', id: 'jump', label: 'JUMP', size: 'jump', key: ' ' },
      { kind: 'toggle', id: 'mode', halves: ['MOW', 'BAG IT'] },
      { kind: 'note', text: 'TAP A TILE' },
      { kind: 'button', id: 'drag', label: 'DRAG ONLY', when: 'drag' },
    ];
    const html = renderToStaticMarkup(
      createElement(
        PhoneStoreContext.Provider,
        { value: createPhoneStore() },
        createElement(PhoneControls, { controls: controlsFor(controls, 'stick') }),
      ),
    );
    for (const word of [
      'WALK',
      'ALL THE WAY: RUN',
      'JUMP',
      'A TAP WILL',
      'MOW',
      'BAG IT',
      'TAP A TILE',
    ])
      expect(html).toContain(word);
    expect(html).not.toContain('DRAG ONLY');
    expect(html).toContain(`width:${BALANCE.phone.button.jumpPx}px`);
  });
});

describe('the pop-up’s switch (section 7)', () => {
  const storage = (values: Record<string, string>): StorageLike => ({
    getItem: (k) => values[k] ?? null,
    setItem: (k, v) => {
      values[k] = v;
    },
    removeItem: (k) => {
      delete values[k];
    },
  });

  it('is remembered per game on this browser, the first pick by default', () => {
    expect(picksOf('dodge')).toEqual(['stick', 'drag']);
    const dodge = phoneChoiceSetting('dodge')!;
    expect(dodge.key).toBe('hitwo.controls.dodge');
    const values: Record<string, string> = {};
    const s = storage(values);
    expect(dodge.read(s)).toBe('stick');
    dodge.write(s, 'drag');
    expect(values).toEqual({ 'hitwo.controls.dodge': 'drag' });
    expect(dodge.read(s)).toBe('drag');
    // Something else stored there reads as the default.
    expect(dodge.read(storage({ 'hitwo.controls.dodge': 'joystick' }))).toBe('stick');
    // The same setting each time; a game without a switch has none.
    expect(phoneChoiceSetting('dodge')).toBe(dodge);
    expect(phoneChoiceSetting('memory')).toBeNull();
  });

  it('sets the pick for this browser', () => {
    const dodge = phoneChoiceSetting('dodge')!;
    dodge.set('drag');
    expect(dodge.get()).toBe('drag');
    dodge.set('stick');
    expect(dodge.get()).toBe('stick');
  });
});
