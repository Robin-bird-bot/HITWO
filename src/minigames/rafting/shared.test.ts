/** Rafting with a paddle each (docs/design/88-minigames-online.md, section 2). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import { raftingBot } from './bot';
import { newRafting, pushOf, RAFTING_RULES, result } from './logic';

const S = BALANCE.minigames.rafting.stroke;
const game = (seats: Record<string, number>, seed = 3) =>
  newRafting({ tier: 1, seats }, Object.keys(seats), seed);
const sides = (seats: Record<string, number>) =>
  Object.fromEntries(Object.entries(game(seats).paddles!).map(([seat, p]) => [seat, p.side]));

describe('Rafting together', () => {
  it('deals the paddles: a side each, then two a side; the first player’s has one with 3', () => {
    expect(sides({ a: 0, b: 0, c: 1, d: 1 })).toEqual({ 0: -1, 1: 1 });
    expect(sides({ a: 0, b: 0, c: 1, d: 2 })).toEqual({ 0: -1, 1: 1, 2: 1 });
    expect(sides({ a: 0, b: 1, c: 2, d: 3 })).toEqual({ 0: -1, 1: 1, 2: 1, 3: -1 });
    // Only one player has hikers in it: both sides, as on one device.
    expect(sides({ a: 2, b: 2 })).toEqual({ 2: 0 });
  });

  it('a paddle pushes away from its side, whichever way its player presses', () => {
    const s = game({ a: 0, b: 1 });
    for (const dir of [-1, 1] as const) {
      expect(RAFTING_RULES.act(s, { dir }, 0).vx).toBe(S.push);
      expect(RAFTING_RULES.act(s, { dir }, 1).vx).toBe(-S.push);
    }
    const alone = game({ a: 1 });
    expect(RAFTING_RULES.act(alone, { dir: -1 }, 1).vx).toBe(-S.push);
    expect(RAFTING_RULES.act(alone, { dir: 1 }, 1).vx).toBe(S.push);
    // One with no hikers in it only looks on.
    expect(RAFTING_RULES.act(s, { dir: 1 }, 3)).toBe(s);
    expect(RAFTING_RULES.act(alone, { dir: 1 }, 0)).toBe(alone);
  });

  it('both sides at once cancel out, and each paddle dips', () => {
    const t = sharedTable(game({ a: 0, b: 1 }), RAFTING_RULES, [0, 6]);
    t.run(20);
    t.act(0, { dir: 1 });
    t.act(1, { dir: 1 });
    t.run(20);
    for (const sim of t.sims) {
      const s = sim.now();
      expect(s.vx).toBe(0);
      expect(s.strokes).toBe(2);
      expect(s.paddles![0]!.at).toBe(s.paddles![1]!.at);
    }
  });

  it('bots with a side each bring the raft in, the same on every device', () => {
    let docked = 0;
    for (const seed of [1, 2, 3, 4]) {
      const ends = playShared(
        game({ a: 0, b: 1, c: 1, d: 2 }, seed),
        RAFTING_RULES,
        (s, seat, mem, rng, time) => {
          const dir = raftingBot(s, mem, rng, time);
          return dir !== null && dir === pushOf(s, seat, dir) ? { dir } : null;
        },
        { sec: 90, seed },
      );
      expect(ends[0]!.over).toBe(true);
      for (const e of ends) expect(e).toEqual(ends[0]);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
      if (result(ends[0]!).passing!.moveOn.length === 4) docked++;
    }
    expect(docked).toBeGreaterThanOrEqual(2);
  });
});
