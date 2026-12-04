import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { lineOffBot } from './bot';
import { newLineOff, result, tick, turn, type LineOffState } from './logic';

const LO = BALANCE.minigames.lineOff;

function run(s0: LineOffState, seed: number, bot: boolean): LineOffState {
  let s = s0;
  const mem = {};
  const rng = seedRng(seed);
  for (let t = 0; !s.over && t < 200; t += 1 / 60) {
    if (bot) {
      const d = lineOffBot(s, mem, rng, t);
      if (d) s = turn(s, d);
    }
    s = tick(s, 1 / 60);
  }
  return s;
}

describe('Line-Off', () => {
  it('both lines start the same length, the party’s hikers at the front', () => {
    const s = newLineOff({ tier: 1 }, ['a', 'b', 'c'], 1);
    expect(s.party.cells).toHaveLength(3 + LO.startExtra);
    expect(s.ants.cells).toHaveLength(3 + LO.startExtra);
    expect(s.food).toHaveLength(LO.food);
  });

  it('no turning straight back; at most two turns queued', () => {
    let s = newLineOff({ tier: 1 }, ['a'], 2);
    expect(turn(s, 'left')).toBe(s);
    s = turn(turn(s, 'up'), 'left');
    expect(s.party.queue).toEqual(['up', 'left']);
    expect(turn(s, 'down')).toBe(s);
  });

  it('a party that never steers crashes into the wall and loses length (never its hikers)', () => {
    let s = newLineOff({ tier: 1 }, ['a', 'b'], 3);
    s = { ...s, party: { ...s.party, cells: [...s.party.cells, [0, 0], [0, 1], [0, 2], [0, 3]] } };
    const long = s.party.cells.length;
    for (
      let k = 0;
      k < 60 * 8 && !s.events.some((e) => e.kind === 'crash' && e.who === 'party');
      k++
    )
      s = tick(s, 1 / 60);
    expect(s.party.cells.length).toBeLessThan(long);
    expect(s.party.cells.length).toBeGreaterThanOrEqual(2);
  });

  it('at the end everyone passes if the party is longer, or everyone fails', () => {
    const s = newLineOff({ tier: 1 }, ['a', 'b'], 4);
    const longer = tick(
      { ...s, left: 0.001, party: { ...s.party, cells: [...s.party.cells, [0, 0]] } },
      0.01,
    );
    expect(result(longer).safe).toEqual(['a', 'b']);
    expect(result(tick({ ...s, left: 0.001 }, 0.01)).safe).toEqual([]);
  });

  it('the bot beats the Tier I ants most of the time, and the Tier V ants are tougher', () => {
    let easy = 0;
    let hard = 0;
    for (let seed = 1; seed <= 8; seed++) {
      easy += run(newLineOff({ tier: 1 }, ['a', 'b', 'c'], seed), seed, true).won ? 1 : 0;
      hard += run(newLineOff({ tier: 5 }, ['a', 'b', 'c'], seed), seed, true).won ? 1 : 0;
    }
    expect(easy).toBeGreaterThanOrEqual(6);
    expect(hard).toBeLessThanOrEqual(easy);
  });
});
