import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { cairnStackerBot } from './bot';
import {
  drop,
  keepGoing,
  newCairnStacker,
  result,
  take,
  tick,
  type CairnStackerState,
} from './logic';

const CS = BALANCE.minigames.cairnStacker;
const POOL = ['wood', 'stone'];

/** Slide until the row's left edge is at `x`, then drop. */
function dropAt(s: CairnStackerState, x: number): CairnStackerState {
  for (let i = 0; i < 400 && s.moving.x !== x; i++) s = tick(s, 0.02);
  return drop(s);
}

describe('Cairn Stacker', () => {
  it('trims the stones that miss the row below, and topples when nothing lines up', () => {
    let s = newCairnStacker({ tier: 1 }, ['a'], POOL, 3);
    s = dropAt(s, 2);
    expect(s.rows).toEqual([{ left: 2, width: 4 }]);
    s = dropAt(s, 3);
    expect(s.rows[1]).toEqual({ left: 3, width: 3 });
    expect(s.fallen.length).toBe(1);
    s = dropAt(s, 1);
    expect(s.rows[2]).toEqual({ left: 3, width: 1 });
    s = dropAt(s, 8);
    expect(s.phase).toBe('fell');
  });

  it('offers the small prize at row 4: take it and it is banked', () => {
    let s = newCairnStacker({ tier: 1 }, ['a', 'b'], POOL, 5);
    for (let r = 0; r < CS.prizeRows.small; r++) s = dropAt(s, s.rows[0]?.left ?? 2);
    expect(s.phase).toBe('offer');
    expect(s.potSize).toBe('small');
    s = take(s);
    expect(result(s).wins?.a?.resources?.length).toBe(BALANCE.minigames.prizes.resources.small[1]);
  });

  it('keeping on and toppling loses the pot', () => {
    let s = newCairnStacker({ tier: 1 }, ['a'], POOL, 5);
    for (let r = 0; r < CS.prizeRows.small; r++) s = dropAt(s, s.rows[0]?.left ?? 2);
    s = keepGoing(s);
    s = dropAt(s, 5);
    expect(s.rows[4]).toEqual({ left: 5, width: 1 });
    s = dropAt(s, 0);
    expect(s.phase).toBe('fell');
    for (let i = 0; i < 100 && !s.over; i++) s = tick(s, 0.05);
    expect(s.over).toBe(true);
    expect(result(s).wins?.a).toEqual({});
  });

  it('the top banks a big prize', () => {
    let s = newCairnStacker({ tier: 1 }, ['a'], POOL, 8);
    while (s.phase !== 'top') {
      s = s.phase === 'offer' ? keepGoing(s) : dropAt(s, s.rows[0]?.left ?? 2);
    }
    const w = result(s).wins!.a!;
    expect((w.resources?.length ?? 0) + (w.energy ?? 0) + (w.appetite ?? 0)).toBeGreaterThan(0);
  });

  it('the demo bot wins something at Tier I most of the time', () => {
    let wins = 0;
    for (let seed = 1; seed <= 10; seed++) {
      let s = newCairnStacker({ tier: 1 }, ['a'], POOL, seed);
      const mem = {};
      const rng = seedRng(seed);
      for (let i = 0; i < 6000 && !s.over; i++) {
        const a = cairnStackerBot(s, mem, rng);
        if (a === 'drop') s = drop(s);
        else if (a === 'take') s = take(s);
        else if (a === 'keep') s = keepGoing(s);
        s = tick(s, 1 / 60);
      }
      if (Object.keys(result(s).wins?.a ?? {}).length) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(7);
  });
});
