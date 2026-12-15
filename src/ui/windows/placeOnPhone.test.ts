/**
 * What keeps to the stage's edges keeps to the phone stage's (70-phone-hike.md,
 * sections 2 and 12): windows dragged about, and the tutorial's box. On the
 * 1600 × 1000 stage, nothing moves.
 */
import { describe, expect, it } from 'vitest';
import { BOTTOM_CENTER, BOX, bottomCenter, boxSpot } from '../tutorial/placement';
import { placeWindow } from './windowLayout';

const PHONE = { width: 868, height: 440 };

describe('placeWindow on a stage of any size', () => {
  const base = { x: 100, y: 100, w: 400, h: 300 };

  it('on the 1600 × 1000 stage: the same as before', () => {
    for (const wanted of [
      { x: 0, y: 0 },
      { x: 5000, y: 5000 },
      { x: -5000, y: -5000 },
      { x: 1080, y: 580 },
    ]) {
      expect(placeWindow(base, wanted)).toEqual(
        placeWindow(base, wanted, true, undefined, { width: 1600, height: 1000 }),
      );
    }
    expect(placeWindow(base, { x: 5000, y: 5000 }, false)).toEqual({ x: 1100, y: 600 });
  });

  it('on the phone stage: kept on it, and snapped to its far gutters', () => {
    expect(placeWindow(base, { x: 5000, y: 5000 }, false, undefined, PHONE)).toEqual({
      x: 868 - 400 - 100,
      y: 440 - 300 - 100,
    });
    const snapped = placeWindow(base, { x: 868 - 400 - 100 - 20, y: 0 }, true, undefined, PHONE);
    expect(base.x + snapped.x + base.w).toBeLessThanOrEqual(868);
    // A big window kept partly on: its keep is measured from the phone stage's edge.
    expect(placeWindow(base, { x: 5000, y: 5000 }, false, 80, PHONE)).toEqual({
      x: 868 - 80 - 100,
      y: 440 - 80 - 100,
    });
  });
});

describe('the tutorial’s box on a stage of any size', () => {
  it('bottom centre: the same on 1600 × 1000, centred on the phone stage', () => {
    expect(bottomCenter()).toEqual(BOTTOM_CENTER);
    expect(boxSpot([])).toEqual(BOTTOM_CENTER);
    const c = bottomCenter(PHONE);
    expect(c.x + BOX.w / 2).toBeCloseTo(434, 0);
    expect(boxSpot([], PHONE)).toEqual(c);
  });

  it('beside a target, inside the phone stage', () => {
    const spot = boxSpot([{ x: 700, y: 300, w: 100, h: 60 }], PHONE);
    expect(spot.x + BOX.w).toBeLessThanOrEqual(868);
    expect(spot.y).toBeGreaterThanOrEqual(0);
  });
});
