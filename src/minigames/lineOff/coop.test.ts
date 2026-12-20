/**
 * Line-Off in pass and play (72-pass-and-play.md, section 7.3): the clock
 * split into the players' parts, standing still at a new part until the
 * handoff (both lines, the clock and the steering), then going on from the
 * same moment. The length to beat stays the party's.
 */
import { describe, expect, it } from 'vitest';
import { resumeRun } from '../coop';
import { newLineOff, result, tick, turn, type LineOffState } from './logic';

const DT = 1 / 60;
// Ann and Bea are player 1's, Cal is player 2's.
const ORDER = ['ann', 'bea', 'cal'];
const OWNERS = { ann: 0, bea: 0, cal: 1 } as const;

const run = (s0: LineOffState, seconds: number) => {
  let s = s0;
  for (let t = 0; t < seconds - 1e-9 && !s.over && !s.coop?.wait; t += DT) s = tick(s, DT);
  return s;
};
const game = () => newLineOff({ tier: 1, clockSec: 30, coop: OWNERS }, ORDER, 1);

describe('Line-Off in pass and play', () => {
  it('splits the clock by each player’s share of the hikers: 30 s at 2 + 1 is 20 and 10', () => {
    expect(game().coop?.parts).toEqual([
      { side: 0, from: 0, to: 20 },
      { side: 1, from: 20, to: 30 },
    ]);
    // 3 + 1 at the full 60 s: 45 and 15.
    const four = newLineOff(
      { tier: 1, coop: { ...OWNERS, dot: 0 } },
      ['ann', 'bea', 'dot', 'cal'],
      1,
    );
    expect(four.coop?.parts.map((p) => p.to - p.from)).toEqual([45, 15]);
  });

  it('stands still at the next part until the handoff, then goes on from the same moment', () => {
    let s = run(game(), 25);
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(1);
    expect(s.time).toBeGreaterThanOrEqual(20);
    expect(s.time).toBeLessThan(20.1);
    // The lines, the clock and the steering all wait.
    expect(tick(s, DT)).toBe(s);
    expect(turn(s, 'up')).toBe(s);
    s = { ...s, coop: resumeRun(s.coop!) };
    const ants = s.ants.cells;
    const left = s.left;
    s = run(s, 2);
    expect(s.coop?.wait).toBe(false);
    expect(s.left).toBeCloseTo(left - 2, 1);
    expect(s.ants.cells).not.toEqual(ants);
    const across = s.party.dir === 'up' || s.party.dir === 'down' ? 'left' : 'up';
    expect(turn(s, across).party.queue).toEqual([across]);
  });

  it('the length to beat stays the party’s: everyone passes or everyone fails together', () => {
    let s = run(game(), 40);
    s = run({ ...s, coop: resumeRun(s.coop!) }, 40);
    expect(s.over).toBe(true);
    const r = result(s);
    expect(r.safe.length === 0 || r.safe.length === ORDER.length).toBe(true);
  });

  it('one player’s hikers only: no split, as today', () => {
    const s = newLineOff({ tier: 1, clockSec: 30, coop: { ann: 0, bea: 0 } }, ['ann', 'bea'], 1);
    expect(s.coop?.parts).toEqual([{ side: 0, from: 0, to: 30 }]);
    const end = run(s, 40);
    expect(end.coop?.wait).toBe(false);
    expect(end.over).toBe(true);
  });
});
