/** What an online hike says out loud as the others play (87-online-co-op.md, sections 4.3 to 4.7). */
import { describe, expect, it } from 'vitest';
import type { Action, GameState } from '../../../engine';
import type { PlayerIndex } from '../../../engine/coop';
import { applyAs, viewFor } from '../../../engine/online';
import { game, plan, play, sit } from '../../../engine/online/testing';
import { hiker } from '../../../engine/test/fixtures';
import { shopKey, soldOutToast, toastsFor } from './hikeNews';

/** The toasts player `me` sees when `by` does this. */
const heard = (s: GameState, by: PlayerIndex, action: Action, me: PlayerIndex) =>
  toastsFor(action, viewFor(s, me), viewFor(applyAs(s, action, by), me), by);

const done = (player: PlayerIndex): Action => ({ type: 'done', player });

describe('the toasts', () => {
  it('HERE WE GO on every device, once the last DONE sets the moves off', () => {
    const s = play(game(), [0, plan('ash', 'L')]);
    expect(heard(s, 0, done(0), 0)).toEqual([]);
    const waiting = play(s, [0, done(0)]);
    for (const me of [0, 1] as const) {
      expect(heard(waiting, 1, done(1), me)).toEqual([{ text: 'HERE WE GO', big: true }]);
    }
  });

  it('and not when nobody had a move to make', () => {
    const s = play(game(), [0, sit('ash')], [0, done(0)]);
    expect(heard(s, 1, done(1), 0)).toEqual([]);
  });

  it('a gift is told to the hiker’s owner alone', () => {
    const s = game();
    hiker(s, 'ash').inventory.resources = { wood: 2 };
    const give: Action = {
      type: 'give',
      fromId: 'ash',
      toId: 'cedar',
      resource: 'wood',
      count: 2,
    };
    expect(heard(s, 0, give, 1)).toEqual([{ text: 'Ana gave Cedar 2 Wood.' }]);
    expect(heard(s, 0, give, 0)).toEqual([]);
    // Between two of one player's own hikers it's nobody's news.
    expect(heard(s, 0, { ...give, toId: 'birch' }, 1)).toEqual([]);
  });

  it('COMING and STAYING go to whoever asked', () => {
    const asked = play(
      game(),
      [0, plan('ash', 'L')],
      [0, { type: 'requestMove', hikerId: 'cedar', path: ['L'], by: 'ash' }],
      [0, { type: 'requestMove', hikerId: 'dot', path: ['L'], by: 'ash' }],
    );
    const answer = (hikerId: string, yes: boolean): Action => ({
      type: 'answerRequest',
      hikerId,
      yes,
    });
    expect(heard(asked, 1, answer('cedar', true), 0).map((t) => t.title)).toEqual([
      'CEDAR · COMING',
    ]);
    expect(heard(asked, 1, answer('dot', false), 0).map((t) => t.title)).toEqual(['DOT · STAYING']);
    expect(heard(asked, 1, answer('cedar', true), 1)).toEqual([]);
  });

  it('a vote turned down says what it was about, but not when its asker takes it back', () => {
    const s = play(game(), [1, { type: 'abandon', hikerId: 'dot' }]);
    const no = (player: PlayerIndex): Action => ({ type: 'vote', player, yes: false });
    expect(heard(s, 0, no(0), 1)).toEqual([{ text: 'Ana isn’t ready to abandon the hike.' }]);
    expect(heard(s, 1, no(1), 0)).toEqual([]);
  });
});

describe('the last one in a shop', () => {
  it('two reaches for one thing have one key, and nothing else has it', () => {
    const s = game();
    const buy = (hikerId: string, offerId: string): Action => ({ type: 'buy', hikerId, offerId });
    expect(shopKey(buy('ash', 'item-0'), s)).toBe(shopKey(buy('cedar', 'item-0'), s));
    expect(shopKey(buy('ash', 'item-1'), s)).not.toBe(shopKey(buy('ash', 'item-0'), s));
    expect(shopKey(sit('ash'), s)).toBeNull();
  });

  it('says who got it', () => {
    expect(soldOutToast(viewFor(game(), 1), 0)).toEqual({
      title: 'SOLD OUT',
      text: 'Ana got the last one. Your caps are back.',
    });
  });
});
