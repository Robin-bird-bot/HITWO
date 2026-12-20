/**
 * Camp Cleanup in pass and play (72-pass-and-play.md, sections 7.3 and 7.4):
 * the time split into the players' parts, standing still at a new part until
 * the handoff, only the part's player's trash, a crash dropping only their
 * bags, and a player's hikers counting together.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { resumeRun } from '../coop';
import {
  everyoneHasEnough,
  hasEnough,
  newCampCleanup,
  quotaOf,
  result,
  teamBags,
  tick,
  type CampCleanupState,
  type Segment,
} from './logic';

const C = BALANCE.minigames.campCleanup;
const DT = 1 / 60;
// Ann and Bea are player 1's, Cal is player 2's.
const ORDER = ['ann', 'bea', 'cal'];
const OWNERS = { ann: 0, bea: 0, cal: 1 } as const;

const game = (quota = 20) =>
  newCampCleanup({ tier: 1, obstacles: 'off', quota, coop: OWNERS }, ORDER, 4);
const run = (s: CampCleanupState, seconds: number) => {
  let out = s;
  for (let t = 0; t < seconds - 1e-9; t += DT) out = tick(out, DT);
  return out;
};
/** The hikers, then bags for these owners, along the top row heading right. */
const line = (bags: readonly string[], heads = ORDER): Segment[] =>
  [...heads, ...bags].map((owner, k) => ({
    x: 20 - k,
    y: 0,
    kind: k < heads.length ? ('hiker' as const) : ('bag' as const),
    owner,
  }));

describe('Camp Cleanup in pass and play', () => {
  it('splits the time by each player’s share of the hikers: 30 s at 2 + 1 is 20 and 10', () => {
    expect(game().coop?.parts).toEqual([
      { side: 0, from: 0, to: 20 },
      { side: 1, from: 20, to: 30 },
    ]);
  });

  it('only the part’s player’s trash is out: one piece for each of their hikers', () => {
    expect(game().trash.map((t) => t.owner)).toEqual(['ann', 'bea']);
  });

  it('stands still at the next part until the handoff, with the next player’s trash and hikers leading', () => {
    let s = run(game(), 20.02);
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(1);
    expect(s.trash.map((t) => t.owner)).toEqual(['cal']);
    expect(s.snake.filter((g) => g.kind === 'hiker').map((g) => g.owner)).toEqual([
      'cal',
      'ann',
      'bea',
    ]);
    // Nothing moves while it waits.
    expect(run(s, 2)).toBe(s);
    s = { ...s, coop: resumeRun(s.coop!) };
    s = run(s, 1);
    expect(s.coop?.wait).toBe(false);
    expect(s.timeSec - s.timeLeft).toBeGreaterThan(20.9);
    expect(s.trash.every((t) => t.owner === 'cal')).toBe(true);
  });

  it('a player’s quota is the sum of their hikers’, and their bags count together', () => {
    const s0 = game(3);
    expect(quotaOf(s0, 'ann')).toBe(6);
    expect(quotaOf(s0, 'cal')).toBe(3);
    // Five of Ann's bags and one of Bea's: six together, so both have enough.
    const s = { ...s0, snake: line(['ann', 'ann', 'ann', 'ann', 'ann', 'bea', 'cal']) };
    expect(teamBags(s, 'bea')).toBe(6);
    expect(hasEnough(s, 'ann')).toBe(true);
    expect(hasEnough(s, 'bea')).toBe(true);
    expect(hasEnough(s, 'cal')).toBe(false);
    const r = result({ ...s, over: true });
    expect(r.safe).toEqual(['ann', 'bea']);
    expect(Object.keys(r.pays ?? {})).toEqual(['cal']);
    // One short, and both fail.
    const short = { ...s0, snake: line(['ann', 'ann', 'ann', 'ann', 'ann']) };
    expect(result(short).safe).toEqual([]);
  });

  it('a crash drops only the part’s player’s bags; the line closes up behind them', () => {
    let s = run(game(), 20.02);
    s = { ...s, coop: resumeRun(s.coop!), trash: [] };
    const heads = ['cal', 'ann', 'bea'];
    const bags = ['ann', 'ann', 'cal', 'cal', 'cal', 'cal', 'cal', 'ann', 'ann'];
    s = { ...s, snake: line(bags, heads), dir: 'up', queue: [], phase: 'run', stepLeft: 0 };
    const before = s.snake;
    s = tick(s, DT);
    expect(s.phase).toBe('crash');
    const lost = s.lastCrash!.lost;
    expect(lost.length).toBeGreaterThan(0);
    expect(lost.every((g) => g.owner === 'cal')).toBe(true);
    // Ann's four bags are all still there, and the line is the same cells, shorter.
    expect(s.snake.filter((g) => g.kind === 'bag' && g.owner === 'ann')).toHaveLength(4);
    s.snake.forEach((g, k) =>
      expect({ x: g.x, y: g.y }).toEqual({ x: before[k]!.x, y: before[k]!.y }),
    );
  });

  it('the countdown runs for the part’s player only; at 0 the rest of their part is skipped', () => {
    let s = game(3);
    s = { ...s, trash: [], snake: line(['ann', 'ann', 'ann', 'bea', 'bea', 'bea']) };
    expect(everyoneHasEnough(s)).toBe(true);
    // The line stands still (so it never crashes).
    s = { ...s, stepSec: 1e6, stepLeft: 1e6 };
    s = tick(s, DT);
    expect(s.countdown).toBe(C.tiers[1].countdownSec);
    s = run(s, C.tiers[1].countdownSec + 0.05);
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(1);
    const gone = s.timeSec - s.timeLeft;
    expect(gone).toBeLessThan(10);
    // Cal plays their own 10 s from here.
    expect(s.timeSec).toBeCloseTo(gone + 10, 5);
    expect(s.countdown).toBeNull();
  });

  it('one player’s hikers only: no split, as today', () => {
    const s = newCampCleanup(
      { tier: 1, obstacles: 'off', coop: { ann: 0, bea: 0 } },
      ['ann', 'bea'],
      4,
    );
    expect(s.coop?.parts).toEqual([{ side: 0, from: 0, to: 30 }]);
    expect(s.trash).toHaveLength(2);
    expect(run(s, 5).coop?.wait).toBe(false);
  });
});
