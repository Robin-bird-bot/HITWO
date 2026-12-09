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
    // Dec 8 (57 §4): after any go ends, a catch or a full basket.
    expect(source).toContain('const goes = caught + passedCount;');
    expect(source).toContain('if (goes > 0 && way !== undefined) setGame((s) => steer(s, way));');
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

describe('57 §4: Berry Patch on screen', () => {
  it('berries in their hiker’s color at radius [2.1], the clock on top, the rows and the banners', () => {
    expect(source).toContain('r={BP.berryR}');
    expect(source).toContain('fill={colorOf(game.owner.get(k))}');
    expect(source).toContain('time: (sec: number) => `TIME ${clockText(sec)}`');
    expect(source).toContain(
      "hint: 'ARROWS OR WASD · PICK YOUR COLOR · E DROPS THE HONEY · STAND STILL IN TALL GRASS'",
    );
    for (const w of ["'BASKET FULL!'", "'CAUGHT!'", '"TIME\'S UP!"', "'THE PATCH IS PICKED!'"])
      expect(source).toContain(w);
    for (const w of ["'NOW'", "'WAITING'", "'PASSED'", "'CAUGHT'", "'OUT OF TIME'"])
      expect(source).toContain(w);
    expect(source).toContain(
      '`${ROW[rowOf(game, id)]} · ${Math.min(pickedBy(game, id), goal(game, id))} OF ${goal(game, id)}`',
    );
  });

  it('the pop-up: the text, the rules, the chips and If you fail', () => {
    const s = { tier: 4, hikers: ['a', 'b', 'c'] };
    const how = BERRY_PATCH_POPUP.howToPlay(s);
    expect(how.map((p) => p.text).join('')).toBe(
      'Pick your own color of berries before the bears catch you, and before the clock runs out. Each bear has its own ways. Pick up a honey pot and drop it to lure bears away. Stand still in tall grass and the bears walk right past you.',
    );
    expect(how.filter((p) => p.red).map((p) => p.text)).toEqual(['your own color']);
    const rules = BERRY_PATCH_POPUP.rules(s).map((r) => [
      r.text.map((p) => p.text).join(''),
      r.when,
    ]);
    expect(rules).toEqual([
      ['Each hiker needs 90% of their berries.', undefined],
      ['One clock for everyone: 150 seconds. A slow hiker leaves less for the rest.', undefined],
      ['The black bear eats only spare berries.', 'TIER IV AND UP'],
    ]);
    // No black bear before Tier IV.
    expect(BERRY_PATCH_POPUP.rules({ tier: 1, hikers: ['a'] })).toHaveLength(2);
    expect(BERRY_PATCH_POPUP.chips(s)).toEqual(['ONE AT A TIME', '4 BEARS', '2:30 FOR THE PARTY']);
    expect(BERRY_PATCH_POPUP.chips({ tier: 1, hikers: ['a', 'b'] })).toEqual([
      'ONE AT A TIME',
      '1 BEAR',
      '1:30 FOR THE PARTY',
    ]);
    expect(BERRY_PATCH_POPUP.ifFail).toEqual([
      { who: 'each', label: 'Caught, or out of time:', value: 'fails' },
    ]);
  });
});
