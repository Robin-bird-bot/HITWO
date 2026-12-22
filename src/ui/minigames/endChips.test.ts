/**
 * The end screen's change chips (47-opportunities-and-new-challenges.md,
 * section 1.1): a row wraps to a second line, and past two lines the last
 * chip reads "+N MORE".
 */
import { describe, expect, it } from 'vitest';
import type { Change } from '../../engine/changes';
import { chipText, fitChips, resultChanges, signed, winChanges } from './endChips';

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

describe('the testing tab’s winnings as chips (48, section 6.8)', () => {
  it('each resource once, net of what was paid; stats, caps, items and conditions too', () => {
    const chips = winChanges({
      resources: ['wood', 'wood', 'fish', 'salt'],
      paid: ['salt'],
      energy: 2,
      caps: 3,
      items: ['gear'],
      conditions: [{ id: 'energized', length: 1, unit: 'days' }],
    });
    expect(chips.map((c) => [c.key, c.count ?? null])).toEqual([
      ['r:wood', 2],
      ['r:fish', 1],
      ['s:energy', 2],
      ['caps', 3],
      ['i:gear:0', 1],
      ['c:energized', null],
    ]);
  });

  it('Cocoa Counter’s top prize: the item a tier up says its tier, and the party XP (53, section 18)', () => {
    const chips = winChanges({ items: ['tierUp'], itemTier: 3, xp: 12 });
    expect(chips.map(chipText)).toEqual(['TIER III ITEM +1', '+12 XP']);
  });

  it('a long haul wraps, and past two lines the rest go under +N MORE', () => {
    const many = winChanges({
      resources: ['wood', 'fish', 'salt', 'moss', 'clay', 'fur', 'oil', 'metal', 'stone', 'shell'],
      items: ['gear', 'any', 'tier3'],
    });
    const fit = fitChips(many);
    expect(fit.lines).toBe(2);
    expect(fit.shown.length + fit.more).toBe(many.length);
  });

  it('only for a game with winnings or finds', () => {
    expect(resultChanges({ safe: ['a'], hit: [] }, ['a'])).toBeUndefined();
    expect(
      resultChanges({ safe: ['a', 'b'], hit: [], found: { a: ['wood'] } }, ['a', 'b']),
    ).toEqual({ a: [expect.objectContaining({ key: 'r:wood', count: 1 })], b: [] });
  });
});

describe('Citro Tub’s conditions on the end screen (77, section 6.3)', () => {
  it('shows Energized’s stacks, and each condition once', () => {
    const chips = winChanges({
      conditions: [
        { id: 'energized', length: 1, unit: 'days', stacks: 3 },
        { id: 'inspired', length: 2, unit: 'phases' },
      ],
    });
    expect(chips.map((c) => [c.key, c.text])).toEqual([
      ['c:energized', 'ENERGIZED ×3'],
      ['c:inspired', 'INSPIRED'],
    ]);
  });
});
