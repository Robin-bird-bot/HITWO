/**
 * The four levels, outside the engine (54-difficulty-storm-and-food.md): the
 * slot's level tag (54-game-text.md, "Pick a Trail Slot"), the party frames'
 * injury pips (section 4), the packing machine's line, and the pass's bests
 * and summits by level (section 3.2).
 */
import { describe, expect, it } from 'vitest';
import {
  injuryLimit,
  kitPicksFor,
  type DifficultyId,
  type HikeLength,
} from '../../config/difficulty';
import { fixtureGame } from '../../engine/test/fixtures';
import { bestByOf, normalizePass, summitsByOf } from '../../store/passes';
import type { PastHike } from '../../store/pastHikes';
import { picksLine } from '../packing/words';
import { levelTag } from './menuFlow';

describe('the slot’s level tag', () => {
  it('reads EASY, MEDIUM · FULL, HARD and ◆ BLACK DIAMOND', () => {
    expect(levelTag('easy', 'normal')).toBe('EASY');
    expect(levelTag('easy', 'full')).toBe('EASY · FULL');
    expect(levelTag('medium', 'normal')).toBe('MEDIUM');
    expect(levelTag('medium', 'full')).toBe('MEDIUM · FULL');
    expect(levelTag('hard', 'full')).toBe('HARD');
    expect(levelTag('blackDiamond', 'full')).toBe('◆ BLACK DIAMOND');
    // A slot from before levels: Medium at full length.
    expect(levelTag('medium')).toBe('MEDIUM · FULL');
  });
});

describe('the injury pips', () => {
  it('Easy shows 4, Medium 3, Hard 2, Black Diamond 1, and an old save 3', () => {
    const s = fixtureGame();
    expect(injuryLimit(s)).toBe(3);
    const pips = (['easy', 'medium', 'hard', 'blackDiamond'] as const).map((difficulty) =>
      injuryLimit({ ...s, difficulty }),
    );
    expect(pips).toEqual([4, 3, 2, 1]);
  });
});

describe('the packing machine’s line', () => {
  it('says Easy’s extra item and Black Diamond’s most', () => {
    expect(picksLine(4, kitPicksFor('easy'))).toBe('2 + 1 PER HIKER + 1 ON EASY = 7 ITEMS');
    expect(picksLine(4, kitPicksFor('blackDiamond'))).toBe(
      '2 + 1 PER HIKER, AT MOST 3 ON BLACK DIAMOND = 3 ITEMS',
    );
    expect(picksLine(4)).toBe('2 + 1 PER HIKER = 6 ITEMS');
  });
});

describe('the pass’s bests and summits by level', () => {
  it('bests and summits by level and length, from Past Hikes on a pass from before levels', () => {
    const past = (level: DifficultyId, length: HikeLength, average: number, summit = true) =>
      ({
        level,
        length,
        summit,
        card: { rows: [], overall: average > 80 ? 'A' : 'B', average, partial: false },
      }) as unknown as PastHike;
    const hikes = [
      past('medium', 'full', 72),
      past('medium', 'full', 84),
      past('medium', 'normal', 70),
      past('hard', 'full', 60, false),
    ];
    expect(bestByOf(hikes)).toEqual({
      medium: { full: { average: 84, letter: 'A' }, normal: { average: 70, letter: 'B' } },
      hard: { full: { average: 60, letter: 'B' } },
    });
    expect(summitsByOf(hikes)).toEqual({ medium: 3 });
    const pass = normalizePass({ id: 'p_1', name: 'Old', record: { summits: 0 } });
    expect(pass?.record).toMatchObject({ bestBy: {}, summitsBy: {} });
  });
});
