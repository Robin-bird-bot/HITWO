/**
 * Rafting in pass and play (72-pass-and-play.md, section 7.3): the river split
 * into the players' parts by distance, a hit costing only the part's player's
 * lives, standing still at a new part until the handoff, and the raft handed
 * to the other player when a player is out. The dock stays the party's.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { resumeRun } from '../coop';
import { livesLeft, newRafting, result, stroke, tick, type RaftingState } from './logic';

const R = BALANCE.minigames.rafting;
const DT = 1 / 60;
// Ann and Bea are player 1's, Cal is player 2's.
const ORDER = ['ann', 'bea', 'cal'];
const OWNERS = { ann: 0, bea: 0, cal: 1 } as const;

const run = (s0: RaftingState, sec: number) => {
  let s = s0;
  for (let t = 0; t < sec - 1e-9 && !s.over && !s.coop?.wait; t += DT) s = tick(s, DT);
  return s;
};
/** An empty river 900 long (10 s at Tier I's pace). */
const game = (): RaftingState => ({
  ...newRafting({ tier: 1, distance: 900, coop: OWNERS }, ORDER, 1),
  things: [],
});
/** A rock right on the raft, after any safety. */
const rockOn = (s: RaftingState): RaftingState => ({
  ...s,
  safeFor: 0,
  things: [{ kind: 'rock', size: 'm', at: s.traveled + 1, x: s.x, w: 2 * R.rocks.r.m, row: 0 }],
});
const resume = (s: RaftingState): RaftingState => ({ ...s, coop: resumeRun(s.coop!) });

describe('Rafting in pass and play', () => {
  it('splits the river by each player’s share of the hikers: 900 at 2 + 1 is 600 and 300', () => {
    expect(game().coop?.parts).toEqual([
      { side: 0, from: 0, to: 600 },
      { side: 1, from: 600, to: 900 },
    ]);
  });

  it('a hit costs only the part’s player’s lives, in line order', () => {
    const s = tick(rockOn(game()), DT);
    expect(s.lost).toEqual(['ann']);
    expect(s.lastHit?.hikerId).toBe('ann');
  });

  it('stands still at the next part until the handoff, then the next player paddles on', () => {
    let s = run(game(), 8);
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(1);
    expect(s.traveled).toBeGreaterThanOrEqual(600);
    // Nothing moves while it waits, and a stroke waits too.
    expect(tick(s, DT)).toBe(s);
    expect(stroke(s, 1)).toBe(s);
    s = resume(s);
    const from = s.traveled;
    s = tick(rockOn(s), DT);
    expect(s.traveled).toBeGreaterThan(from);
    expect(s.lost).toEqual(['cal']);
  });

  it('a player with nobody left hands the raft on from there; the dock stays where it is', () => {
    let s = run(game(), 2);
    s = tick(rockOn(s), DT);
    s = tick(rockOn(s), DT);
    expect(s.lost).toEqual(['ann', 'bea']);
    expect(s.over).toBe(false);
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(1);
    const x = s.traveled;
    expect(s.coop?.parts).toEqual([
      { side: 0, from: 0, to: x },
      { side: 1, from: x, to: 900 },
    ]);
    expect(s.distance).toBe(900);
    // Cal takes it to the dock: everyone passes.
    s = run(resume(s), 20);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(ORDER);
  });

  it('the last player out with a life left before them: the raft goes back to the first player', () => {
    let s = run(game(), 8);
    s = tick(rockOn(resume(s)), DT);
    expect(s.lost).toEqual(['cal']);
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(2);
    expect(s.coop?.parts.map((p) => p.side)).toEqual([0, 1, 0]);
    expect(s.coop?.parts.at(-1)?.to).toBe(900);
    // Ann takes the next hit.
    s = tick(rockOn(resume(s)), DT);
    expect(s.lost).toEqual(['cal', 'ann']);
  });

  it('nobody left: it ends, and everyone fails', () => {
    let s = run(game(), 1);
    for (let k = 0; k < 6 && !s.over; k++) {
      if (s.coop?.wait) s = resume(s);
      s = tick(rockOn(s), DT);
    }
    expect(livesLeft(s)).toEqual([]);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual([]);
  });

  it('one player’s hikers only: no split, as today', () => {
    const s = newRafting({ tier: 1, distance: 900, coop: { ann: 0, bea: 0 } }, ['ann', 'bea'], 1);
    expect(s.coop?.parts).toEqual([{ side: 0, from: 0, to: 900 }]);
    const end = run({ ...s, things: [] }, 20);
    expect(end.coop?.wait).toBe(false);
    expect(end.over).toBe(true);
  });
});
