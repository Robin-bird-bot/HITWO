/**
 * Phone mode's setting (60-phone-controls.md, sections 2 and 14): the stored
 * pick, the URL that wins, the default, and no touch guesses left anywhere
 * else.
 */
import { describe, expect, it } from 'vitest';
import type { StorageLike } from '../../store/autosave';
import {
  currentDevice,
  DEVICE_SETTING,
  deviceFromUrl,
  deviceLine,
  HOME_TIP_SETTING,
  isPhone,
  JOYSTICKS_SETTING,
  lastPick,
  press,
  resolveDevice,
  setDevice,
  STICK_SIZE_SETTING,
  stickScale,
  tapWords,
} from './device';

const storage = (values: Record<string, string>): StorageLike => ({
  getItem: (k) => values[k] ?? null,
  setItem: (k, v) => {
    values[k] = v;
  },
  removeItem: (k) => {
    delete values[k];
  },
});

describe('the device setting (section 2)', () => {
  it('is kept on this browser as hitwo.device, and the default is Computer with no last pick', () => {
    expect(DEVICE_SETTING.key).toBe('hitwo.device');
    const empty = storage({});
    expect(DEVICE_SETTING.read(empty)).toBe('unset');
    expect(resolveDevice(null, 'unset')).toBe('computer');
    // Nothing stored here (no window): Computer, and neither choice lit.
    expect(currentDevice()).toBe('computer');
    expect(isPhone()).toBe(false);
    expect(lastPick()).toBeNull();
  });

  it('remembers the last pick', () => {
    const values: Record<string, string> = {};
    const s = storage(values);
    DEVICE_SETTING.write(s, 'phone');
    expect(values['hitwo.device']).toBe('phone');
    expect(DEVICE_SETTING.read(s)).toBe('phone');
    expect(resolveDevice(null, DEVICE_SETTING.read(s))).toBe('phone');
    // Anything else stored reads as no pick yet.
    values['hitwo.device'] = 'tablet';
    expect(DEVICE_SETTING.read(s)).toBe('unset');
    setDevice('phone');
    expect(lastPick()).toBe('phone');
    expect(isPhone()).toBe(true);
    setDevice('computer');
    expect(lastPick()).toBe('computer');
    expect(isPhone()).toBe(false);
  });

  it('?device=phone in the URL wins over the stored pick', () => {
    expect(deviceFromUrl('?device=phone')).toBe('phone');
    expect(deviceFromUrl('?debug&device=computer')).toBe('computer');
    expect(deviceFromUrl('?device=tablet')).toBeNull();
    expect(deviceFromUrl('')).toBeNull();
    expect(resolveDevice('phone', 'computer')).toBe('phone');
    expect(resolveDevice('computer', 'phone')).toBe('computer');
    expect(resolveDevice(null, 'phone')).toBe('phone');
  });

  it('keeps the Controls settings and the tip on this browser too (section 13)', () => {
    const empty = storage({});
    expect(JOYSTICKS_SETTING.key).toBe('hitwo.joysticks');
    expect(JOYSTICKS_SETTING.read(empty)).toBe('fixed');
    expect(STICK_SIZE_SETTING.key).toBe('hitwo.stickSize');
    expect(STICK_SIZE_SETTING.read(empty)).toBe('normal');
    expect(stickScale('normal')).toBe(1);
    expect(stickScale('big')).toBe(1.25);
    expect(HOME_TIP_SETTING.key).toBe('hitwo.homeTip');
    expect(HOME_TIP_SETTING.read(empty)).toBe('show');
  });
});

describe('the words (section 12)', () => {
  it('press() gives Click or Tap', () => {
    expect(press(false, false)).toBe('Click');
    expect(press(true, false)).toBe('click');
    expect(press(false, true)).toBe('Tap');
    expect(press(true, true)).toBe('tap');
  });

  it('tapWords() makes a click a tap, a right-click a long-press and a double-click a double tap', () => {
    expect(tapWords('Click a hiker to hide or show them.')).toBe(
      'Tap a hiker to hide or show them.',
    );
    expect(tapWords('Hidden: click to show it and go there.')).toBe(
      'Hidden: tap to show it and go there.',
    );
    expect(tapWords('OR CLICK THE PACK')).toBe('OR TAP THE PACK');
    expect(tapWords('Drag a card onto a spot, or double-click it.')).toBe(
      'Drag a card onto a spot, or double tap it.',
    );
    expect(tapWords('Right-click to flag.')).toBe('Long-press to flag.');
    expect(tapWords('Each click eats one.')).toBe('Each tap eats one.');
    // Words that only contain "click" stay.
    expect(tapWords('Clickety-clack')).toBe('Clickety-clack');
  });

  it('deviceLine() keeps the computer line, and gives the phone its own version or a tap', () => {
    expect(deviceLine('Click to go there.', false)).toBe('Click to go there.');
    expect(deviceLine('Click to go there.', true)).toBe('Tap to go there.');
    expect(deviceLine('Pick an action, or press 1 to 7.', true, 'Pick an action.')).toBe(
      'Pick an action.',
    );
  });
});

const SOURCES = import.meta.glob<string>('/src/**/*.{ts,tsx}', {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('no touch guesses (section 14)', () => {
  it('no matchMedia("(pointer: coarse)") is left outside device.ts', () => {
    const guessing = Object.entries(SOURCES)
      .filter(([path]) => !path.endsWith('/ui/app/device.ts') && !path.includes('.test.'))
      .filter(([, src]) => /matchMedia\?*\.?\(\s*['"]\(pointer:\s*coarse\)/.test(src))
      .map(([path]) => path);
    expect(guessing).toEqual([]);
  });

  it('coarsePointer() is gone, and the games that used it read Phone mode', () => {
    const using = Object.entries(SOURCES)
      .filter(([, src]) => /\bcoarsePointer\b/.test(src))
      .map(([path]) => path);
    expect(using).toEqual([]);
    for (const game of [
      'berryPatch/BerryPatch',
      'cocoaCounter/CocoaCounter',
      'pileJump/PileJump',
      'lanes/Train',
      'ropeSwing/RopeSwing',
      'coastalCliff/CoastalCliff',
      'floorIsLava/FloorIsLava',
      'leafRaker/LeafRaker',
      'rockSkipping/RockSkipping',
      'corral/Corral',
    ]) {
      // Phone mode read once, or the phone layer's controls (60, section 8: usePhoneInput).
      expect(SOURCES[`/src/ui/minigames/${game}.tsx`], game).toMatch(
        /useState\(isPhone\)|usePhoneInput\(/,
      );
    }
    // Incoming Bike!'s Auto: swipes on the phone layer (usePhoneInput's on).
    expect(SOURCES['/src/ui/minigames/quick/IncomingBike.tsx']).toMatch(
      /phone \? 'swipe' : 'keys'/,
    );
    expect(SOURCES['/src/ui/reveal/CardReveal.tsx']).toMatch(/useState\(isPhone\)/);
    // The map's low-power check: Phone mode on a small screen.
    expect(SOURCES['/src/ui/map/illustrated/device.ts']).toMatch(/phoneMode\(\) && Math\.min/);
  });
});
