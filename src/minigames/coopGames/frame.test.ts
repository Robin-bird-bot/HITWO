/** What every co-op game shares (89-co-op-games.md, section 2). */
import { describe, expect, it } from 'vitest';
import { minigameHiker } from '../hikers';
import { TLC_NEEDED } from '../catalog';
import { bySeat, placesOf, playedAlone, swapJobs, type CoopRules } from './frame';

const hiker = (id: string) => minigameHiker(id);
const line = ['mom', 'wyatt', 'finn', 'ellie'].map(hiker);
const players = [
  { seat: 0, hikers: ['wyatt', 'finn'] },
  { seat: 1, hikers: ['mom', 'ellie'] },
];
const shown = (places: ReturnType<typeof placesOf>) =>
  places.map((p) => [p.seat, p.hiker.id, p.riders.map((r) => r.id)]);

describe('places', () => {
  it('a player has one, where their first hiker is in the line; the second rides along', () => {
    expect(shown(placesOf(line, players))).toEqual([
      [1, 'mom', ['ellie']],
      [0, 'wyatt', ['finn']],
    ]);
  });

  it('leaves out hikers nobody in it has', () => {
    expect(shown(placesOf(line, [players[0]!]))).toEqual([[0, 'wyatt', ['finn']]]);
  });

  it('on one device every hiker is a player, four at most, and one alone gets another', () => {
    expect(shown(placesOf(line)).map(([, id]) => id)).toEqual(['mom', 'wyatt', 'finn', 'ellie']);
    expect(placesOf([...line, hiker('coco')])).toHaveLength(4);
    const two = placesOf([hiker('mom')]);
    expect(two).toHaveLength(2);
    expect(two[1]!.hiker.id).not.toBe('mom');
  });

  it('a game that pairs is played alone on one device, or with one player online (98, 6.1)', () => {
    expect(playedAlone(TLC_NEEDED, {}, undefined)).toBe(true);
    // The debug page's settings are words.
    for (const devices of [2, '2'])
      expect(playedAlone(TLC_NEEDED, { devices }, undefined)).toBe(false);
    expect(playedAlone(TLC_NEEDED, {}, [players[0]])).toBe(true);
    expect(playedAlone(TLC_NEEDED, {}, players)).toBe(false);
    // A co-op game never is.
    expect(playedAlone({}, {}, undefined)).toBe(false);
    // Whoever plays it alone has it all: the first in the line, with everyone else along.
    expect(shown(placesOf(line, null, true))).toEqual([[0, 'mom', ['wyatt', 'finn', 'ellie']]]);
    expect(placesOf([], null, true)).toHaveLength(1);
  });
});

describe('swapping jobs', () => {
  const ids = line.map((h) => h.id);
  it('a player takes a place, and whoever had it takes theirs, with all their hikers', () => {
    expect(swapJobs(ids, players, 0, 0)).toEqual(['wyatt', 'finn', 'mom', 'ellie']);
    expect(shown(placesOf(swapJobs(ids, players, 0, 0).map(hiker), players))).toEqual([
      [0, 'wyatt', ['finn']],
      [1, 'mom', ['ellie']],
    ]);
  });

  it('nothing changes for a place that isn’t there, or a player who isn’t in it', () => {
    expect(swapJobs(ids, players, 0, 2)).toEqual(ids);
    expect(swapJobs(ids, players, 3, 0)).toEqual(ids);
  });
});

describe('rules by seat', () => {
  const rules: CoopRules<number[], number> = {
    sec: 0.1,
    step: (s) => s,
    over: () => false,
    act: (s, a, place) => s.map((v, i) => (i === place ? v + a : v)),
  };
  it('knows which place a seat has, and lets nobody else do anything', () => {
    const both = bySeat(rules, [2, 0]);
    expect(both.act([0, 0], 5, 0)).toEqual([0, 5]);
    expect(both.act([0, 0], 5, 2)).toEqual([5, 0]);
    expect(both.act([0, 0], 5, 1)).toEqual([0, 0]);
  });
});
