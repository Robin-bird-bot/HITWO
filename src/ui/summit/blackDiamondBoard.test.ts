/**
 * Black Diamond's board (54-difficulty-storm-and-food.md, section 7.2): rows
 * climbed instead of letters, its two plain rows, the stamp, and the same
 * lines on the safe board.
 */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { STARTING_PARTY } from '../../content/characters';
import { createGame } from '../../engine';
import { freshScore } from '../../engine/score';
import { SafeBoard } from './SafeBoard';
import {
  blackDiamondRows,
  blackDiamondStamp,
  summitViewOf,
  type BlackDiamondView,
} from './summitParty';

const view = (over: Partial<BlackDiamondView> = {}): BlackDiamondView => ({
  climbed: 17,
  beaten: 23,
  crafted: 9,
  of: 24,
  labels: ['HIGH DESERT', 'AUTUMN HARDWOODS', 'GLACIER FIELDS'],
  ...over,
});

describe('54 §7.2: Black Diamond’s board', () => {
  it('a sandbox hike’s view has its counters, the trail’s length and the biome names', () => {
    const s = createGame({ seed: 3, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });
    s.score = { ...freshScore(), beaten: 6, crafted: 2 };
    const bd = summitViewOf(s).blackDiamond;
    // The Nightmare Lands' one trail of 22 rows, its areas under the line (56, section 11).
    expect(bd).toMatchObject({ climbed: 0, beaten: 6, crafted: 2, of: 22 });
    expect(bd?.labels).toEqual(['THE ASHES', 'THE EMBERS', 'THE BLAZE']);
    expect(bd).not.toHaveProperty('newBest');
    // Other levels keep their letters.
    expect(
      summitViewOf(createGame({ seed: 3, hikers: STARTING_PARTY })).blackDiamond,
    ).toBeUndefined();
  });

  it('the pass’s record wins, with its BEST and NEW BEST', () => {
    const s = createGame({ seed: 3, hikers: STARTING_PARTY, difficulty: 'blackDiamond' });
    const record = {
      climbed: 17,
      beaten: 23,
      crafted: 9,
      of: 24,
      best: 15,
      newBest: true as const,
    };
    expect(summitViewOf(s, s.day, record).blackDiamond).toMatchObject(record);
  });

  it('two plain rows: challenges beaten and items crafted', () => {
    expect(blackDiamondRows(view())).toEqual([
      { id: 'beaten', name: 'Challenges beaten', shown: '23', letter: null },
      { id: 'crafted', name: 'Items crafted', shown: '9', letter: null },
    ]);
  });

  it('the stamp: BLACK DIAMOND SUMMIT on a summit, NEW BEST on a better try, else none', () => {
    expect(blackDiamondStamp(view({ climbed: 24 }), false)).toEqual({
      kind: 'summit',
      text: 'BLACK DIAMOND SUMMIT',
    });
    expect(blackDiamondStamp(view({ newBest: true }), true)).toEqual({
      kind: 'best',
      text: 'NEW BEST',
    });
    expect(blackDiamondStamp(view({ best: 20 }), true)).toBeNull();
  });

  it('the safe board shows the same lines, with no letters', () => {
    const html = renderToStaticMarkup(
      createElement(SafeBoard, {
        card: null,
        blackDiamond: view({ newBest: true, best: 15 }),
        abandoned: true,
        title: 'HIKE ABANDONED',
        difficulty: 'BLACK DIAMOND',
        onTitle: () => {},
        onClose: () => {},
        closeLabel: 'BACK',
      }),
    );
    for (const words of [
      'ROWS CLIMBED',
      'CHALLENGES BEATEN',
      'ITEMS CRAFTED',
      'ON BLACK DIAMOND',
      'NEW BEST',
      'BEST 15',
    ]) {
      expect(html).toContain(words);
    }
    expect(html).not.toContain('data-grade');
    expect(html).toContain('>BACK<');
  });
});
