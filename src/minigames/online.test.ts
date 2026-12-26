/** Minigames on several devices (88-minigames-online.md): each game's way, and what goes between them. */
import { describe, expect, it } from 'vitest';
import { MINIGAMES, MINIGAME_BY_ID } from './catalog';
import { modeOf, parseMarks, parseWatch, pickSeat, wayOf } from './online';

const ways = (way: string) => MINIGAMES.filter((g) => g.online === way).map((g) => g.id);

describe('88 sections 2 to 6: each game’s way', () => {
  it('every game in the catalog has one', () => {
    expect(MINIGAMES.filter((g) => !g.online).map((g) => g.id)).toEqual([]);
  });

  it('the ones the spec lists', () => {
    expect(ways('live')).toHaveLength(13);
    expect(ways('hostWorld')).toHaveLength(8);
    expect(ways('watch').sort()).toEqual(['crossroads', 'findPath', 'thinIce']);
    expect(ways('puzzle')).toHaveLength(15);
    expect(ways('side')).toContain('rockClimb');
  });

  it('side by side is everyone at once, and a watched game is one game', () => {
    const mode = (id: string) => modeOf(MINIGAME_BY_ID.get(id)!);
    expect(mode('dodge')).toBe('each');
    expect(mode('rockClimb')).toBe('each');
    expect(mode('thinIce')).toBe('one');
    // Everyone in one game (sections 2, 3 and 6).
    for (const id of ['whackoon', 'creepyStation', 'traildle']) expect(mode(id)).toBe('one');
  });

  it('a game without a way is watched', () => {
    expect(wayOf({})).toBe('watch');
  });
});

describe('who an attack goes for', () => {
  it('is the same on every device, and everyone gets some', () => {
    const picks = Array.from({ length: 60 }, (_, i) => pickSeat(77, i, 3));
    expect(picks).toEqual(Array.from({ length: 60 }, (_, i) => pickSeat(77, i, 3)));
    expect([...new Set(picks)].sort()).toEqual([0, 1, 2]);
    expect(pickSeat(77, 1, 1)).toBe(0);
  });
});

describe('what comes from another device', () => {
  it('marks: how each hiker is doing', () => {
    const marks = { ash: { mark: 'passed', score: 3 }, birch: { mark: null, now: true } };
    expect(parseMarks(JSON.parse(JSON.stringify(marks)))).toEqual(marks);
    expect(parseMarks({ ash: { mark: 'won' } })).toBeNull();
    expect(parseMarks({ ash: null })).toBeNull();
    expect(parseMarks([])).toBeNull();
    expect(parseMarks({ ash: { mark: null, now: 'yes', score: 'x', more: 1 } })).toEqual({
      ash: { mark: null },
    });
  });

  it('a watched game’s state, counted', () => {
    expect(parseWatch({ n: 3, game: { over: false } })).toEqual({ n: 3, game: { over: false } });
    for (const bad of [null, {}, { n: -1, game: {} }, { n: 1.5, game: {} }, { n: 1, game: 2 }])
      expect(parseWatch(bad)).toBeNull();
  });
});
