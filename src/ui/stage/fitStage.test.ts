import { describe, expect, it } from 'vitest';
import { fitStage, windowOnStage } from './fitStage';

/** The 1600 × 1000 stage's size, in every fit off the phone stage (70-phone-hike.md, section 2). */
const STAGE = { width: 1600, height: 1000 };

describe('fitStage', () => {
  it('fits exactly at the stage size', () => {
    expect(fitStage(1600, 1000)).toEqual({ scale: 1, left: 0, top: 0, ...STAGE });
  });

  it('letterboxes left and right in a wide window', () => {
    expect(fitStage(2000, 1000)).toEqual({ scale: 1, left: 200, top: 0, ...STAGE });
  });

  it('letterboxes top and bottom in a tall window', () => {
    expect(fitStage(1600, 2000)).toEqual({ scale: 1, left: 0, top: 500, ...STAGE });
  });

  it('scales down for a phone in landscape', () => {
    const fit = fitStage(844, 390);
    expect(fit.scale).toBeCloseTo(0.39);
    expect(fit.left).toBe(110);
    expect(fit.top).toBe(0);
  });

  it('scales up on a big screen', () => {
    const fit = fitStage(1920, 1080);
    expect(fit.scale).toBeCloseTo(1.08);
    expect(fit.left).toBe(96);
    expect(fit.top).toBe(0);
  });

  it('falls back to scale 1 before the viewport has a size', () => {
    expect(fitStage(0, 0)).toEqual({ scale: 1, left: 0, top: 0, ...STAGE });
  });
});

describe('windowOnStage', () => {
  it('is the stage itself when the window is the stage’s shape', () => {
    expect(windowOnStage(1600, 1000, fitStage(1600, 1000))).toEqual({
      left: 0,
      top: 0,
      right: 1600,
      bottom: 1000,
    });
  });

  it('reaches past the stage’s sides in a wide window (a phone in landscape)', () => {
    const w = windowOnStage(852, 393, fitStage(852, 393));
    // The stage is 393 px tall there (scale 0.393), with a 112 px bar each side.
    expect(w.left).toBeCloseTo(-112 / 0.393, 6);
    expect(w.right - w.left).toBeCloseTo(852 / 0.393, 6);
    expect(w.top).toBe(0);
    expect(w.bottom).toBeCloseTo(1000);
  });

  it('reaches above and below in a tall window', () => {
    const w = windowOnStage(1024, 768, fitStage(1024, 768));
    expect(w.left).toBe(0);
    expect(w.right).toBeCloseTo(1600);
    expect(w.top).toBeLessThan(0);
    expect(w.bottom).toBeGreaterThan(1000);
  });
});
