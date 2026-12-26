/** Turning from the TrailMate to the manual and back (docs/design/98-new-games.md, section 6.5). */
import { describe, expect, it } from 'vitest';
import { switchScene } from './switching';

const STEPS = Array.from({ length: 201 }, (_, i) => i / 200);

describe('the switch', () => {
  it('to the manual: the TrailMate turns over and goes, then the manual comes and opens', () => {
    const at = (p: number) => switchScene('manual', p);
    expect(at(0).device?.face).toBe('front');
    expect(at(0.18).device?.face).toBe('back');
    expect(at(0.5).device).toBeNull();
    expect(at(0.6).book).toMatchObject({ y: expect.closeTo(0), open: 0 });
    expect(at(1).book).toMatchObject({ y: expect.closeTo(0), open: 1, riffle: 1 });
  });

  it('and back: the manual shuts and goes, then the TrailMate comes, turns over and lights up', () => {
    const at = (p: number) => switchScene('trailmate', p);
    expect(at(0).book).toMatchObject({ y: expect.closeTo(0), open: 1 });
    expect(at(0.3).book?.open).toBeCloseTo(0);
    expect(at(0.75)).toMatchObject({ device: { face: 'back', lit: 0 }, book: null });
    expect(at(0.93).device).toMatchObject({ face: 'front', lit: 1 });
    expect(at(0.95).device).toMatchObject({ face: 'front', lit: 0 });
    expect(at(1).device).toMatchObject({ face: 'front', lit: 1, sx: expect.closeTo(1) });
  });

  it('only ever one of them, and neither jumps', () => {
    for (const to of ['manual', 'trailmate'] as const) {
      let was = switchScene(to, 0);
      for (const p of STEPS) {
        const now = switchScene(to, p);
        expect(!!now.device && !!now.book).toBe(false);
        // Each step is a fiftieth of a second at least; nothing crosses the screen in one.
        if (now.device && was.device)
          expect(Math.abs(now.device.y - was.device.y)).toBeLessThan(40);
        if (now.book && was.book) expect(Math.abs(now.book.y - was.book.y)).toBeLessThan(40);
        was = now;
      }
    }
  });

  it('reduced motion: two quiet pictures, and nothing moves', () => {
    for (const to of ['manual', 'trailmate'] as const) {
      const all = new Set(STEPS.map((p) => JSON.stringify(switchScene(to, p, true))));
      expect(all.size).toBe(2);
    }
    expect(switchScene('manual', 0.9, true).book).toBeTruthy();
    expect(switchScene('trailmate', 0.9, true).device).toBeTruthy();
  });
});
