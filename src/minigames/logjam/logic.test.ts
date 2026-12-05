import { describe, expect, it } from 'vitest';
import { logjamBot } from './bot';
import { newLogjam, parse, result, room, slide, tick, type LogjamState } from './logic';
import { PUZZLES } from './puzzles';

describe('Logjam', () => {
  it('every puzzle in the bank is solved by its answer, in the moves it says', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      expect(PUZZLES[tier].length).toBeGreaterThanOrEqual(10);
      for (const p of PUZZLES[tier]) {
        let s: LogjamState = { ...newLogjam({ tier }, ['a'], 1), puzzle: p, logs: parse(p.board) };
        for (const [ch, d] of p.solution)
          s = slide(
            s,
            s.logs.findIndex((l) => l.ch === ch),
            d,
          );
        expect(s.done).toBe(true);
        expect(p.solution.length).toBe(p.moves);
      }
    }
  });

  it('harder tiers need more moves', () => {
    const least = (t: 1 | 2 | 3 | 4 | 5) => Math.min(...PUZZLES[t].map((p) => p.moves));
    expect(least(5)).toBeGreaterThan(least(3));
    expect(least(3)).toBeGreaterThan(least(1));
  });

  it('a log only slides into open water', () => {
    const logs = parse('ooooooDooooEDoAAFEDoooFooooBCCGGoBoo');
    const a = logs.findIndex((l) => l.ch === 'A');
    const [back, fwd] = room(logs, a);
    expect(back).toBeLessThanOrEqual(0);
    expect(fwd).toBe(0);
  });

  it('time running out fails the hiker', () => {
    let s = newLogjam({ tier: 1 }, ['a'], 1);
    for (let i = 0; i < 70 * 30 && !s.over; i++) s = tick(s, 1 / 30);
    expect(result(s).safe).toEqual([]);
  });

  it('the demo bot frees every canoe', () => {
    let s = newLogjam({ tier: 4 }, ['a', 'b'], 3);
    const mem = {};
    for (let i = 0; i < 200 * 30 && !s.over; i++) {
      const m = logjamBot(s, mem);
      if (m) s = slide(s, m.log, m.delta);
      s = tick(s, 1 / 30);
    }
    expect(result(s).safe).toEqual(['a', 'b']);
  });
});
