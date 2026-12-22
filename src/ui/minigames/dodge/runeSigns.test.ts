/** The rune circles' signs (82-woods-monster-citro-tub-and-fixes.md, section 1.4). */
import { describe, expect, it } from 'vitest';
import '../../../minigames/dodge/logic';
import { RUNE_COLORS } from '../../../minigames/dodge/attacks/monster';
import { quarterTurn, RUNE_SIGNS, signPath, turned } from './parts/runeSigns';

describe('82 §1.4: the signs', () => {
  it('each color has one, 11 to 14 pixels across, every row as wide', () => {
    for (const color of RUNE_COLORS) {
      const rows = RUNE_SIGNS[color];
      expect(rows.length, color).toBeGreaterThanOrEqual(11);
      expect(rows.length, color).toBeLessThanOrEqual(14);
      expect(new Set(rows.map((r) => r.length)).size, color).toBe(1);
      expect(rows.join('')).toMatch(/^[#.]+$/);
    }
  });

  it('draws every pixel once, in the middle of its circle', () => {
    const path = signPath(['##.', '..#'], 10, 20);
    expect(path).toBe('M8.50 19.00h2v1h-2zM10.50 20.00h1v1h-1z');
  });

  it('turns by quarters on the grid, back to itself after four', () => {
    expect(quarterTurn(['##.', '..#'])).toEqual(['.#', '.#', '#.']);
    expect(turned(RUNE_SIGNS.purple, 4)).toEqual(RUNE_SIGNS.purple);
    expect(turned(RUNE_SIGNS.purple, 1)).toHaveLength(RUNE_SIGNS.purple[0]!.length);
  });
});
