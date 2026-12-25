/** Fallen Branch with everyone at once (docs/design/88-minigames-online.md, section 2): a saw for every two players. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import { fallenBranchSeatBot } from './bot';
import {
  clockFor,
  cutLogs,
  FALLEN_BRANCH_RULES as RULES,
  newFallenBranch,
  result,
  sawOf,
  stroke,
  tick,
  type FallenBranchState,
  type SawKey,
} from './logic';

const F = BALANCE.minigames.fallenBranch;
const ORDER = ['ana', 'bo', 'cy', 'di'];
const TWO = { ana: 0, bo: 0, cy: 1, di: 1 };
const THREE = { ana: 0, bo: 0, cy: 1, di: 2 };
const FOUR = { ana: 0, bo: 1, cy: 2, di: 3 };
const game = (seats: Record<string, number>, seed = 4, more = {}) =>
  newFallenBranch({ tier: 2, seats, ...more }, ORDER, seed);

const run = (s0: FallenBranchState, sec: number) => {
  let s = s0;
  for (let k = 0; k < Math.round(sec / RULES.sec) && !s.over; k++) s = RULES.step(s, RULES.sec);
  return s;
};
const press = (s: FallenBranchState, key: SawKey, seat: number) => RULES.act(s, { key }, seat);
const mid = (s: FallenBranchState) => (s.zone[0] + s.zone[1]) / 2;

describe('the saws', () => {
  it('two players share one, with everyone’s logs on it in line order', () => {
    const s = game(TWO);
    expect(s.saws).toHaveLength(1);
    expect(s.saws![0]).toMatchObject({ order: ORDER, pulls: { 0: 'a', 1: 'd' } });
    expect(s.clockSec).toBe(clockFor(2, 4));
  });

  it('three: two share, and the one with the most logs saws alone, with both keys', () => {
    const s = game(THREE);
    expect(s.saws!.map((w) => [w.pulls, w.order])).toEqual([
      [{ 1: 'a', 2: 'd' }, ['cy', 'di']],
      [{ 0: 'both' }, ['ana', 'bo']],
    ]);
    expect(s.clockSec).toBe(clockFor(2, 2));
  });

  it('four: two each, and the clock is for the saw with the most logs', () => {
    const s = game(FOUR);
    expect(s.saws!.map((w) => w.order)).toEqual([
      ['ana', 'bo'],
      ['cy', 'di'],
    ]);
    expect(s.clockSec).toBe(clockFor(2, 2));
    expect(sawOf(s, 3)).toBe(s.saws![1]);
    expect(sawOf(s, 9)).toBeUndefined();
  });

  it('a knife starts only the first log of all', () => {
    expect(game(FOUR, 4, { knife: 1 }).saws!.map((w) => w.cut)).toEqual([F.knifeStart, 0]);
  });
});

describe('pulling', () => {
  it('whatever a player presses is their own pull, and it takes both to cut', () => {
    let s = game(FOUR);
    s = run(press(s, 'd', 0), mid(s));
    expect(s.saws![0]!.lastKey).toBe('a');
    // The same player again is a slip, on either key.
    expect(press(s, 'd', 0).saws![0]!.lastStroke!.kind).toBe('slip');
    s = press(s, 'a', 1);
    expect(s.saws![0]).toMatchObject({ lastKey: 'd', cut: s.cutPer });
    // The other saw hasn't moved.
    expect(s.saws![1]).toMatchObject({ lastKey: null, cut: 0 });
  });

  it('off the fast end, only that saw binds', () => {
    let s = press(game(FOUR), 'a', 0);
    s = press(run(s, F.tempoBar.fastest * 0.5), 'd', 1);
    expect(s.saws![0]!.lastStroke!.kind).toBe('bind');
    expect(press(s, 'a', 0)).toBe(s);
    expect(press(s, 'a', 2).saws![1]!.lastStroke!.kind).toBe('start');
  });

  it('someone with no hikers in it only looks on', () => {
    const s = game(TWO);
    expect(press(s, 'a', 2)).toBe(s);
  });

  it('one alone saws as on one device', () => {
    let s = game(THREE);
    let solo = newFallenBranch({ tier: 2 }, ['ana', 'bo'], 1);
    solo = { ...solo, knots: s.saws![1]!.knots, driftPhase: s.driftPhase };
    for (let k = 0; k < 30; k++) {
      const key = k % 2 ? 'd' : 'a';
      s = press(s, key, 0);
      solo = stroke(solo, key);
      for (let i = 0; i < 40 + (k % 5); i++) {
        s = tick(s, RULES.sec);
        solo = tick(solo, RULES.sec);
      }
      const { log, cut, lastStroke, needle } = solo;
      expect(s.saws![1]).toMatchObject({ log, cut, lastStroke, needle });
    }
    expect(solo.log + solo.cut).toBeGreaterThan(0.5);
  });

  it('presses count from when each player pressed, however late they come', () => {
    const t = sharedTable(game(TWO), RULES, [0, 14]);
    const beat = Math.round(mid(game(TWO)) / RULES.sec);
    for (let k = 0; k < 6; k++) {
      t.act(k % 2, { key: 'a' });
      t.run(beat);
    }
    for (const s of t.sims) {
      expect(s.now().saws![0]!.cut).toBeCloseTo(5 * s.now().cutPer);
      for (const gap of s.now().saws![0]!.intervals) expect(gap).toBeCloseTo(beat * RULES.sec);
    }
  });
});

describe('a whole game', () => {
  it('by bots ends the same on every device', () => {
    const start = game(THREE, 9);
    const ends = playShared(start, RULES, (s, seat, mem, rng, time) => {
      const key = fallenBranchSeatBot(s, seat, mem, rng, time);
      return key && { key };
    });
    expect(ends[0]!.over).toBe(true);
    expect(cutLogs(ends[0]!).length).toBeGreaterThan(1);
    for (const e of ends) expect(e).toEqual(ends[0]);
    expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    const { passing } = result(ends[0]!);
    expect([...passing!.moveOn, ...passing!.goBack].sort()).toEqual(ORDER);
  });

  it('each hiker whose log is cut in time passes, whichever saw it was on', () => {
    const s = game(FOUR);
    const saws = s.saws!.map((w, k) => ({ ...w, log: k + 1 }));
    expect(cutLogs({ ...s, saws })).toEqual(['ana', 'cy', 'di']);
  });
});
