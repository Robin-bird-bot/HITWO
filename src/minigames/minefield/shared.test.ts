/** Minefield with turns that go round the players (docs/design/88-minigames-online.md, section 6). */
import { describe, expect, it } from 'vitest';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import { minefieldBot } from './bot';
import {
  canPlay,
  front,
  MINEFIELD_RULES as RULES,
  newMinefield,
  result,
  type MinefieldState,
} from './logic';

const SEATS = { ana: 0, abe: 0, bo: 1, cy: 2 };
const game = (seed = 5, tier: 1 | 2 | 3 = 2) =>
  newMinefield({ tier, seats: SEATS }, ['ana', 'abe', 'bo', 'cy'], seed);
/** Someone's mow: a clear square, or a pile. */
const cellOf = (s: MinefieldState, pile: boolean) =>
  s.open.findIndex((o, i) => !o && !s.flags[i] && s.holes![i] === pile);
const mow = (s: MinefieldState, pile = false) =>
  RULES.act(s, { k: 'mow', cell: s.holes ? cellOf(s, pile) : 0 }, SEATS[front(s) as 'ana']);

describe('Minefield together', () => {
  it('goes round the players: their first hikers, then their second ones, then again', () => {
    let s = game(5, 3);
    expect(s.order).toEqual(['ana', 'bo', 'cy', 'abe']);
    const ups: string[] = [];
    for (let k = 0; k < 6 && !s.over; k++) {
      ups.push(front(s)!);
      s = mow(s);
    }
    expect(ups.slice(0, 5)).toEqual(['ana', 'bo', 'cy', 'abe', 'ana'].slice(0, ups.length));
  });

  it('only the player whose hiker is up can mow or bag', () => {
    const s = game();
    expect(front(s)).toBe('ana');
    expect(RULES.act(s, { k: 'mow', cell: 0 }, 1)).toBe(s);
    expect(RULES.act(s, { k: 'bag', cell: 3 }, 2)).toBe(s);
    // Someone looking on.
    expect(RULES.act(s, { k: 'mow', cell: 0 }, 3)).toBe(s);
    // A bag isn't a turn; a mow is.
    const bagged = RULES.act(s, { k: 'bag', cell: 3 }, 0);
    expect(bagged.flags[3]).toBe(true);
    expect(front(bagged)).toBe('ana');
    expect(front(RULES.act(bagged, { k: 'mow', cell: 40 }, 0))).toBe('bo');
    expect(canPlay(bagged, 0)).toBe(true);
    expect(canPlay(bagged, 1)).toBe(false);
  });

  it('the one who’s up steps in the pile, and is skipped from then on', () => {
    let s = mow(game());
    expect(front(s)).toBe('bo');
    s = mow(s, true);
    expect(s.fell).toEqual(['bo']);
    expect(s.holes![s.fellAt[0]!]).toBe(true);
    expect(front(s)).toBe('cy');
    s = mow(mow(mow(s, true), true), true);
    expect(s.fell).toEqual(['bo', 'cy', 'abe', 'ana']);
    expect(s.over).toBe(true);
    expect(front(s)).toBeUndefined();
    expect(result(s).safe).toEqual([]);
  });

  it('a second press in one turn does nothing, on any device', () => {
    const t = sharedTable(game(), RULES, [0, 1, 2]);
    t.act(0, { k: 'mow', cell: 0 });
    t.act(0, { k: 'mow', cell: 62 });
    t.run(6);
    const [a, b, c] = t.sims.map((s) => s.now());
    expect(front(a!)).toBe('bo');
    expect(a!.open[62]).toBe(false);
    expect(b).toEqual(a);
    expect(c).toEqual(a);
  });

  it('has one clock, and time up fails who’s still in', () => {
    const s = game();
    const t = sharedTable(s, RULES, [0, 1]);
    t.run(Math.ceil((s.timeSec! + 1) / RULES.sec));
    for (const sim of t.sims) {
      expect(sim.now().over).toBe(true);
      expect(sim.now().won).toBe(false);
      expect(sim.now().turns!.timeLeft).toBe(0);
    }
  });

  it('ends the same on three devices, and can be sent', () => {
    for (const seed of [2, 5, 9]) {
      const ends = playShared(game(seed), RULES, minefieldBot, {
        trips: [0, 1, 2],
        sec: 200,
        seed,
      });
      expect(ends[0]!.over).toBe(true);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });

  it('one device: no turns, and the front of the line mows until they step in a pile', () => {
    const s = newMinefield({ tier: 1 }, ['ana', 'abe', 'bo'], 5);
    expect(s.turns).toBeUndefined();
    expect(s.order).toEqual(['ana', 'abe', 'bo']);
    const after = RULES.act(s, { k: 'mow', cell: 0 }, 0);
    expect(front(after)).toBe('ana');
    expect(RULES.step(after, 1)).toBe(after);
  });
});
