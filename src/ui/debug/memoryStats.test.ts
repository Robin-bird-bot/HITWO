/**
 * The Memory line (71-phone-select-and-audit.md, section 7): pictures as
 * width × height × 4 over every finished picture, canvases the same, and the
 * element count, in the words of 71-game-text.md.
 */
import { describe, expect, it } from 'vitest';
import { measureMemory, memoryLine } from './memoryStats';

describe('71 section 7: memory stats', () => {
  it('adds up finished pictures and every canvas, in MB to one place', () => {
    const m = measureMemory(
      [
        { complete: true, naturalWidth: 1200, naturalHeight: 1800 },
        { complete: true, naturalWidth: 400, naturalHeight: 600 },
        // Still loading: not decoded yet.
        { complete: false, naturalWidth: 3200, naturalHeight: 2000 },
      ],
      [
        { width: 852 * 3, height: 393 * 3 },
        { width: 0, height: 0 },
      ],
      662,
    );
    // (1200·1800 + 400·600) · 4 = 9.6 MB; 2556 · 1179 · 4 = 12.05 MB.
    expect(m).toEqual({ picturesMB: 9.6, canvasesMB: 12.1, elements: 662 });
  });

  it('is nothing on an empty page', () => {
    expect(measureMemory([], [], 0)).toEqual({ picturesMB: 0, canvasesMB: 0, elements: 0 });
  });

  it('reads as the spec’s line', () => {
    expect(memoryLine({ picturesMB: 18.5, canvasesMB: 30.1, elements: 662 })).toBe(
      'MEMORY: pictures 18.5 MB · canvases 30.1 MB · 662 elements',
    );
  });
});
