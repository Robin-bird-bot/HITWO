/** What the trail shows of an online hike (87-online-co-op.md, sections 4 to 6). */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../engine';
import type { PlayerIndex } from '../../engine/coop';
import { viewFor } from '../../engine/online';
import { done, end, game, plan, play, sit } from '../../engine/online/testing';
import {
  answersTo,
  doneLook,
  freeHikers,
  openWindow,
  planMarks,
  planningNow,
  playerChips,
  yourMove,
} from './trail';
import { onlineActions } from './translate';

const states = (s: GameState, away: number[] = []) => playerChips(s, away).map((c) => c.state);
const as = (s: GameState, p: PlayerIndex) => viewFor(s, p);

describe('what a tap becomes', () => {
  it('a move is planned, and ending a turn is DONE', () => {
    const s = as(game(), 1);
    expect(onlineActions(s, { type: 'move', hikerId: 'cedar', toTileId: 'L' })).toEqual([
      { type: 'planMove', hikerId: 'cedar', path: ['L'] },
    ]);
    // DONE and END say which round they're for.
    const round = '1-morning-0';
    expect(onlineActions(s, { type: 'endTurn' })).toEqual([{ type: 'done', player: 1, round }]);
    expect(onlineActions(s, { type: 'endPhase' })).toEqual([{ type: 'endPhase', round }]);
    expect(onlineActions(s, sit('cedar'))).toEqual([sit('cedar')]);
  });

  it('Move All plans this player’s hikers and asks for the others’', () => {
    const s = as(game(), 0);
    const all = onlineActions(s, {
      type: 'moveAll',
      hikerId: 'ash',
      toTileId: 'L',
      bring: ['birch', 'cedar', 'dot'],
    });
    expect(all).toEqual([
      { type: 'planMove', hikerId: 'ash', path: ['L'], bring: ['birch'] },
      { type: 'requestMove', hikerId: 'cedar', path: ['L'], by: 'ash' },
      { type: 'requestMove', hikerId: 'dot', path: ['L'], by: 'ash' },
    ]);
    // The host takes them in that order.
    const after = play(game(), ...all.map((a) => [0, a] as const));
    expect(Object.keys(after.coop!.plans!).sort()).toEqual(['ash', 'birch']);
    expect(Object.keys(after.coop!.requests!).sort()).toEqual(['cedar', 'dot']);
  });
});

describe('the players bar', () => {
  it('says who’s planning, done and away', () => {
    const s = game([0, 1, 2, 2]);
    expect(states(as(s, 0))).toEqual(['planning', 'planning', 'planning']);
    const one = play(s, done(1));
    expect(states(as(one, 0), [2])).toEqual(['planning', 'done', 'away']);
    expect(playerChips(as(one, 1), []).map((c) => c.me)).toEqual([false, true, false]);
  });

  it('marks who has pressed END', () => {
    const s = play(game(), end(1));
    expect(playerChips(as(s, 0), []).map((c) => c.end)).toEqual([false, true]);
  });
});

describe('the DONE button', () => {
  it('waits for the others, and takes it back', () => {
    const s = game([0, 1, 2, 2]);
    expect(doneLook(as(s, 0))).toEqual({ label: 'DONE', pressed: false, off: false });
    expect(doneLook(as(play(s, done(0)), 0))).toMatchObject({
      label: 'DONE · WAITING FOR 2 PLAYERS',
      pressed: true,
      off: false,
    });
    expect(doneLook(as(play(s, done(0), done(2)), 0)).label).toBe('DONE · WAITING FOR BO');
  });

  it('asks for an answer first', () => {
    const s = play(
      game(),
      [0, plan('ash', 'L')],
      [0, { type: 'requestMove', hikerId: 'cedar', path: ['L'], by: 'ash' }],
    );
    expect(doneLook(as(s, 1))).toMatchObject({ label: 'ANSWER ANA FIRST', off: true });
    expect(yourMove(as(s, 1))).toBe('asked:cedar');
    expect(yourMove(as(s, 0))).toMatch(/^plan:/);
  });
});

describe('planned moves on the map', () => {
  it('draws one arrow for a player’s hikers going the same way, with its cost', () => {
    const s = play(game(), [0, plan('ash', 'L', ['birch'])], [1, plan('cedar', 'M')]);
    const marks = planMarks(as(s, 1));
    expect(marks.map((m) => [m.hikers, m.from, m.to])).toEqual([
      [['ash', 'birch'], 'T', 'L'],
      [['cedar'], 'T', 'M'],
    ]);
    expect(marks[0]!.cost).toMatch(/^−\d Appetite$/);
    expect(marks[0]!.color).not.toBe(marks[1]!.color);
  });

  it('shows who’s been asked, then whether they’re coming', () => {
    const asked = play(
      game(),
      [0, plan('ash', 'L')],
      [0, { type: 'requestMove', hikerId: 'cedar', path: ['L'], by: 'ash' }],
      [0, { type: 'requestMove', hikerId: 'dot', path: ['L'], by: 'ash' }],
    );
    const grey = planMarks(as(asked, 0)).filter((m) => m.color === null);
    expect(grey.map((m) => m.asked)).toEqual(['CEDAR · REQUESTED', 'DOT · REQUESTED']);
    const yes = play(asked, [1, { type: 'answerRequest', hikerId: 'cedar', yes: true }]);
    expect(answersTo(as(asked, 0), as(yes, 0))).toEqual([{ hikerId: 'cedar', coming: true }]);
    const no = play(yes, [1, { type: 'answerRequest', hikerId: 'dot', yes: false }]);
    expect(answersTo(as(yes, 0), as(no, 0))).toEqual([{ hikerId: 'dot', coming: false }]);
    // Bo isn't told about their own answers.
    expect(answersTo(as(asked, 1), as(yes, 1))).toEqual([]);
  });
});

describe('what waits for this player', () => {
  it('goes quiet once they’re done, and comes back with a new round', () => {
    const s = game();
    const first = yourMove(as(s, 0));
    expect(planningNow(as(s, 0))).toBe(true);
    const after = play(s, [0, plan('ash', 'L')], done(0));
    expect(yourMove(as(after, 0))).toBeNull();
    const next = play(after, done(1));
    expect(yourMove(as(next, 0))).not.toBe(first);
    expect(yourMove(as(next, 0))).toMatch(/^plan:/);
  });

  it('a hiker with a plan or without an action isn’t free', () => {
    const s = play(game(), [0, plan('ash', 'L')], [0, sit('birch')]);
    expect(freeHikers(as(s, 0)).map((h) => h.id)).toEqual([]);
    expect(freeHikers(as(s, 1), 1).map((h) => h.id)).toEqual(['cedar', 'dot']);
    expect(openWindow(as(s, 0))).toBeNull();
  });
});
