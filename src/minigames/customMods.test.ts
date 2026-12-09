import { describe, expect, it } from 'vitest';
import { customReset } from '../engine/custom';
import { minigameModsOf, slowerLevels, withCustomMods } from './customMods';

describe('Custom’s minigame helpers (56, section 9.7)', () => {
  it('Extra Heart gives every hiker Prepare’s +1 heart, on top of what Prepare gave', () => {
    const out = withCustomMods('dodge', { 'prep.lives': ['finn'] }, ['finn', 'mom'], {
      extraHeart: true,
    });
    expect(out['prep.lives']).toEqual(['finn', 'finn', 'mom']);
    // A game without hearts is left alone.
    expect(withCustomMods('traildle', {}, ['finn'], { extraHeart: true })).toEqual({});
  });

  it('Slower Minigames runs the games with a speed share at 0.8 (2 levels)', () => {
    expect(slowerLevels(0.8)).toBe(2);
    const out = withCustomMods('crossing', { 'prep.slower': 1 }, ['finn'], { speed: 0.8 });
    expect(out['prep.slower']).toBe(3);
    expect(withCustomMods('crossing', {}, ['finn'], undefined)).toEqual({});
  });

  it('reads the hike’s helpers', () => {
    expect(minigameModsOf(undefined)).toBeUndefined();
    expect(minigameModsOf(customReset())).toBeUndefined();
    expect(minigameModsOf({ helpers: ['extraHeart', 'slowerMinigames'] })).toEqual({
      extraHeart: true,
      speed: 0.8,
    });
  });
});
