/**
 * Whaccoon! in pass and play (72-pass-and-play.md, sections 7.3 and 7.4):
 * the clock split into the players' parts, standing still at a new part
 * until the handoff, only the part's player's raccoons, and a player's
 * hikers counting together.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { resumeRun } from '../coop';
import { goalOf, isDone, newWhackoon, result, tick, whack, type WhackoonState } from './logic';

const W = BALANCE.minigames.whackoon;
const DT = 1 / 120;
// Ann and Bea are player 1's, Cal is player 2's.
const ORDER = ['ann', 'bea', 'cal'];
const OWNERS = { ann: 0, bea: 0, cal: 1 } as const;

const game = () => newWhackoon({ tier: 1, coop: OWNERS }, ORDER, 3);
const run = (s: WhackoonState, seconds: number) => {
  let out = s;
  for (let t = 0; t < seconds - 1e-9; t += DT) out = tick(out, DT);
  return out;
};
const colorsUp = (s: WhackoonState) =>
  s.cans.flatMap((m) => (m?.kind === 'raccoon' && m.color ? [m.color] : []));
/** Whacks the first raccoon up, as many times as asked (playing on between). */
function whackSome(s0: WhackoonState, n: number): WhackoonState {
  let s = s0;
  for (let k = 0; k < n && !s.over && !s.coop?.wait;) {
    const i = s.cans.findIndex(
      (m) => m?.kind === 'raccoon' && m.bonkedAt === undefined && s.time < m.until,
    );
    if (i < 0) {
      s = tick(s, DT);
      continue;
    }
    s = whack(s, i).state;
    k++;
  }
  return s;
}

describe('Whaccoon! in pass and play', () => {
  it('splits the clock by each player’s share of the hikers', () => {
    const s = game();
    const total = W.secPerHiker * 3;
    expect(s.coop?.parts).toEqual([
      { side: 0, from: 0, to: (total * 2) / 3 },
      { side: 1, from: (total * 2) / 3, to: total },
    ]);
  });

  it('only the part’s player’s raccoons pop up', () => {
    let s = { ...game(), skunkChance: 0 };
    const seen = new Set<string>();
    for (let t = 0; t < 12; t += DT) {
      s = tick(s, DT);
      if (s.coop?.wait) break;
      for (const c of colorsUp(s)) seen.add(c);
    }
    expect([...seen].sort()).toEqual(['ann', 'bea']);
  });

  it('stands still at the next part until the handoff, then only the next player’s raccoons', () => {
    const cut = game().coop!.parts[0]!.to;
    let s = run({ ...game(), skunkChance: 0 }, cut + 0.05);
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(1);
    // Everything up went back down.
    expect(s.cans.every((m) => m === null)).toBe(true);
    // Nothing moves while it waits, and nothing can be whacked.
    expect(run(s, 2)).toBe(s);
    s = { ...s, coop: resumeRun(s.coop!) };
    const seen = new Set<string>();
    for (let t = 0; t < 3; t += DT) {
      s = tick(s, DT);
      for (const c of colorsUp(s)) seen.add(c);
    }
    expect(s.coop?.wait).toBe(false);
    expect(s.clockSec - s.timeLeft).toBeGreaterThan(cut + 2.9);
    expect([...seen]).toEqual(['cal']);
  });

  it('a player’s number is the sum of their hikers’, and they’re done together', () => {
    let s = { ...game(), skunkChance: 0 };
    expect(goalOf(s, 'ann')).toBe(s.target * 2);
    expect(goalOf(s, 'cal')).toBe(s.target);
    // Ann and Bea's whacks count together, whoever's color they land on.
    s = whackSome(s, s.target);
    expect(isDone(s, 'ann')).toBe(false);
    expect(isDone(s, 'bea')).toBe(false);
    s = whackSome(s, s.target);
    expect(isDone(s, 'ann')).toBe(true);
    expect(isDone(s, 'bea')).toBe(true);
    expect(isDone(s, 'cal')).toBe(false);
  });

  it('a player done skips the rest of their part; the clock is that much shorter', () => {
    let s = { ...game(), skunkChance: 0 };
    const total = s.clockSec;
    s = whackSome(s, s.target * 2);
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(1);
    const gone = s.clockSec - s.timeLeft;
    // Cal plays their own part from here.
    expect(s.clockSec).toBeCloseTo(gone + total / 3, 5);
    s = { ...s, coop: resumeRun(s.coop!) };
    s = run(s, total / 3 + 0.1);
    expect(s.over).toBe(true);
    const r = result(s);
    expect(r.safe).toEqual(['ann', 'bea']);
    expect(r.hit.map((h) => h.hikerId)).toEqual(['cal']);
    // Each failing hiker pays their own energy.
    expect(r.pays).toEqual({ cal: { energy: W.failEnergy } });
  });

  it('one player’s hikers only: no split, as today', () => {
    const s = newWhackoon({ tier: 1, coop: { ann: 0, bea: 0 } }, ['ann', 'bea'], 3);
    expect(s.coop?.parts).toEqual([{ side: 0, from: 0, to: W.secPerHiker * 2 }]);
    expect(run(s, 5).coop?.wait).toBe(false);
  });
});
