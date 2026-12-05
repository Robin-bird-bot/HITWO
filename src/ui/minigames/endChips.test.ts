/**
 * The end screen's change chips (47-opportunities-and-new-challenges.md,
 * section 1.1): a row wraps to a second line, and past two lines the last
 * chip reads "+N MORE".
 */
import { describe, expect, it } from 'vitest';
import type { Change } from '../../engine/changes';
import { chipText, fitChips, signed } from './endChips';

const stat = (n: number): Change => ({
  kind: 'stat',
  key: 's:energy',
  text: 'ENERGY',
  count: n,
  gain: n > 0,
});
const words = (text: string): Change => ({
  kind: 'condition',
  key: `c:${text}`,
  text,
  gain: false,
});

describe('the end screen’s chips', () => {
  it('reads each change as a chip', () => {
    expect(signed(-3)).toBe('−3');
    expect(signed(2)).toBe('+2');
    expect(chipText(stat(-3))).toBe('−3');
    expect(chipText(words('BLEEDING 2 PHASES'))).toBe('BLEEDING 2 PHASES');
    expect(chipText({ kind: 'xp', key: 'xp', text: 'XP', count: 20, gain: true })).toBe('+20 XP');
    expect(chipText({ kind: 'item', key: 'i:x', text: 'TRAIL MIX', count: -1, gain: false })).toBe(
      'TRAIL MIX −1',
    );
  });

  it('one line when it fits, two when it must, then +N MORE', () => {
    expect(fitChips([stat(-3)])).toEqual({ shown: [stat(-3)], more: 0, lines: 1 });
    const two = [
      words('BACK ONE TILE'),
      words('BLEEDING 2 PHASES'),
      words('CLUMSY 1 DAY'),
      stat(-4),
    ];
    expect(fitChips(two).lines).toBe(2);
    expect(fitChips(two).more).toBe(0);
    const many = Array.from({ length: 8 }, (_, i) => words(`CONDITION ${i} 2 PHASES`));
    const fit = fitChips(many);
    expect(fit.lines).toBe(2);
    expect(fit.more).toBeGreaterThan(0);
    expect(fit.shown.length + fit.more).toBe(8);
  });
});
