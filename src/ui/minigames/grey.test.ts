import { describe, expect, it } from 'vitest';
import { greyLevel, greyOf } from './grey';

describe('greyOf (86-phone-lag-fixes.md, section 2)', () => {
  it('matches grayscale(1) brightness(b) for the slots’ colors', () => {
    expect(greyOf('#d3dfaf', 0.7)).toBe('#989898');
    expect(greyOf('#52653f', 0.7)).toBe('#424242');
    expect(greyOf('#c8423a', 0.7)).toBe('#424242');
    expect(greyOf('#a0b37d', 0.7)).toBe('#787878');
    expect(greyOf('#111a10', 0.75)).toBe('#121212');
    expect(greyOf('#c8423a', 0.75)).toBe('#464646');
  });
  it('reads #rgb and rgb(), and leaves anything else', () => {
    expect(greyOf('#fff', 1)).toBe('#ffffff');
    expect(greyOf('rgb(211, 223, 175)', 0.7)).toBe('#989898');
    expect(greyOf('var(--c)', 0.7)).toBe('var(--c)');
  });
  it('stays inside 0–255', () => {
    expect(greyLevel(255, 255, 255, 2)).toBe(255);
    expect(greyLevel(0, 0, 0, 0.5)).toBe(0);
  });
});
