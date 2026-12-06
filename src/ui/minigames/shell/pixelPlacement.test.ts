/**
 * Putting the chunky hiker where the logic says the hiker is
 * (50-gallery-mode-fixes-and-new-looks.md, section 10): by the middle of
 * their feet, or by their raised hand, flipped or not; and pixels as a path.
 */
import { describe, expect, it } from 'vitest';
import { CHUNKY, CHUNKY_HAND_TO_FEET, chunkyByFeet, chunkyByHand, pxPath } from './pixelPlacement';
import { CHUNKY_HIKER } from './pixelSprites';

/** The sprite's box on screen for PixelHiker's (x, y) at a scale (its art is drawn from x - ox·s, y - oy·s). */
const box = (p: { x: number; y: number }, s: number) => ({
  left: p.x - CHUNKY_HIKER.armUp.ox * s,
  top: p.y - CHUNKY_HIKER.armUp.oy * s,
});

describe('placing the chunky hiker', () => {
  it('the box, the middle and the hand match the sprite’s rows', () => {
    const rows = CHUNKY_HIKER.armUp.rows;
    expect([rows[0]!.length, rows.length]).toEqual([CHUNKY.w, CHUNKY.h]);
    // The legs straddle the middle; the raised hand is skin, 3 × 3, around its middle.
    const legs = rows[28]!;
    expect(legs.slice(CHUNKY.mid - 4, CHUNKY.mid + 4)).toBe('lll..lll');
    for (const r of [5, 6, 7]) expect(rows[r]!.slice(15, 18)).toBe('sss');
    expect(CHUNKY.hand).toEqual({ x: 16.5, y: 6.5 });
  });

  it('by the feet: the soles on y, the body’s middle on x, flipped or not', () => {
    for (const flip of [false, true]) {
      const b = box(chunkyByFeet(100, 80, 0.5, flip), 0.5);
      expect(b.top + CHUNKY.h * 0.5).toBeCloseTo(80);
      const mid = flip ? CHUNKY.w - CHUNKY.mid : CHUNKY.mid;
      expect(b.left + mid * 0.5).toBeCloseTo(100);
    }
  });

  it('by the hand: the raised hand on the point, the feet CHUNKY_HAND_TO_FEET below', () => {
    const s = 0.65;
    const b = box(chunkyByHand(120, 40, s), s);
    expect(b.left + CHUNKY.hand.x * s).toBeCloseTo(120);
    expect(b.top + CHUNKY.hand.y * s).toBeCloseTo(40);
    expect(b.top + CHUNKY.h * s).toBeCloseTo(40 + CHUNKY_HAND_TO_FEET * s);
  });

  it('pixels become one path; empty rects are skipped', () => {
    expect(
      pxPath([
        { x: 1, y: 2 },
        { x: 3, y: 4, w: 2, h: 3 },
        { x: 0, y: 0, w: 0 },
      ]),
    ).toBe('M1 2h1v1h-1zM3 4h2v3h-2z');
  });
});
