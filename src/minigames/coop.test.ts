/**
 * Minigames in pass and play (72-pass-and-play.md, sections 7 and 9): the
 * turns order, the time split, a game's parts as it plays, and counts by
 * color.
 */
import { describe, expect, it } from 'vitest';
import { MINIGAMES } from './catalog';
import {
  coopOrder,
  cutPart,
  inPart,
  newRun,
  partFirst,
  resumeRun,
  runAt,
  sideNow,
  teamGoals,
  teamLeads,
  teamsOf,
  timeParts,
  type Side,
} from './coop';
import { pretendHikers, pretendTeams } from './coopTest';
import type { MinigameHiker } from './types';

const own = (pairs: Record<string, Side>) => pairs;

describe('the turns order (section 7.2)', () => {
  it('puts the current player’s hikers first, each player’s together, today’s order within', () => {
    const owners = own({ a: 0, b: 1, c: 0, d: 1 });
    expect(coopOrder(['a', 'b', 'c', 'd'], owners, 0)).toEqual(['a', 'c', 'b', 'd']);
    expect(coopOrder(['a', 'b', 'c', 'd'], owners, 1)).toEqual(['b', 'd', 'a', 'c']);
  });
  it('a player with no hikers in the game is skipped', () => {
    expect(coopOrder(['a', 'c'], own({ a: 0, c: 0 }), 1)).toEqual(['a', 'c']);
  });
});

describe('the time split (section 7.3)', () => {
  it('30 s with 2 + 1 hikers gives 20 / 10', () => {
    expect(timeParts(30, ['a', 'b', 'c'], own({ a: 0, b: 0, c: 1 }))).toEqual([
      { side: 0, from: 0, to: 20 },
      { side: 1, from: 20, to: 30 },
    ]);
  });
  it('3 + 1 gives 22.5 / 7.5', () => {
    const parts = timeParts(30, ['a', 'b', 'c', 'd'], own({ a: 0, b: 0, c: 0, d: 1 }));
    expect(parts.map((p) => p.to - p.from)).toEqual([22.5, 7.5]);
  });
  it('the player who plays first has the first part', () => {
    const parts = timeParts(30, ['d', 'a', 'b', 'c'], own({ a: 0, b: 0, c: 0, d: 1 }));
    expect(parts.map((p) => [p.side, p.to - p.from])).toEqual([
      [1, 7.5],
      [0, 22.5],
    ]);
  });
  it('a part is never under 5 s', () => {
    const parts = timeParts(12, ['a', 'b', 'c', 'd'], own({ a: 0, b: 0, c: 0, d: 1 }));
    expect(parts.map((p) => p.to - p.from)).toEqual([7, 5]);
  });
  it('each part rounds to 0.5 s', () => {
    const parts = timeParts(25, ['a', 'b', 'c'], own({ a: 0, b: 0, c: 1 }));
    expect(parts[0]!.to).toBe(16.5);
  });
  it('one player’s hikers only means no split', () => {
    expect(timeParts(30, ['a', 'b'], own({ a: 1, b: 1 }))).toEqual([{ side: 1, from: 0, to: 30 }]);
  });
  it('another measure (Rafting’s distance) splits without rounding', () => {
    const parts = timeParts(1000, ['a', 'b', 'c'], own({ a: 0, b: 0, c: 1 }), {});
    expect(parts[0]!.to).toBeCloseTo(666.67, 1);
  });
});

describe('a game’s parts as it plays', () => {
  const owners = own({ a: 0, b: 0, c: 1 });
  it('waits at a new part until CONTINUE', () => {
    let run = newRun(owners, 30, ['a', 'b', 'c']);
    expect(sideNow(run)).toBe(0);
    expect(runAt(run, 19.9)).toBe(run);
    run = runAt(run, 20);
    expect(run).toMatchObject({ at: 1, wait: true });
    expect(sideNow(run)).toBe(1);
    run = resumeRun(run);
    expect(run.wait).toBe(false);
    // Past the end: still the last part.
    expect(runAt(run, 40)).toBe(run);
  });
  it('who’s in the part, and the roster with the rest after', () => {
    const run = runAt(newRun(owners, 30, ['a', 'b', 'c']), 25);
    expect(inPart(run, 'c')).toBe(true);
    expect(inPart(run, 'a')).toBe(false);
    expect(inPart(undefined, 'a')).toBe(true);
    expect(partFirst(run, ['a', 'b', 'c'])).toEqual(['c', 'a', 'b']);
  });
  it('a part cut short moves the later parts earlier', () => {
    const { run, by } = cutPart(newRun(owners, 30, ['a', 'b', 'c']), 8);
    expect(by).toBe(12);
    expect(run.parts).toEqual([
      { side: 0, from: 0, to: 8 },
      { side: 1, from: 8, to: 18 },
    ]);
  });
});

describe('counts by color (section 7.4)', () => {
  it('a player’s hikers are one team, keyed by their first hiker', () => {
    const teams = teamsOf(['a', 'b', 'c', 'd'], own({ a: 0, b: 1, c: 0, d: 1 }));
    expect(teams).toEqual({ a: 'a', b: 'b', c: 'a', d: 'b' });
    expect(teamLeads(teams, ['a', 'b', 'c', 'd'])).toEqual(['a', 'b']);
  });
  it('a player’s goal is the sum of their hikers’ goals', () => {
    const teams = teamsOf(['a', 'b', 'c'], own({ a: 0, b: 0, c: 1 }));
    expect(teamGoals({ a: 3, b: 4, c: 5 }, teams)).toEqual({ a: 7, c: 5 });
  });
  it('without pass and play every hiker is their own team', () => {
    expect(teamsOf(['a', 'b'])).toEqual({ a: 'a', b: 'b' });
  });
});

describe('every game has a way to run in pass and play', () => {
  it('each catalog entry says together, turns or time', () => {
    for (const m of MINIGAMES) expect(['together', 'turns', 'time']).toContain(m.coop);
  });
  it('the time games', () => {
    expect(
      MINIGAMES.filter((m) => m.coop === 'time')
        .map((m) => m.id)
        .sort(),
    ).toEqual(
      [
        'campCleanup',
        'cocoaCounter',
        'dodge',
        'leafRaker',
        'lineOff',
        'rafting',
        'trailBlocks',
        'train',
        'whackoon',
      ].sort(),
    );
  });
});

describe('the testing switch (section 7.4)', () => {
  const hiker = (id: string, color: string): MinigameHiker => ({ id, name: id, color, art: id });
  const four = [hiker('a', '#111'), hiker('b', '#222'), hiker('c', '#333'), hiker('d', '#444')];
  it('off: no teams', () => {
    expect(pretendTeams(four, {})).toBeUndefined();
  });
  it('on: the first two hikers are player 1’s, in their player’s color', () => {
    const teams = pretendTeams(four, { passAndPlay: 'on' })!;
    expect(teams.owners).toEqual({ a: 0, b: 0, c: 1, d: 1 });
    expect(pretendHikers(four, teams).map((h) => h.color)).toEqual([
      '#111',
      '#111',
      '#333',
      '#333',
    ]);
  });
  it('two hikers: one each', () => {
    expect(pretendTeams(four.slice(0, 2), { passAndPlay: 'on' })!.owners).toEqual({ a: 0, b: 1 });
  });
});
