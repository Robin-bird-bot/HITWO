/**
 * Fallen Branch (docs/design/30-quick-minigames.md, section 3; as a team:
 * 59-injuries-slots-and-black-diamond.md, sections 6 and 23): strokes in the
 * zone cut; too fast but on the bar cuts nothing, off the bar binds; too
 * slow and the same key twice don't cut; a log each in line order on one
 * clock, with per-hiker results; the needle's glide; knots and drift;
 * Prepare; and the demo bot.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { TIERS, type Tier } from '../types';
import { fallenBranchBot } from './bot';
import {
  clockFor,
  cutLogs,
  glide,
  knotNow,
  newFallenBranch,
  nextUp,
  result,
  sawyer,
  stroke,
  tempoTarget,
  tick,
  zoneNow,
  type FallenBranchState,
  type SawKey,
} from './logic';

const F = BALANCE.minigames.fallenBranch;
const DT = 1 / 120;
const THREE = ['finn', 'mom', 'ellie'];

const run = (s0: FallenBranchState, sec: number) => {
  let s = s0;
  for (let k = 0; k < Math.round(sec / DT) && !s.over; k++) s = tick(s, DT);
  return s;
};

/** Strokes every `gap` seconds, A and D in turn (or always `key`). */
function saw(s0: FallenBranchState, gap: number, count: number, key?: SawKey) {
  let s = s0;
  for (let k = 0; k < count && !s.over; k++) {
    s = stroke(s, key ?? (s.lastKey === 'a' ? 'd' : 'a'));
    s = run(s, gap);
  }
  return s;
}

/** Saws at the zone's middle until this log is cut (or the clock runs out). */
function sawLog(s0: FallenBranchState): FallenBranchState {
  let s = s0;
  const log = s.log;
  while (!s.over && s.log === log) s = saw(s, mid(s), 1);
  return s;
}

const mid = (s: FallenBranchState) => (zoneNow(s)[0] + zoneNow(s)[1]) / 2;

describe('sawing (59, section 6)', () => {
  it('strokes in the zone cut [11%] of a log each at Tier I (the first only sets the beat)', () => {
    const s0 = newFallenBranch({ tier: 1 }, ['finn'], 1);
    const s = saw(s0, mid(s0), 5);
    expect(F.tiers[1].cut).toBe(0.11);
    expect(s.cut).toBeCloseTo(4 * F.tiers[1].cut);
    expect(s.lastStroke?.kind).toBe('cut');
  });

  it('a log takes about 9 to 13 good strokes, by tier', () => {
    expect(TIERS.map((t) => F.tiers[t].cut)).toEqual([0.11, 0.1, 0.09, 0.083, 0.077]);
    for (const t of TIERS) {
      const strokes = Math.ceil(1 / F.tiers[t].cut);
      expect(strokes).toBeGreaterThanOrEqual(9);
      expect(strokes).toBeLessThanOrEqual(13);
    }
  });

  it('faster than the zone but on the bar cuts nothing, and doesn’t bind', () => {
    const s0 = newFallenBranch({ tier: 1 }, ['finn'], 1);
    const gap = (F.tempoBar.fastest + s0.zone[0]) / 2;
    expect(gap).toBeGreaterThan(F.tempoBar.fastest);
    const s = saw(s0, gap, 6);
    expect(s.lastStroke?.kind).toBe('fast');
    expect(s.cut).toBe(0);
    expect(s.boundUntil).toBe(0);
  });

  it('only off the bar’s fast end does the saw bind: it stops for [0.6 s] and cuts nothing', () => {
    const s0 = newFallenBranch({ tier: 1 }, ['finn'], 1);
    const s = saw(s0, F.tempoBar.fastest * 0.6, 2);
    expect(s.lastStroke?.kind).toBe('bind');
    expect(s.cut).toBe(0);
    expect(s.boundUntil).toBeCloseTo(s.lastStroke!.at + F.bindSec);
    expect(s.boundUntil).toBeGreaterThan(s.time);
    // Strokes do nothing while it's stuck.
    expect(stroke(s, s.lastKey === 'a' ? 'd' : 'a')).toBe(s);
  });

  it('too slow cuts nothing; the same key twice is a slip', () => {
    const s0 = newFallenBranch({ tier: 1 }, ['finn'], 1);
    const slow = saw(s0, 0.6, 4);
    expect(slow.lastStroke?.kind).toBe('slow');
    expect(slow.cut).toBe(0);
    const slip = saw(s0, mid(s0), 3, 'a');
    expect(slip.lastStroke?.kind).toBe('slip');
    expect(slip.cut).toBe(0);
  });
});

describe('a log each, one clock (59, section 6)', () => {
  it('the clock: [3] s plus a log’s time for each hiker; 3 hikers at Tier I is 25.5 s', () => {
    expect(TIERS.map((t) => F.tiers[t].logSec)).toEqual([7.5, 7, 6.5, 6.5, 6]);
    expect(clockFor(1, 3)).toBe(25.5);
    expect(newFallenBranch({ tier: 1 }, THREE, 1).clockSec).toBe(25.5);
    expect(newFallenBranch({ tier: 5 }, ['finn'], 1).clockSec).toBe(F.startSec + 6);
    // The testing tab's Clock setting wins.
    expect(newFallenBranch({ tier: 1, clockSec: 40 }, THREE, 1).clockSec).toBe(40);
  });

  it('three hikers saw their logs in line order; the next rolls in, and the third fails when time runs out', () => {
    let s = newFallenBranch({ tier: 1 }, THREE, 1);
    expect([sawyer(s), nextUp(s)]).toEqual(['finn', 'mom']);
    s = sawLog(s);
    expect(cutLogs(s)).toEqual(['finn']);
    expect([sawyer(s), nextUp(s), s.cut]).toEqual(['mom', 'ellie', 0]);
    // The next log rolls in over [0.5 s]: strokes keep the rhythm but don't cut.
    expect(s.rollUntil).toBeCloseTo(s.lastStroke!.at + F.rollSec);
    const rolling = stroke(
      run(s, mid(s) - (s.time - s.lastStroke!.at)),
      s.lastKey === 'a' ? 'd' : 'a',
    );
    expect(rolling.lastStroke?.kind).toBe('roll');
    expect(rolling.cut).toBe(0);
    // No pause between hikers: the clock kept running.
    expect(s.timeLeft).toBeLessThan(s.clockSec);
    s = sawLog(s);
    expect(cutLogs(s)).toEqual(['finn', 'mom']);
    expect(sawyer(s)).toBe('ellie');
    // Ellie's log isn't finished: the clock runs out.
    s = saw(s, mid(s), 3);
    expect(s.cut).toBeGreaterThan(0);
    s = run(s, 60);
    expect(s).toMatchObject({ over: true, passed: false, timeLeft: 0 });
    // Each hiker whose log was cut passes; Ellie goes back, however far her log got.
    expect(result(s).passing).toEqual({
      moveOn: ['finn', 'mom'],
      goBack: ['ellie'],
      stays: false,
    });
  });

  it('every log cut in time passes everyone; none cut keeps the challenge on the tile', () => {
    let s = newFallenBranch({ tier: 1 }, THREE, 1);
    while (!s.over) s = sawLog(s);
    expect(s).toMatchObject({ over: true, passed: true, log: 3 });
    expect(result(s).passing).toEqual({ moveOn: THREE, goBack: [], stays: false });
    const lost = run(newFallenBranch({ tier: 1 }, THREE, 1), 60);
    expect(result(lost).passing).toMatchObject({ moveOn: [], stays: true });
  });
});

describe('the tempo needle glides (59, section 6)', () => {
  it('never moves more than its glide rate a frame, nor past where it’s heading', () => {
    let s = newFallenBranch({ tier: 1 }, ['finn'], 1);
    expect(s.needle).toBe(F.tempoBar.slowest);
    // Fast strokes, then a pause, then slow ones: the needle chases each.
    const gaps = [0.35, 0.35, 0.2, 0.2, 0.45, 0.8, 0.3, 0.3, 0.12, 0.12, 0.5];
    for (const gap of gaps) {
      s = stroke(s, s.lastKey === 'a' ? 'd' : 'a');
      for (let k = 0; k < Math.round(gap / DT); k++) {
        const target = tempoTarget(tick(s, DT));
        const next = tick(s, DT);
        const moved = next.needle - s.needle;
        const rate = target < s.needle ? F.glide.toFast : F.glide.toSlow;
        expect(Math.abs(moved)).toBeLessThanOrEqual(
          rate * DT * Math.abs(target - s.needle) + 1e-12,
        );
        // Toward the target, never past it.
        if (moved !== 0) expect(Math.sign(moved)).toBe(Math.sign(target - s.needle));
        expect(Math.abs(target - next.needle)).toBeLessThanOrEqual(
          Math.abs(target - s.needle) + 1e-12,
        );
        s = next;
      }
    }
  });

  it('glides faster toward fast ([10]/s) than toward slow ([4]/s)', () => {
    expect(F.glide).toEqual({ toFast: 10, toSlow: 4 });
    const towardFast = glide(0.7, 0.3, 0.1);
    const towardSlow = glide(0.3, 0.7, 0.1);
    expect(0.7 - towardFast).toBeGreaterThan(towardSlow - 0.3);
  });

  it('shows the tempo; if nobody strokes, it eases down toward TOO SLOW', () => {
    let s = newFallenBranch({ tier: 1 }, ['finn'], 1);
    s = saw(s, 0.35, 5);
    expect(s.needle).toBeCloseTo(0.35, 2);
    s = run(s, 3);
    expect(tempoTarget(s)).toBe(F.tempoBar.slowest);
    expect(s.needle).toBeCloseTo(F.tempoBar.slowest, 2);
  });
});

describe('knots and drift', () => {
  it('no knots at Tier I; from Tier II, the tier’s number in each log', () => {
    expect(newFallenBranch({ tier: 1 }, THREE, 1).knots.flat()).toHaveLength(0);
    for (const tier of [2, 3, 4, 5] as Tier[]) {
      for (let seed = 1; seed <= 20; seed++) {
        const logs = newFallenBranch({ tier }, THREE, seed).knots;
        expect(logs).toHaveLength(3);
        for (const knots of logs) {
          const [lo, hi] = F.tiers[tier].knots;
          expect(knots.length).toBeGreaterThanOrEqual(lo);
          expect(knots.length).toBeLessThanOrEqual(hi);
          for (const [k, kn] of knots.entries()) {
            expect(kn.at).toBeGreaterThanOrEqual(F.knot.between[0]);
            expect(kn.at + kn.span).toBeLessThanOrEqual(F.knot.between[1] + 1e-9);
            if (k > 0) expect(kn.at).toBeGreaterThanOrEqual(knots[k - 1]!.at + knots[k - 1]!.span);
          }
        }
      }
    }
  });

  it('a knot in the log being sawn moves the zone toward slow while the cut is in it', () => {
    const s0 = newFallenBranch({ tier: 2 }, THREE, 1);
    const knot = s0.knots[0]![0]!;
    const inside = { ...s0, cut: knot.at + knot.span / 2 };
    expect(knotNow(inside)).toBe(knot);
    expect(zoneNow(inside)[0]).toBeCloseTo(zoneNow(s0)[0] + F.knot.slowerSec);
    expect(knotNow({ ...s0, cut: knot.at + knot.span + 0.01 })).toBeUndefined();
    // The next hiker's log has its own knots.
    const second = s0.knots[1]![0]!;
    expect(knotNow({ ...s0, log: 1, cut: second.at + second.span / 2 })).toBe(second);
  });

  it('the zone drifts from Tier III', () => {
    const two = newFallenBranch({ tier: 2 }, THREE, 1);
    expect(zoneNow(two, 1)).toEqual(zoneNow(two, 3));
    const five = newFallenBranch({ tier: 5 }, THREE, 1);
    expect(zoneNow(five, 1)[0]).not.toBeCloseTo(zoneNow(five, 3)[0], 3);
  });
});

describe('Prepare', () => {
  it('FOOD adds seconds; SHARPEN THE SAW cuts [25%] more; WAX THE BLADE halves binding', () => {
    const base = newFallenBranch({ tier: 1 }, THREE, 1);
    const p = newFallenBranch({ tier: 1, extraSec: F.foodSec, sharpen: 1, wax: 1 }, THREE, 1);
    expect(p.clockSec).toBe(base.clockSec + F.foodSec);
    expect(p.cutPer).toBeCloseTo(base.cutPer * (1 + F.sharpen));
    expect(p.bindSec).toBeCloseTo(F.bindSec * F.wax);
  });

  it('the Swiss Army Knife starts only the first log [20%] through', () => {
    let s = newFallenBranch({ tier: 1, knife: 1 }, THREE, 1);
    expect(s.cut).toBe(F.knifeStart);
    const strokes = (from: FallenBranchState) => {
      let n = 0;
      let x = from;
      const log = x.log;
      while (!x.over && x.log === log) {
        x = saw(x, mid(x), 1);
        if (x.lastStroke?.kind === 'cut') n++;
      }
      return { n, x };
    };
    const first = strokes(s);
    s = first.x;
    // The second log starts whole once it has rolled in.
    expect(s.cut).toBe(0);
    const second = strokes(s);
    expect(first.n).toBeLessThan(second.n);
  });
});

describe('the demo bot', () => {
  /** The share of hikers whose logs the bot cuts in time. */
  function passRate(tier: Tier, runs = 30): number {
    let passed = 0;
    for (let seed = 1; seed <= runs; seed++) {
      let s = newFallenBranch({ tier }, THREE, seed);
      const mem: Record<string, unknown> = {};
      const rng = seedRng(seed * 11 + 3);
      while (!s.over) {
        const k = fallenBranchBot(s, mem, rng, s.time);
        if (k) s = stroke(s, k);
        s = tick(s, DT);
      }
      passed += cutLogs(s).length;
    }
    return passed / (runs * THREE.length);
  }

  it('cuts most hikers’ logs at Tier I, and no more at Tier V', () => {
    const one = passRate(1);
    expect(one).toBeGreaterThanOrEqual(0.7);
    expect(passRate(5)).toBeLessThanOrEqual(one);
  });

  it('plays every tier to the end', () => {
    for (const tier of TIERS) expect(passRate(tier, 2)).toBeGreaterThanOrEqual(0);
  });
});
