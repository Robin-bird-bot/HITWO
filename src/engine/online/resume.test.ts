/** CONTINUE HIKE on a saved online hike (93-co-op-continue-and-resume.md, section 2.4). */
import { describe, expect, it } from 'vitest';
import { playerColor } from '../../content/playerColors';
import type { CoopPlayers } from '../coop';
import { validateAction } from '../applyAction';
import { deserialize, serialize } from '../save';
import type { Action, GameState } from '../types';
import { validateAs } from './apply';
import { done, game, play } from './testing';

const players: CoopPlayers = [
  { passId: 'wyatt', name: 'Wyatt', colorId: 'pink' },
  { passId: 'jess', name: 'Jess', colorId: 'teal' },
];
const resume = (a: Partial<Extract<Action, { type: 'resumeOnline' }>> = {}): Action => ({
  type: 'resumeOnline',
  players,
  here: [0, 1],
  room: 'MAPLE 42',
  ...a,
});
const go = (s: GameState, a: Action = resume()) => play(s, [0, a]);

describe('resumeOnline', () => {
  it('gives the places this room’s names, colors and passes, and the hike its code', () => {
    const s = go(game());
    expect(s.coop?.players).toEqual(players);
    expect(s.coop?.room).toBe('MAPLE 42');
    // Who plays which hiker stays as the save has it.
    expect(s.coop?.owner).toEqual(game().coop?.owner);
    expect(s.hikers.map((h) => h.colorId)).toEqual(['pink', 'pink', 'teal', 'teal']);
    expect(s.hikers.map((h) => h.color)).toEqual(
      ['pink', 'pink', 'teal', 'teal'].map((c) => playerColor(c).shade),
    );
    expect(deserialize(serialize(s)).ok).toBe(true);
  });

  it('gives a player who’s here the hikers the host was playing for them', () => {
    const away = play(game(), [0, { type: 'playFor', player: 1 }]);
    expect(away.coop?.owner.cedar).toBe(0);
    const s = go(away);
    expect(s.coop?.owner.cedar).toBe(1);
    expect(s.coop?.out).toBeUndefined();
    // Not here: the host goes on playing them, in their own player's color.
    const still = go(away, resume({ here: [0] }));
    expect(still.coop?.owner.cedar).toBe(0);
    expect(still.coop?.out).toEqual([1]);
    expect(still.hikers.find((h) => h.id === 'cedar')?.colorId).toBe('teal');
  });

  it('leaves the hikers of a player who left for good with the host', () => {
    const left = play(game([0, 0, 1, 2]), [0, { type: 'leaveHike', player: 2 }]);
    const three = [...players, left.coop!.players[2]!] as unknown as CoopPlayers;
    const s = go(left, resume({ players: three, here: [0, 1, 2] }));
    expect(s.coop?.left).toEqual([2]);
    expect(s.coop?.owner.dot).toBe(0);
  });

  it('leaves the round as it was: a DONE pressed before the save still counts', () => {
    const s = go(play(game(), done(1)), resume({ here: [0] }));
    expect(s.coop?.done).toEqual([1]);
  });

  it('is only for an online hike, its own number of places, and its host', () => {
    const s = game();
    expect(validateAs(s, resume(), 0)).toBeNull();
    expect(validateAs(s, resume(), 1)).toContain('Only');
    expect(validateAs(s, resume({ here: [1] }), 0)).toBe('The host has to be here.');
    const three = [...players, players[1]] as unknown as CoopPlayers;
    expect(validateAs(s, resume({ players: three }), 0)).toBe('This hike is for another party.');
    const alone = structuredClone(s);
    delete alone.coop;
    expect(validateAction(alone, resume())).toBe('Only in online co-op.');
    const over = play(s, [0, { type: 'cashOut' }]);
    expect(validateAs(over, resume(), 0)).toBe('This hike is over.');
  });
});
