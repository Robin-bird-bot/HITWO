/** The host's hike from the room's picks (87-online-co-op.md, section 3). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { TREES_BY_HIKER } from '../../content/trails/trees';
import { createGame } from '../../engine/newGame';
import { applySelect, newSelect, type SelectShared } from '../../net/selectRules';
import { initialSession, type Seat, type SessionState } from '../../net/session';
import { DEFAULT_SETUP, newSettings } from '../../net/roomSettings';
import { hikersOf, levelOf, playersOf } from './onlineHike';

const [A, B, C] = BALANCE.keys.openFromStart as [string, string, string];
const seat = (name: string, colorId: string) =>
  ({
    card: { name, portrait: 'finn', colorId },
    unlocked: [],
    pass: `pass-${colorId}`,
  }) as unknown as Seat;

describe('the room’s hike', () => {
  const state: SessionState = {
    ...initialSession({ name: 'Wyatt', portrait: 'finn', colorId: 'orange' }, ['orange']),
    seats: [seat('Wyatt', 'orange'), seat('Mom', 'blue'), seat('', 'yellow')],
  };
  const pick = (s: SelectShared, who: number, party: (string | null)[]) => {
    const starts = Object.fromEntries(
      party.flatMap((id) => (id ? [[id, TREES_BY_HIKER.get(id)!.trees[0]!.id]] : [])),
    );
    return applySelect(s, who, { op: 'mine', party, starts }, []);
  };
  let s = newSelect(['orange', 'blue', 'yellow']);
  s = pick(s, 0, [A, null, null, null]);
  s = pick(s, 1, [null, null, B, null]);
  s = pick(s, 2, [null, null, null, C]);
  s = applySelect(s, 2, { op: 'color', colorId: 'purple' }, []);

  it('has everyone by name and pass, and each in the color they picked', () => {
    expect(playersOf(state, s, 'p1')).toEqual([
      { passId: 'p1', name: 'Wyatt', colorId: 'orange' },
      { passId: 'pass-blue', name: 'Mom', colorId: 'blue' },
      { passId: 'pass-yellow', name: 'Player 3', colorId: 'purple' },
    ]);
  });

  it('each hiker is their spot’s player’s, in their color; an empty spot leaves nobody', () => {
    const hikers = hikersOf(s);
    expect(hikers.map((h) => [h.id, h.player, h.colorId])).toEqual([
      [A, 0, 'orange'],
      [B, 1, 'blue'],
      [C, 2, 'purple'],
    ]);
    const game = createGame({
      seed: 3,
      hikers,
      coop: { players: playersOf(state, s, 'p1'), order: 'normal', mode: 'online' },
    });
    expect(game.coop).toMatchObject({ mode: 'online', owner: { [A]: 0, [B]: 1, [C]: 2 } });
  });
});

describe('the settings board’s level, for the hike', () => {
  const board = newSettings(DEFAULT_SETUP, 2);
  it('a level and its length', () => {
    expect(levelOf({ ...board, level: 'medium', length: 'full' })).toEqual({
      difficulty: 'medium',
      length: 'full',
    });
    // Hard has one length, whatever Medium's was.
    expect(levelOf({ ...board, level: 'hard', length: 'normal' })).toEqual({
      difficulty: 'hard',
      length: 'full',
    });
  });
  it('Custom: the picked preset’s rules, on Medium as in the menu', () => {
    const custom = { ...board, level: 'custom' as const, presets: ['Speedy'] };
    expect(levelOf({ ...custom, preset: 0 })).toEqual({
      difficulty: 'medium',
      length: 'normal',
      custom: { rules: board.rules, preset: 'Speedy' },
    });
    expect(levelOf({ ...custom, preset: null }).custom?.preset).toBeNull();
  });
});
