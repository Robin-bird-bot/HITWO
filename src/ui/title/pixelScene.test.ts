/** The pixel title's day loop (39-phase-12c.md, section 24): pure colour blending. */
import { describe, expect, it } from 'vitest';
import { paletteAt } from './pixelScene';
import { TINY, tinyWidth } from './tinyFont';

describe('the title’s day loop', () => {
  it('opens on a blue day, turns orange at sunset and dark blue by night', () => {
    const day = paletteAt(0.15);
    const sunset = paletteAt(0.48);
    const night = paletteAt(0.72);
    expect(day.sky[0]).toEqual([0x3f, 0x7f, 0xd8]);
    expect(sunset.sky[4]).toEqual([0xd4, 0x51, 0x1f]);
    expect(night.sky[0]).toEqual([0x09, 0x0c, 0x24]);
    expect(night.stars).toBe(1);
    expect(day.stars).toBe(0);
  });

  it('blends smoothly between times of day, and loops back to day', () => {
    const mid = paletteAt(0.44);
    const [a, b] = [paletteAt(0.4), paletteAt(0.48)];
    for (let k = 0; k < 3; k++) {
      const lo = Math.min(a.sky[0]![k]!, b.sky[0]![k]!);
      const hi = Math.max(a.sky[0]![k]!, b.sky[0]![k]!);
      expect(mid.sky[0]![k]).toBeGreaterThanOrEqual(lo);
      expect(mid.sky[0]![k]).toBeLessThanOrEqual(hi);
    }
    expect(paletteAt(0.9999).sky[0]![0]).toBeCloseTo(paletteAt(0).sky[0]![0]!, 0);
  });

  it('the tiny font spells the save line', () => {
    const glyphs = [...'DAY 3 · MEADOW'].map((ch) => TINY[ch]);
    expect(glyphs.every(Boolean)).toBe(true);
    expect(tinyWidth(glyphs as string[][])).toBeGreaterThan(30);
  });
});
