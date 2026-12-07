/**
 * Berry Patch after the Dec 7 review (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 13): keys forgotten when the window loses focus, a held way kept
 * after a catch, the phone's Pad beside the maze (not on it), still creek
 * and walk under reduced motion, and the pop-up's BEARS bar from the tier.
 */
import { describe, expect, it } from 'vitest';
import { BERRY_PATCH_POPUP } from '../../../minigames/popups/dec5';
import source from './BerryPatch.tsx?raw';

describe('53 §13: Berry Patch after the review', () => {
  it('forgets held keys when the window loses focus, and keeps walking a held way after a catch', () => {
    expect(source).toContain("window.addEventListener('blur', blur)");
    expect(source).toContain('if (caught > 0 && way !== undefined) setGame((s) => steer(s, way));');
  });

  it('on a phone, the maze shrinks to the right and the Pad sits beside it', () => {
    const fit = /translate\(([\d.]+) ([\d.]+)\) scale\(([\d.]+)\)/.exec(source)!;
    const [tx, ty, k] = [Number(fit[1]), Number(fit[2]), Number(fit[3])];
    // The maze: 25 × 13 tiles of 12, from x 10 and y 30.
    const left = 10 * k + tx;
    const bottom = (30 + 13 * 12) * k + ty;
    const right = (10 + 25 * 12) * k + tx;
    expect(right).toBeLessThanOrEqual(320);
    const pads = [...source.matchAll(/pad\('.', \d, (\d+), (\d+)\)/g)].map((m) => ({
      x: Number(m[1]),
      y: Number(m[2]),
    }));
    expect(pads).toHaveLength(4);
    // The D-pad's buttons are 18 wide: all left of the maze.
    for (const p of pads) expect(p.x + 18).toBeLessThanOrEqual(left);
    // E sits under the maze.
    const e = /<Pad label="E" x=\{(\d+)\} y=\{(\d+)\}/.exec(source)!;
    expect(Number(e[2])).toBeGreaterThanOrEqual(bottom);
  });

  it('the creek and the walk hold still under reduced motion', () => {
    expect(source).toContain('time={reduced ? 0 : game.time}');
    expect(source).toContain('reduced || Math.floor(game.time * 8) % 2');
  });

  it('the BEARS bar starts from the tier’s own count', () => {
    const bars = BERRY_PATCH_POPUP.bars!({ tier: 3, bears: 1 });
    const bear = bars.find((b) => b.id === 'bears')!;
    expect(bear.base).toBe(3);
    expect(bear.value).toBe(1);
  });
});
