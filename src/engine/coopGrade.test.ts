/**
 * Co-op's shared grade and who added what (92-co-op-shared-grade.md): one
 * letter a row and one grade for the party, whoever did what; the columns by
 * player and by hiker, counts only; their shares of a row; and XP counted by
 * hiker, adding up to the party's.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { countCrafted } from './counters';
import { coopColumns, hikerColumns, rowShares, sharePercent, type CoopColumn } from './coopScore';
import { createGame } from './newGame';
import { deserialize, serialize } from './save';
import { countedXp, hikeScore, type RowId } from './score';
import {
  fixtureGame,
  fixtureHiker,
  fixtureSection,
  hiker,
  ONLINE_PLAYERS,
  run,
} from './test/fixtures';
import type { GameState } from './types';
import { addPartyXp, gainXp, loseXp, partyOf, xpForLevel } from './xp';

/** ash and birch (Ana), cedar (Bo), dot (Cy), online. */
const three = (): GameState => fixtureGame({ online: [0, 0, 1, 2] });

const col = (over: Partial<CoopColumn>): CoopColumn => ({
  player: 0,
  name: 'Ana',
  colorId: 'orange',
  hikers: 1,
  passes: 0,
  attempts: 0,
  caps: 0,
  shared: 0,
  crafted: 0,
  injuries: 0,
  abandoned: 0,
  ...over,
});
const percents = (cols: CoopColumn[], row: RowId) => rowShares(cols, row)!.shares.map(sharePercent);

describe('92 section 1: one grade for the party', () => {
  it('one player’s hikers craft everything, or everyone does: the same letters and grade', () => {
    const craft = (by: readonly string[]) => {
      const s = three();
      s.summit = true;
      for (let i = 0; i < 12; i++) countCrafted(s, by[i % by.length]!, 'tool');
      return s;
    };
    const one = hikeScore(craft(['cedar']));
    const spread = hikeScore(craft(['ash', 'birch', 'cedar', 'dot']));
    const crafted = (card: typeof one) => card.rows.find((r) => r.id === 'crafted')!;
    expect(crafted(one).letter).not.toBeNull();
    expect(crafted(one).letter).toBe(crafted(spread).letter);
    expect(one.overall).toBe(spread.overall);
    expect(one.rows).toEqual(spread.rows);
  });

  it('a column has counts only: no letter, no grade, no pass or fail', () => {
    const s = three();
    const counts = [
      'abandoned',
      'attempts',
      'caps',
      'colorId',
      'crafted',
      'hikers',
      'injuries',
      'name',
      'passes',
      'player',
      'shared',
      'xp',
    ];
    for (const c of coopColumns(s)!) expect(Object.keys(c).sort()).toEqual(counts);
    for (const c of hikerColumns(s)!)
      expect(Object.keys(c).sort()).toEqual([...counts, 'hikerId'].sort());
  });
});

describe('92 section 2: the shares', () => {
  it('the mock-up’s numbers', () => {
    const cols = [
      col({ passes: 26, attempts: 30, caps: 50, shared: 5, crafted: 2, xp: 240 }),
      col({ passes: 7, attempts: 9, caps: 30, crafted: 12, xp: 150 }),
      col({ passes: 8, attempts: 9, caps: 11, crafted: 0, xp: 110 }),
    ];
    expect(percents(cols, 'challenges')).toEqual([63, 17, 20]);
    // Caps no hiker earned have a piece of their own.
    expect(percents(cols, 'caps')).toEqual([52, 31, 11]);
    expect(rowShares(cols, 'caps')!.shared).toBeCloseTo(5 / 96);
    // Someone who crafted nothing: 0%, not a missing share.
    expect(percents(cols, 'crafted')).toEqual([14, 86, 0]);
    expect(rowShares(cols, 'crafted')!.shared).toBe(0);
    expect(percents(cols, 'level')).toEqual([48, 30, 22]);
  });

  it('Days, and the penalties, have none', () => {
    const cols = [col({ xp: 1 }), col({ xp: 1 })];
    for (const row of ['days', 'injuries', 'abandoned'] as const)
      expect(rowShares(cols, row)).toBeNull();
  });

  it('a row with nothing in it: every share is 0', () => {
    expect(rowShares([col({}), col({})], 'crafted')).toEqual({ shares: [0, 0], shared: 0 });
  });

  it('BY HIKER’s columns add up to BY PLAYER’s, in their player’s color', () => {
    const s = three();
    s.score!.byHiker = {
      ash: { attempts: 17, passes: 15, capsGained: 28, crafted: 1, injuries: 0, xp: 130 },
      birch: { attempts: 13, passes: 11, capsGained: 22, crafted: 1, injuries: 1, xp: 110 },
      cedar: { attempts: 9, passes: 7, capsGained: 30, crafted: 12, injuries: 0, xp: 150 },
      dot: { attempts: 9, passes: 8, capsGained: 11, crafted: 0, injuries: 1, xp: 110 },
    };
    s.score!.sharedCaps = 5;
    s.score!.sharedXp = 20;
    s.party = { xp: 520, level: 3, points: 0 };
    s.hikers[1]!.status = 'abandoned';
    const players = coopColumns(s)!;
    const hikers = hikerColumns(s)!;
    expect(hikers.map((c) => [c.hikerId, c.player, c.colorId])).toEqual([
      ['ash', 0, 'orange'],
      ['birch', 0, 'orange'],
      ['cedar', 1, 'blue'],
      ['dot', 2, 'yellow'],
    ]);
    for (const p of players) {
      const mine = hikers.filter((h) => h.player === p.player);
      for (const key of [
        'hikers',
        'passes',
        'attempts',
        'caps',
        'shared',
        'crafted',
        'injuries',
        'abandoned',
        'xp',
      ] as const)
        expect(
          mine.reduce((n, h) => n + (h[key] ?? 0), 0),
          `${p.name} ${key}`,
        ).toBe(p[key]);
    }
    // What no hiker earned is in the first column only, both ways.
    expect(players.map((c) => [c.shared, c.sharedXp])).toEqual([
      [5, 20],
      [0, undefined],
      [0, undefined],
    ]);
    expect(hikers.map((c) => [c.shared, c.sharedXp])).toEqual([
      [5, 20],
      [0, undefined],
      [0, undefined],
      [0, undefined],
    ]);
  });
});

describe('92 section 3: XP by hiker', () => {
  const adds = (s: GameState) => expect(countedXp(s.score)).toBe(partyOf(s).xp);

  it('each hiker’s XP, with nobody’s, is the party’s: a level roll, a night’s fright, a Wonder', () => {
    let s = three();
    gainXp(s, hiker(s, 'ash'), xpForLevel(2), 'checkpoint', 'test');
    gainXp(s, hiker(s, 'cedar'), 7, 'reward', 'test');
    adds(s);
    expect(s.score!.byHiker!.ash!.xp).toBe(hiker(s, 'ash').xp);
    // A level's roll that gives XP is nobody's.
    s = run(s, { type: 'debug', op: { kind: 'forceRoll', outcome: 'xp' } }, { type: 'rollLevel' });
    expect(s.score!.sharedXp).toBeGreaterThan(0);
    adds(s);
    // A Wonder's.
    gainXp(s, hiker(s, 'dot'), BALANCE.wonders.lotOfXp, 'wonder', 'test');
    adds(s);
    // A night event takes some, more than that hiker had: the rest from what's nobody's.
    const shared = s.score!.sharedXp!;
    loseXp(s, hiker(s, 'cedar'), 9);
    adds(s);
    expect(s.score!.byHiker!.cedar!.xp).toBe(0);
    expect(s.score!.sharedXp).toBe(shared - 2);
    // All of it.
    loseXp(s, hiker(s, 'birch'), 9999);
    adds(s);
    expect(partyOf(s).xp).toBe(0);
  });

  it('a hike that starts with XP: that’s nobody’s', () => {
    const s = createGame({
      seed: 2,
      section: fixtureSection(),
      hikers: ['ash', 'dot'].map((id, i) => ({ ...fixtureHiker(id), player: i as 0 | 1 })),
      difficulty: 'blackDiamond',
      coop: { players: [ONLINE_PLAYERS[0]!, ONLINE_PLAYERS[1]!], order: 'normal' },
    });
    expect(partyOf(s).xp).toBeGreaterThan(0);
    expect(s.score!.sharedXp).toBe(partyOf(s).xp);
    addPartyXp(s, 3, 'dot');
    adds(s);
  });

  it('single player keeps none of it', () => {
    const s = fixtureGame();
    gainXp(s, hiker(s, 'ash'), 5, 'reward', 'test');
    expect(s.score).not.toHaveProperty('sharedXp');
    expect(s.score).not.toHaveProperty('byHiker');
  });

  it('a hike saved before XP was counted: Party level has no shares, for the rest of it', () => {
    const s = three();
    gainXp(s, hiker(s, 'ash'), 12, 'reward', 'test');
    countCrafted(s, 'ash', 'tool');
    delete s.score!.byHiker!.ash!.xp;
    const back = deserialize(serialize(s));
    if (!back.ok) throw new Error('the save didn’t load');
    const old = back.state;
    // XP it gains from here can't stand for the whole hike's, so it isn't counted.
    gainXp(old, hiker(old, 'dot'), 5, 'reward', 'test');
    expect(countedXp(old.score)).toBe(0);
    for (const cols of [coopColumns(old)!, hikerColumns(old)!]) {
      expect(cols.every((c) => c.xp === undefined)).toBe(true);
      expect(rowShares(cols, 'level')).toBeNull();
      // The other rows have theirs.
      expect(rowShares(cols, 'crafted')!.shares[0]).toBe(1);
    }
  });
});
