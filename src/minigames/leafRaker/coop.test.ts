/**
 * Leaf Raker in pass and play (72-pass-and-play.md, sections 7.3 and 7.4):
 * the clock split into the players' parts, standing still at a new part
 * until the handoff, only the part's player's leaves on the lawn, and a
 * player's hikers counting together.
 */
import { describe, expect, it } from 'vitest';
import { resumeRun } from '../coop';
import {
  goalOf,
  leavesEach,
  made,
  needs,
  newLeafRaker,
  raker,
  result,
  secFor,
  TARP_MIDDLE,
  teamCount,
  tick,
  type LeafRakerState,
} from './logic';

const DT = 1 / 60;
// Ann and Bea are player 1's, Cal is player 2's.
const ORDER = ['ann', 'bea', 'cal'];
const OWNERS = { ann: 0, bea: 0, cal: 1 } as const;

const game = (goal = 2) => newLeafRaker({ tier: 1, goal, coop: OWNERS }, ORDER, 6);
const until = (s0: LeafRakerState, done: (s: LeafRakerState) => boolean, sec = 120) => {
  let s = s0;
  for (let i = 0; i < sec / DT && !done(s); i++) s = tick(s, DT);
  return s;
};
const owners = (s: LeafRakerState) => [...new Set(s.leaves.map((l) => l.owner))];
/** Puts the first `n` of a hiker's leaves in the tarp's middle. */
function onTarpNow(s: LeafRakerState, owner: string, n: number): LeafRakerState {
  let left = n;
  return {
    ...s,
    leaves: s.leaves.map((l, k) =>
      l.owner === owner && left-- > 0 ? { ...l, x: TARP_MIDDLE.x + (k % 5), y: TARP_MIDDLE.y } : l,
    ),
  };
}
const resume = (s: LeafRakerState): LeafRakerState => ({ ...s, coop: resumeRun(s.coop!) });

describe('Leaf Raker in pass and play', () => {
  it('splits the clock by each player’s share of the hikers; only their leaves are out', () => {
    const s = game();
    expect(s.sec).toBe(secFor(3));
    expect(s.coop?.parts).toEqual([
      { side: 0, from: 0, to: 40 },
      { side: 1, from: 40, to: 60 },
    ]);
    expect(raker(s)).toBe('ann');
    expect(owners(s).sort()).toEqual(['ann', 'bea', null].sort());
    expect(s.leaves.filter((l) => l.owner === 'ann')).toHaveLength(leavesEach(2));
  });

  it('stands still at the next part until the handoff; the next player’s leaves come out', () => {
    let s = onTarpNow(game(), 'ann', 1);
    s = until(s, (x) => !!x.coop?.wait);
    expect(s.coop?.at).toBe(1);
    expect(s.sec - s.timeLeft).toBeCloseTo(40, 1);
    // Player 1's leaves are gone, their count kept; Cal's are out where they were scattered.
    expect(owners(s).sort()).toEqual(['cal', null].sort());
    expect(s.banked).toEqual({ ann: 1, bea: 0 });
    expect(teamCount(s, 'bea')).toBe(1);
    expect(s.leaves.filter((l) => l.owner === 'cal')).toEqual(
      s.lawn.leaves.filter((l) => l.owner === 'cal'),
    );
    expect(raker(s)).toBe('cal');
    // Nothing moves while it waits.
    expect(until(s, () => false, 2)).toBe(s);
    s = until(resume(s), () => false, 1);
    expect(s.coop?.wait).toBe(false);
    expect(s.sec - s.timeLeft).toBeGreaterThan(40.9);
  });

  it('a player’s goal is the sum of their hikers’, and they pass or fail together', () => {
    let s = game(2);
    expect(goalOf(s, 'ann')).toBe(4);
    expect(goalOf(s, 'cal')).toBe(2);
    // Three of Ann's: not yet, for either.
    s = onTarpNow(s, 'ann', 3);
    expect(needs(s, 'ann')).toBe(true);
    expect(needs(s, 'bea')).toBe(true);
    // A fourth of Ann's makes four together: both are done, and the rest of their part is skipped.
    s = tick(onTarpNow(s, 'ann', 4), DT);
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(1);
    expect(s.sec).toBeCloseTo(s.sec - s.timeLeft + 20, 5);
    // Cal runs out of time one short.
    s = onTarpNow(resume(s), 'cal', 1);
    s = until(s, (x) => x.over);
    expect(s.outcome).toBe('short');
    expect(made(s, 'ann')).toBe(true);
    expect(made(s, 'bea')).toBe(true);
    expect(made(s, 'cal')).toBe(false);
    const r = result(s);
    expect(r.safe).toEqual(['ann', 'bea']);
    expect(r.hit.map((h) => h.hikerId)).toEqual(['cal']);
  });

  it('the last part’s player with enough ends it', () => {
    let s = until(game(2), (x) => !!x.coop?.wait);
    s = tick(onTarpNow(resume(s), 'cal', 2), DT);
    expect(s.stage).toBe('done');
    expect(s.outcome).toBe('made');
    expect(s.final).toEqual({ ann: 0, bea: 0, cal: 2 });
  });

  it('one player’s hikers only: no split, as today', () => {
    const s = newLeafRaker({ tier: 1, coop: { ann: 0, bea: 0 } }, ['ann', 'bea'], 6);
    expect(s.coop?.parts).toEqual([{ side: 0, from: 0, to: secFor(2) }]);
    expect(until(s, () => false, 5).coop?.wait).toBe(false);
  });
});
