/** How each hiker is doing, for the corner strip (88-minigames-online.md, section 4). */
import { describe, expect, it } from 'vitest';
import { newDodge } from './dodge/logic';
import { passFailResult } from './lineup';
import { marksOf, winCount } from './marks';

const turns = (at: number, done: Record<string, boolean>) => ({
  turns: { order: ['ash', 'birch'], at, done },
});

describe('a hiker’s mark', () => {
  it('a tick or a cross once their turn’s over, and who’s playing now', () => {
    expect(marksOf({ ...turns(1, { ash: true }), over: false })).toEqual({
      ash: { mark: 'passed' },
      birch: { mark: null, now: true },
    });
    expect(marksOf({ ...turns(2, { ash: true, birch: false }), over: true })).toEqual({
      ash: { mark: 'passed' },
      birch: { mark: 'failed' },
    });
  });

  it('their score, in a game that counts one', () => {
    const g = { ...turns(0, {}), over: false, record: { ash: 3, birch: { swats: 2 } } };
    expect(marksOf(g)).toMatchObject({ ash: { score: 3 }, birch: { score: 2 } });
    const won = { resources: ['wood', 'wood'], energy: 2, caps: 9 } as never;
    expect(winCount(won)).toBe(5);
    expect(marksOf({ ...turns(0, {}), over: false, wins: { ash: won } })).toMatchObject({
      ash: { score: 5 },
      birch: { score: 0 },
    });
  });

  it('Dodge: out of hearts is a cross, and the one in the box is playing', () => {
    const g = newDodge({ animal: 'bees', tier: 1 }, ['ash', 'birch'], 3);
    expect(marksOf(g)).toEqual({ ash: { mark: null, now: true }, birch: { mark: null } });
    expect(marksOf({ ...g, active: 'birch', lives: { ...g.lives, ash: 0 } })).toEqual({
      ash: { mark: 'failed' },
      birch: { mark: null, now: true },
    });
  });

  it('the result says it, once the game’s over', () => {
    const ended = passFailResult(['ash', 'birch'], (id) => id === 'birch');
    expect(marksOf({ ...turns(0, {}), over: true }, ended)).toEqual({
      ash: { mark: 'failed' },
      birch: { mark: 'passed' },
    });
  });

  it('nothing for a state it can’t read', () => {
    expect(marksOf(null)).toBeNull();
    expect(marksOf({ over: false })).toBeNull();
  });
});
