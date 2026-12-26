/** TLC Needed's pictures: the signs on its buttons, and the dial's squiggles. */
import { describe, expect, it } from 'vitest';
import { SIGNS, SQUIGGLES } from '../../../minigames/tlcNeeded/parts';
import { INK, SIGN_ART, SQUIGGLE_ART } from './signs';

describe('the signs', () => {
  it('one for every sign in the manual, 16 × 16, in the greens it has', () => {
    expect(Object.keys(SIGN_ART).sort()).toEqual([...SIGNS].sort());
    for (const [id, rows] of Object.entries(SIGN_ART)) {
      expect(rows, id).toHaveLength(16);
      for (const row of rows) {
        expect(row, id).toHaveLength(16);
        for (const c of row) expect(c === '.' || c in INK, `${id} ${c}`).toBe(true);
      }
    }
  });

  it('no two alike', () => {
    const all = Object.values(SIGN_ART).map((rows) => rows.join('\n'));
    expect(new Set(all).size).toBe(all.length);
  });

  it('a squiggle for every number of the dial’s page, all different', () => {
    expect(SQUIGGLE_ART).toHaveLength(SQUIGGLES.length);
    expect(new Set(SQUIGGLE_ART.map((s) => JSON.stringify(s))).size).toBe(SQUIGGLE_ART.length);
  });
});
