/** The land's loop stops while the map is covered (75-phone-memory-for-real.md, section 5). */
import { describe, expect, it } from 'vitest';
import LAND_CANVAS from './LandCanvas.tsx?raw';
import { landLoopRuns } from './landLoop';

const RUNS = { moving: true, reduceMotion: false, gl: true, paused: false };

describe('75 §5: the land’s rain and shimmer loop', () => {
  it('runs while something moves, with WebGL, motion on and the map uncovered', () => {
    expect(landLoopRuns(RUNS)).toBe(true);
  });

  it('stops under a cover, and for still land, reduced motion or no WebGL', () => {
    expect(landLoopRuns({ ...RUNS, paused: true })).toBe(false);
    expect(landLoopRuns({ ...RUNS, moving: false })).toBe(false);
    expect(landLoopRuns({ ...RUNS, reduceMotion: true })).toBe(false);
    expect(landLoopRuns({ ...RUNS, gl: false })).toBe(false);
  });

  it('LandCanvas asks it, and its loop starts again (after one draw) when the cover lifts', () => {
    expect(LAND_CANVAS).toMatch(
      /e\.draw\(\);\s*const moving = [^\n]+\n\s*if \(!landLoopRuns\(\{[^}]*paused \}\)\) return;/,
    );
    expect(LAND_CANVAS).toMatch(/\}, \[gradeKey, reduceMotion, result, paused\]\);/);
  });
});
