/**
 * The flashlights on a phone (60-phone-controls.md, section 8.1): the FINGER
 * light above the finger and its glide, the STICK light's speed, and what a
 * tap does in the light and in the dark.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../../config/balance';
import { aboveFinger, glide, inLight, lightTap, lightWay, stickLight } from './light';
import { toggleTap } from './toggleTap';

const L = BALANCE.phone.search.light;

describe('the FINGER light (section 8.1)', () => {
  it('sits [28] scene px above the finger, so the beam is never under it', () => {
    expect(L.abovePx).toBe(28);
    expect(aboveFinger({ x: 100, y: 120 }, { x: 0, y: 0 })).toEqual({ x: 100, y: 92 });
    // Safari: only left and right; the light keeps its own height.
    expect(aboveFinger({ x: 100, y: 120 }, { x: 40, y: 60 }, 'x')).toEqual({ x: 100, y: 60 });
  });

  it('glides there: 95% of the way in [0.06 s], then it is there', () => {
    expect(L.glideSec).toBe(0.06);
    const to = { x: 200, y: 100 };
    let p = { x: 100, y: 100 };
    // One glideSec in one step: 95% of the way.
    expect(glide(p, to, L.glideSec).x).toBeCloseTo(195);
    // Frame by frame at 60 a second, it's close after glideSec and there soon after.
    for (let t = 0; t < L.glideSec; t += 1 / 60) p = glide(p, to, 1 / 60);
    expect(200 - p.x).toBeLessThan(10);
    for (let k = 0; k < 30; k++) p = glide(p, to, 1 / 60);
    expect(p).toEqual(to);
    // No time passed: it stays.
    expect(glide({ x: 1, y: 2 }, to, 0)).toEqual({ x: 1, y: 2 });
  });
});

describe('the STICK light (section 8.1)', () => {
  it('moves at the push times [140] scene px a second: the field in about 2 s', () => {
    expect(L.stickSpeed).toBe(140);
    expect(stickLight({ x: 20, y: 120 }, { x: 1, y: 0 }, 1)).toEqual({ x: 160, y: 120 });
    expect(stickLight({ x: 20, y: 120 }, { x: 0.5, y: -0.5 }, 0.5)).toEqual({ x: 55, y: 85 });
    // About 2 s across the 280-wide field, all the way.
    expect(280 / L.stickSpeed).toBeCloseTo(2);
    // Safari's reads only x.
    expect(stickLight({ x: 20, y: 120 }, { x: 1, y: 1 }, 1, 'x')).toEqual({ x: 160, y: 120 });
  });
});

describe('a tap with a flashlight (section 8.1)', () => {
  const light = { x: 100, y: 100 };
  it('inside the light picks; on the dark a quick tap does nothing, FINGER or STICK (63, section 14)', () => {
    expect(inLight({ x: 110, y: 110 }, light, 20)).toBe(true);
    expect(inLight({ x: 130, y: 100 }, light, 20)).toBe(false);
    expect(lightTap('finger', { x: 105, y: 95 }, light, 20)).toBe('pick');
    expect(lightTap('stick', { x: 105, y: 95 }, light, 20)).toBe('pick');
    expect(lightTap('finger', { x: 200, y: 95 }, light, 20)).toBe('none');
    expect(lightTap('stick', { x: 200, y: 95 }, light, 20)).toBe('none');
    // Safari's band: any height in the light's x counts.
    expect(lightTap('finger', { x: 110, y: 10 }, light, 20, 'x')).toBe('pick');
  });

  it('the switch reads FINGER unless STICK is picked (FINGER first, Claude’s call)', () => {
    expect(lightWay('')).toBe('finger');
    expect(lightWay('finger')).toBe('finger');
    expect(lightWay('stick')).toBe('stick');
  });
});

describe('the toggles (section 8.6)', () => {
  it('a tap on the second half does it, and the toggle springs back after [one] tap', () => {
    expect(BALANCE.phone.search.toggleTaps).toBe(1);
    expect(toggleTap(1, 0)).toEqual({ does: 1, springBack: true, taps: 0 });
    // The first half lit: a plain tap.
    expect(toggleTap(0, 0)).toEqual({ does: 0, springBack: false, taps: 0 });
  });

  it('a long-press does the second half whatever is lit, and leaves the toggle', () => {
    expect(toggleTap(0, 0, true)).toEqual({ does: 1, springBack: false, taps: 0 });
    expect(toggleTap(1, 0, true)).toEqual({ does: 1, springBack: false, taps: 0 });
  });

  it('with a bigger number it waits that many taps', () => {
    const first = toggleTap(1, 0, false, 2);
    expect(first).toEqual({ does: 1, springBack: false, taps: 1 });
    expect(toggleTap(1, first.taps, false, 2)).toEqual({ does: 1, springBack: true, taps: 0 });
  });
});
