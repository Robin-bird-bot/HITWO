/** Co-op's reels and points on screen (97-co-op-changes.md, section 7; 97-game-text.md, section 6). */
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { PlayerIndex } from '../../engine/coop';
import { addPoints, addRoll, setRolls, setTrinket, trinketOf } from '../../engine/points';
import { makeItem } from '../../engine/items/make';
import { viewFor } from '../../engine/online';
import { fixtureGame, run, trailGame } from '../../engine/test/fixtures';
import type { GameState } from '../../engine/types';
import { addPartyXp, xpForLevel } from '../../engine/xp';
import { dueBeforeCheckIn } from '../game/bigScreens';
import { startLevelNote } from '../levels/howHard';
import { partyProgress } from '../trails/partyProgress';
import { SkillTrails } from '../trails/SkillTrails';
import { LevelReel } from './LevelReel';
import {
  bandWords,
  nextReel,
  oddsChips,
  pickerPoints,
  reelHead,
  rollAfter,
  shareWords,
} from './reel';

const noop = () => {};
const pass = (owners: PlayerIndex[]) => fixtureGame({ coop: { order: 'normal', owners } });
const half = { n: 2, of: 4 };

const reel = (state: GameState, level: number, player: PlayerIndex) =>
  renderToStaticMarkup(
    createElement(LevelReel, {
      state,
      level,
      player,
      reduced: true,
      onRoll: noop,
      onGive: noop,
      onLanded: noop,
      onContinue: noop,
    }),
  );

describe('97 section 7: a player’s reel shows their share', () => {
  it('its small line names the share', () => {
    expect(shareWords(half)).toBe('2 of 4 hikers · half');
    expect(shareWords({ n: 1, of: 4 })).toBe('1 of 4 hikers · a quarter');
    expect(shareWords({ n: 3, of: 4 })).toBe('3 of 4 hikers · three quarters');
    expect(shareWords({ n: 1, of: 3 })).toBe('1 of 3 hikers · a third');
    expect(shareWords({ n: 4, of: 6 })).toBe('4 of 6 hikers · two thirds');
    expect(shareWords({ n: 2, of: 5 })).toBe('2 of 5 hikers · 2/5');
    expect(shareWords({ n: 1, of: 1 })).toBe('1 of 1 hiker · all');
  });

  it('the band and the chips are what this player’s roll gives', () => {
    expect(bandWords(5, half)).toBe('LEVEL 5 · 3 POINTS');
    expect(oddsChips(5, half)[0]!.label).toBe('+3 POINTS');
    // Single player's are as they were.
    expect(bandWords(3)).toBe('LEVEL 3 · 3 TO 4 POINTS');
  });

  it('over it: whose it is, their share, and the least when it lifts a roll', () => {
    const s = pass([0, 0, 1, 1]);
    expect(reelHead(s, 5, 1)).toEqual({
      title: 'BO’S REEL',
      share: '2 of 4 hikers · half',
      least: 'Level 5 gives you at least 3 points.',
    });
    expect(reelHead(s, 1, 0)).toEqual({ title: 'ANA’S REEL', share: '2 of 4 hikers · half' });
    expect(reelHead(fixtureGame(), 5, 0)).toBeUndefined();
  });

  it('a trinket is offered to that player’s hikers only', () => {
    const s = pass([0, 0, 1, 1]);
    setTrinket(s, 1, makeItem(s, 'luckyCoin'));
    expect(trinketOf(s, 0)).toBeUndefined();
    const html = reel(s, 2, 1);
    expect(html).toContain('WHO CARRIES IT?');
    expect(html).toContain('Cedar');
    expect(html).toContain('Dot');
    expect(html).not.toContain('Ash');
    expect(html).not.toContain('Birch');
  });

  it('single player’s reel has no name over it', () => {
    expect(reel(fixtureGame(), 2, 0)).not.toContain('’S REEL');
  });
});

describe('97 section 7: which reel comes next', () => {
  it('pass and play: level by level, each player in turn', () => {
    const s = pass([0, 0, 1, 1]);
    addRoll(s, 1);
    addRoll(s, 2);
    expect(nextReel(s, [0, 1], 0)).toEqual({ level: 1, player: 0 });
    setRolls(s, 0, [2]);
    expect(nextReel(s, [0, 1], 0)).toEqual({ level: 1, player: 1 });
    setRolls(s, 1, [2]);
    expect(nextReel(s, [0, 1], 0)).toEqual({ level: 2, player: 0 });
  });

  it('online: only this player’s, and a roll that’s in shows before the next one', () => {
    let s = fixtureGame({ online: [0, 0, 1, 1] });
    addRoll(s, 1);
    expect(nextReel(viewFor(s, 1), [1], 0)).toEqual({ level: 1, player: 1 });
    s = run(s, { type: 'debug', op: { kind: 'forceRoll', outcome: 2 } });
    s = run(s, { type: 'rollLevel', player: 0 });
    expect(rollAfter(s, [1], 0)).toBeNull();
    const mine = rollAfter(s, [0], 0)!;
    expect(mine.player).toBe(0);
    expect(nextReel(viewFor(s, 0), [0], 0)).toEqual({ level: 1, player: 0 });
    expect(nextReel(viewFor(s, 0), [0], mine.id)).toBeUndefined();
  });
});

describe('97 section 7: the points on screen are the player’s own', () => {
  /** Wyatt is player 1's and Mom is player 2's. */
  const treed = (mode: 'pass' | 'online'): GameState => {
    const owners: PlayerIndex[] = [0, 1];
    const s = trailGame(
      ['wyatt', 'mom'],
      mode === 'pass' ? { coop: { order: 'normal', owners } } : { online: owners },
    );
    addPartyXp(s, xpForLevel(3));
    s.phase = 'night';
    addPoints(s, 0, 3);
    addPoints(s, 1, 1);
    return s;
  };
  const trails = (s: GameState, hikerId: string) =>
    renderToStaticMarkup(
      createElement(SkillTrails, {
        state: s,
        hikerId,
        onPickHiker: noop,
        onAction: () => true,
        onClose: noop,
      }),
    );

  it('the party bar: the viewer’s', () => {
    const s = treed('online');
    expect(partyProgress(viewFor(s, 0)).points).toBe(3);
    expect(partyProgress(viewFor(s, 1)).points).toBe(1);
    const p = treed('pass');
    expect(partyProgress(p).points).toBe(3);
    p.coop!.holder = 1;
    expect(partyProgress(p).points).toBe(1);
  });

  it('the picker: everyone’s on one device, your own online', () => {
    expect(pickerPoints(treed('pass'))).toBe('Ana: 3 points. Bo: 1 point');
    expect(pickerPoints(viewFor(treed('online'), 1))).toBe('1 point to spend');
    const none = treed('pass');
    addPoints(none, 0, -3);
    addPoints(none, 1, -1);
    expect(pickerPoints(none)).toBeUndefined();
  });

  it('Skill Trails: YOUR POINTS on your own hiker', () => {
    const s = treed('pass');
    s.coop!.turn.at = `${s.day}-night`;
    const html = trails(s, 'wyatt');
    expect(html).toContain('YOUR POINTS: 3');
    expect(html).not.toMatch(/’S HIKER/);
  });

  it('Skill Trails: another player’s hiker is only to look at', () => {
    const s = treed('pass');
    const html = trails(s, 'mom');
    expect(html).toContain('BO’S HIKER');
    expect(html).toContain('YOUR POINTS: 3');
    expect(html).not.toContain('LEARN <span>');
    // Online too.
    expect(trails(viewFor(treed('online'), 1), 'wyatt')).toContain('ANA’S HIKER');
  });

  it('the camp’s picker comes up for a player with points, and not for one without', () => {
    let s = treed('online');
    s.party!.rollsBy = {};
    addPoints(s, 1, -1);
    s = run(s, { type: 'campRecap' });
    expect(dueBeforeCheckIn(viewFor(s, 0))).toBe('picker');
    expect(dueBeforeCheckIn(viewFor(s, 1))).toBeNull();
  });

  it('Black Diamond’s start names the player’s own points', () => {
    expect(startLevelNote({ difficulty: 'blackDiamond' }, 2)).toMatch(/ · 2 POINTS TO SPEND$/);
    expect(startLevelNote({ difficulty: 'blackDiamond' }, 1)).toMatch(/ · 1 POINT TO SPEND$/);
    expect(startLevelNote({ difficulty: 'blackDiamond' }, 0)).toBeUndefined();
    expect(startLevelNote({ difficulty: 'blackDiamond' })).toMatch(/ · 6 POINTS TO SPEND$/);
  });
});
