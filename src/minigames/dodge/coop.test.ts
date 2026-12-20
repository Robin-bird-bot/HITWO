/**
 * Dodge in pass and play (72-pass-and-play.md, section 7.3): the clock split
 * into the players' parts, switching only within a part, standing still at a
 * new part until the handoff, and a part skipped when its player is out.
 */
import { describe, expect, it } from 'vitest';
import { resumeRun } from '../coop';
import { newDodge, nextInLine, result, step, type DodgeState } from './logic';

const DT = 1 / 60;
const STILL = { x: 0, y: 0 };
// Ann and Bea are player 1's, Cal is player 2's.
const ORDER = ['ann', 'bea', 'cal'];
const OWNERS = { ann: 0, bea: 0, cal: 1 } as const;

const calm = (s: DodgeState): DodgeState => ({ ...s, nextAttackAt: Infinity });
const run = (s: DodgeState, seconds: number) => {
  let out = s;
  for (let t = 0; t < seconds - 1e-9; t += DT) out = step(out, DT, STILL);
  return out;
};
const game = (lengthSec = 30) =>
  calm(newDodge({ animal: 'bees', tier: 1, lengthSec, switchSec: 3, coop: OWNERS }, ORDER, 1));
/** A bee right on the sprite, already flying. */
const beeOn = (s: DodgeState): DodgeState => ({
  ...s,
  parts: [
    {
      kind: 'bee',
      id: 99,
      round: 0,
      x: s.pos.x,
      y: s.pos.y,
      vx: 0,
      vy: 0,
      warnAt: s.time - 1,
      activeAt: s.time - 0.5,
      mark: { x: 0, y: 0 },
    },
  ],
});

describe('Dodge in pass and play', () => {
  it('splits the clock by each player’s share of the hikers: 30 s at 2 + 1 is 20 and 10', () => {
    const s = game();
    expect(s.coop?.parts).toEqual([
      { side: 0, from: 0, to: 20 },
      { side: 1, from: 20, to: 30 },
    ]);
    expect(s.active).toBe('ann');
  });

  it('switches only among the part’s player’s hikers', () => {
    const s = game();
    expect(nextInLine(s, 'ann')).toBe('bea');
    expect(nextInLine(s, 'bea')).toBe('ann');
    const later = run(s, 7);
    expect(['ann', 'bea']).toContain(later.active);
  });

  it('stands still at the next part until the handoff, then the next player plays on', () => {
    let s = run(game(), 20.05);
    expect(s.coop?.wait).toBe(true);
    expect(s.active).toBe('cal');
    // Nothing moves while it waits.
    const frozen = run(s, 2);
    expect(frozen).toBe(s);
    s = { ...s, coop: resumeRun(s.coop!) };
    s = run(s, 1);
    expect(s.time).toBeGreaterThan(20.9);
    expect(s.active).toBe('cal');
    expect(s.coop?.wait).toBe(false);
  });

  it('a player with nobody left skips the rest of their part; the clock is that much shorter', () => {
    let s = newDodge({ animal: 'bees', tier: 1, lengthSec: 30, lives: 1, coop: OWNERS }, ORDER, 1);
    s = calm({ ...s, lives: { ...s.lives, bea: 0 } });
    s = run(s, 5);
    s = step(beeOn(s), DT, STILL);
    expect(s.lives.ann).toBe(0);
    expect(s.active).toBe('cal');
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(1);
    // Cal plays their own 10 s from here.
    expect(s.lengthSec).toBeCloseTo(s.time + 10, 1);
    s = run({ ...s, parts: [], coop: resumeRun(s.coop!) }, 10.1);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(['cal']);
  });

  it('one player’s hikers only: no split, as today', () => {
    const s = newDodge(
      { animal: 'bees', tier: 1, lengthSec: 30, coop: { ann: 0, bea: 0 } },
      ['ann', 'bea'],
      1,
    );
    expect(s.coop?.parts).toEqual([{ side: 0, from: 0, to: 30 }]);
    expect(run(calm(s), 31).coop?.wait).toBe(false);
  });
});
