/**
 * Train! in pass and play (72-pass-and-play.md, section 7.3): the clock split
 * into the players' parts, switching and grabbing only within a part,
 * standing still at a new part until the handoff, and a part skipped when its
 * player is out or has all their grabs.
 */
import { describe, expect, it } from 'vitest';
import { resumeRun } from '../coop';
import { newTrain, nextInLine, result, tick, type TrainState } from './logic';

const DT = 1 / 60;
// Ann and Bea are player 1's, Cal is player 2's.
const ORDER = ['ann', 'bea', 'cal'];
const OWNERS = { ann: 0, bea: 0, cal: 1 } as const;

/** No trains come. */
const calm = (s: TrainState): TrainState => ({ ...s, nextTrain: Infinity, trains: [] });
const run = (s: TrainState, seconds: number) => {
  let out = s;
  for (let t = 0; t < seconds - 1e-9; t += DT) out = tick(out, DT);
  return out;
};
const game = (opts: { lives?: number; grabs?: number } = {}) =>
  calm(newTrain({ tier: 1, timeSec: 30, lives: 99, coop: OWNERS, ...opts }, ORDER, 1));
/** A train right on the sprite next frame. */
const trainOn = (s: TrainState): TrainState => ({
  ...s,
  trains: [
    {
      id: 99,
      track: s.track,
      dir: -1,
      cars: [],
      length: 40,
      speed: 1000,
      warnAt: s.time - 1,
      enterAt: s.time + DT - (322 - (s.x - 10)) / 1000,
      leaveAt: s.time + 10,
    },
  ],
});
/** A piece of gear right on the sprite. */
const gearOn = (s: TrainState): TrainState => ({
  ...s,
  gear: [{ id: 999, track: s.track, x: s.x, kind: 'hat' }],
});

describe('Train! in pass and play', () => {
  it('splits the clock by each player’s share of the hikers: 30 s at 2 + 1 is 20 and 10', () => {
    const s = game();
    expect(s.coop?.parts).toEqual([
      { side: 0, from: 0, to: 20 },
      { side: 1, from: 20, to: 30 },
    ]);
    expect(s.active).toBe('ann');
  });

  it('switches and grabs only among the part’s player’s hikers', () => {
    const s = game();
    expect(nextInLine(s, 'ann')).toBe('bea');
    expect(nextInLine(s, 'bea')).toBe('ann');
    let later = s;
    for (let k = 0; k < 6; k++) {
      later = run(gearOn(later), 1.5);
      expect(['ann', 'bea']).toContain(later.active);
    }
    expect(later.grabs.cal).toBe(0);
    expect(later.grabs.ann! + later.grabs.bea!).toBeGreaterThan(0);
  });

  it('stands still at the next part until the handoff, then the next player plays on', () => {
    let s = run(game(), 20.05);
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(1);
    expect(s.active).toBe('cal');
    // Nothing moves while it waits, and a hop waits too.
    expect(run(s, 2)).toBe(s);
    expect(tick(gearOn(s), DT).gear).toHaveLength(1);
    s = { ...s, coop: resumeRun(s.coop!) };
    s = run(gearOn(s), 1);
    expect(s.time).toBeGreaterThan(20.9);
    expect(s.active).toBe('cal');
    expect(s.grabs.cal).toBe(1);
    expect(s.coop?.wait).toBe(false);
  });

  it('a player with nobody left skips the rest of their part; the clock is that much shorter', () => {
    let s = game({ lives: 1 });
    s = { ...s, lives: { ...s.lives, bea: 0 } };
    s = run(s, 5);
    s = tick(trainOn(s), DT);
    expect(s.lives.ann).toBe(0);
    expect(s.active).toBe('cal');
    expect(s.coop?.wait).toBe(true);
    expect(s.coop?.at).toBe(1);
    // Cal plays their own 10 s from here.
    expect(s.lengthSec).toBeCloseTo(s.time + 10, 1);
    s = run(calm({ ...s, coop: resumeRun(s.coop!) }), 10.1);
    expect(s.over).toBe(true);
  });

  it('a player whose hikers have all their grabs passes the device early', () => {
    let s = run(game({ grabs: 1 }), 3);
    s = { ...s, grabs: { ...s.grabs, ann: 1, bea: 1 } };
    s = tick(s, DT);
    expect(s.coop?.wait).toBe(true);
    expect(s.active).toBe('cal');
    expect(s.lengthSec).toBeCloseTo(s.time + 10, 1);
    // Cal grabs theirs: the last part is done, and so is the game.
    s = run(gearOn({ ...s, coop: resumeRun(s.coop!) }), 0.5);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(ORDER);
  });

  it('nobody left in the last part: it ends, and each hiker keeps their own result', () => {
    let s = game({ lives: 1, grabs: 1 });
    s = { ...s, grabs: { ...s.grabs, ann: 1, bea: 1 } };
    s = tick(s, DT);
    s = { ...s, coop: resumeRun(s.coop!) };
    s = tick(trainOn(s), DT);
    expect(s.lives.cal).toBe(0);
    expect(s.over).toBe(true);
    // Ann and Bea got their grabs in their part; Cal is out.
    expect(result(s).safe).toEqual(['ann', 'bea']);
  });

  it('one player’s hikers only: no split, as today', () => {
    const s = newTrain(
      { tier: 1, timeSec: 30, lives: 99, coop: { ann: 0, bea: 0 } },
      ['ann', 'bea'],
      1,
    );
    expect(s.coop?.parts).toEqual([{ side: 0, from: 0, to: 30 }]);
    expect(run(calm(s), 25).coop?.wait).toBe(false);
  });
});
