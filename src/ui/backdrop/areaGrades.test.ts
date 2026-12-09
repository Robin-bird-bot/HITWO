/** Black Diamond's backdrop by area (56-custom-black-diamond-and-shop.md, section 11.4). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { areaGrade } from './areaGrades';

const B = BALANCE.ui.nightmare.backdrop as { emberGlow: number };

describe('the backdrop’s grades by area', () => {
  it('The Ashes, The Embers and The Blaze, as the spec gives them', () => {
    expect(areaGrade(0)).toEqual({ filter: 'grayscale(.75) brightness(.55)' });
    expect(areaGrade(1)).toEqual({
      filter: 'grayscale(.5) sepia(.35) brightness(.6)',
      glow: 'linear-gradient(to top, rgba(255,106,42,0.25) 0%, rgba(255,106,42,0) 30%)',
    });
    expect(areaGrade(2).filter).toBe('sepia(.6) saturate(1.6) hue-rotate(-12deg) brightness(.7)');
    expect(areaGrade(5)).toEqual(areaGrade(2));
  });

  it('The Embers’ ember glow is BALANCE’s [0.25]', () => {
    const was = B.emberGlow;
    B.emberGlow = 0.5;
    try {
      expect(areaGrade(1).glow).toContain('rgba(255,106,42,0.5) 0%');
    } finally {
      B.emberGlow = was;
    }
  });
});
