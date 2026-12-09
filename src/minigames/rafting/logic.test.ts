/**
 * Rafting (docs/design/17-minigames-lanes.md, section 5; overhauled in
 * 57-minigame-changes.md, section 8): faster courses, logs, branches,
 * whirlpools and chutes; every row leaves a way through; rapids raise the
 * pace for the rest of the run and never cost a life; everyone passes with
 * any life left, and everyone fails with none. Steering is paddle strokes
 * (58-hikers-unlocks-and-crafters.md, section 20).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { TIERS, type Tier } from '../types';
import { raftingBot } from './bot';
import {
  blocks,
  freeSpans,
  livesLeft,
  logXAt,
  newRafting,
  RAFT_X_MAX,
  RAFT_X_MIN,
  reachIn,
  result,
  rowKindsAt,
  speedUp,
  stroke,
  tick,
  touching,
  type RaftingState,
  type RaftThing,
  type Span,
} from './logic';

const R = BALANCE.minigames.rafting;
const THREE = ['finn', 'mom', 'ellie'];
const DT = 1 / 60;
const [LEFT, RIGHT] = R.river;
const MID = (LEFT + RIGHT) / 2;

const run = (s0: RaftingState, sec: number) => {
  let s = s0;
  for (let t = 0; t < sec - 1e-9 && !s.over; t += DT) s = tick(s, DT);
  return s;
};

/** A river with nothing on it but `things`. */
const only = (s: RaftingState, things: RaftThing[] = []): RaftingState => ({ ...s, things });

describe('58 §20 Rafting: paddle strokes', () => {
  const S = R.stroke;

  it('one press of D moves the raft right, and it keeps moving after the key is up', () => {
    let s = only(newRafting({ tier: 1 }, THREE, 1));
    expect(s.x).toBe(MID);
    s = stroke(s, 1);
    expect(s.vx).toBe(S.push);
    expect(s.strokes).toBe(1);
    expect(s.lastStroke).toEqual({ dir: 1, at: 0 });
    // No more presses: it keeps going, its speed fading only slowly (and the current against it).
    s = run(s, 1);
    expect(s.x).toBeGreaterThan(MID + 30);
    expect(s.vx).toBeGreaterThan(S.push / 2);
    expect(s.vx).toBeCloseTo(S.push * Math.exp(-S.fade) - S.current, -1);
  });

  it('a press of A then slows it; another turns it', () => {
    let s = run(stroke(only(newRafting({ tier: 1 }, THREE, 1)), 1), 0.5);
    const going = s.vx;
    s = stroke(s, -1);
    expect(s.vx).toBeCloseTo(going - S.push, 6);
    expect(s.vx).toBeLessThan(going);
    s = run(stroke(s, -1), 0.3);
    expect(s.vx).toBeLessThan(0);
  });

  it('each stroke adds [45], up to [150] either way', () => {
    let s = only(newRafting({ tier: 1 }, THREE, 1));
    for (let k = 0; k < 6; k++) s = stroke(s, 1);
    expect(s.vx).toBe(S.max);
    for (let k = 0; k < 9; k++) s = stroke(s, -1);
    expect(s.vx).toBe(-S.max);
  });

  it('it stops at a bank (a bump, no harm)', () => {
    /** Ticks until the raft is at a bank (or 3 s pass). */
    const toBank = (s0: RaftingState) => {
      let s = s0;
      for (let t = 0; t < 3 && s.x > RAFT_X_MIN && s.x < RAFT_X_MAX; t += DT) s = tick(s, DT);
      return s;
    };
    let s = only(newRafting({ tier: 1 }, THREE, 1));
    for (let k = 0; k < 4; k++) s = stroke(s, 1);
    s = toBank(s);
    expect(s.x).toBe(RAFT_X_MAX);
    expect(s.vx).toBe(0);
    expect(s.lost).toEqual([]);
    expect(RAFT_X_MAX).toBe(RIGHT - R.raft.w / 2);
    for (let k = 0; k < 4; k++) s = stroke(s, -1);
    s = toBank(run(s, DT));
    expect(s.x).toBe(RAFT_X_MIN);
    expect(s.vx).toBe(0);
  });

  it('the current nudges it toward the middle', () => {
    const right = run({ ...only(newRafting({ tier: 1 }, THREE, 1)), vx: 0, x: 230 }, 2);
    expect(right.x).toBeLessThan(230);
    expect(right.x).toBeGreaterThan(215);
    expect(S.current).toBe(8);
  });

  it('strokes are [30%] weaker in rapids', () => {
    const s0 = newRafting({ tier: 1 }, THREE, 2);
    const rapids: RaftThing = { kind: 'rapids', at: 0, x: MID, w: 200, row: -1 };
    const inRapids = run(only(s0, [rapids]), DT);
    expect(inRapids.inRapids).toBe(true);
    expect(stroke(inRapids, 1).vx).toBeCloseTo(inRapids.vx + S.push * (1 - S.rapids), 6);
    expect(stroke(only(s0), 1).vx).toBe(S.push);
  });

  it('no strokes once the run is over', () => {
    const s = { ...newRafting({ tier: 1 }, THREE, 1), over: true };
    expect(stroke(s, 1)).toBe(s);
  });
});

describe('Rafting: pace and the course', () => {
  it('pace, course and things per 100 by tier; about [25–28] s a run', () => {
    expect(TIERS.map((t) => R.tiers[t].pace)).toEqual([90, 100, 110, 120, 130]);
    expect(TIERS.map((t) => R.tiers[t].distance)).toEqual([2200, 2600, 3000, 3300, 3600]);
    expect(TIERS.map((t) => R.tiers[t].thingsPer100)).toEqual([1.4, 1.7, 2.0, 2.3, 2.6]);
    for (const tier of TIERS) {
      const t = R.tiers[tier];
      expect(t.distance / t.pace).toBeGreaterThan(24);
      expect(t.distance / t.pace).toBeLessThan(28.5);
      // Things come about as often as the tier says.
      let n = 0;
      for (let seed = 1; seed <= 20; seed++)
        n += newRafting({ tier }, THREE, seed).things.filter((th) => th.kind !== 'rapids').length;
      const per100 = ((n / 20) * 100) / (t.distance - R.startClear - R.endClear);
      expect(per100).toBeGreaterThan(t.thingsPer100 * 0.75);
      expect(per100).toBeLessThan(t.thingsPer100 * 1.25);
    }
  });

  it('what’s on the river by tier: logs from I, branches from II, whirlpools from III, chutes from IV', () => {
    expect(rowKindsAt(1)).toEqual(['rocks', 'log']);
    expect(rowKindsAt(2)).toEqual(['rocks', 'log', 'branch']);
    expect(rowKindsAt(3)).toEqual(['rocks', 'log', 'branch', 'whirlpool']);
    expect(rowKindsAt(4)).toEqual(['rocks', 'log', 'branch', 'whirlpool', 'chute']);
    expect(rowKindsAt(1, 'chute')).toEqual(['chute']);
    for (const tier of TIERS) {
      const kinds = new Set<string>();
      for (let seed = 1; seed <= 30; seed++)
        for (const th of newRafting({ tier }, THREE, seed).things) kinds.add(th.kind);
      expect(kinds.has('rapids')).toBe(true);
      expect(kinds.has('branch')).toBe(tier >= 2);
      expect(kinds.has('whirlpool')).toBe(tier >= 3);
      expect(kinds.has('chute')).toBe(tier >= 4);
    }
    // Chutes: [2] gaps, one at Tier V, [40] wide.
    const gaps = (tier: Tier) =>
      newRafting({ tier, only: 'chute' }, THREE, 3).things.find((th) => th.kind === 'chute')!.gaps!;
    expect(gaps(4)).toHaveLength(2);
    expect(gaps(5)).toHaveLength(1);
    for (const [a, b] of gaps(4)) expect(b - a).toBeCloseTo(R.chutes.gap);
    // Big rocks are [2]× wide from Tier IV.
    const widest = (tier: Tier) =>
      Math.max(
        ...newRafting({ tier, only: 'rocks' }, THREE, 4)
          .things.filter((th) => th.kind === 'rock')
          .map((th) => th.w),
      );
    expect(widest(3)).toBe(R.rocks.r.l * 2);
    expect(widest(4)).toBe(R.rocks.r.l * 2 * R.rocks.bigWide);
  });

  it.each(TIERS)(
    'Tier %i: every row leaves a [44]-wide way, reachable from the last (1000 seeded courses); chutes keep [140] clear',
    (tier) => {
      const fit = (sp: Span) => sp[1] - sp[0];
      for (let seed = 1; seed <= 1000; seed++) {
        const s = newRafting({ tier }, THREE, seed);
        const rapids = s.things.filter((th) => th.kind === 'rapids').map((th) => th.at);
        const rows = [...new Set(s.things.filter((th) => th.row >= 0).map((th) => th.row))];
        // The raft starts in the middle; the ways it can be in, row by row.
        let ways: Span[] = [[MID, MID]];
        let lastAt = 0;
        for (const row of rows) {
          const things = s.things.filter((th) => th.row === row);
          const chute = things.some((th) => th.kind === 'chute');
          const free = freeSpans(things.flatMap((th) => blocks(th, s.startPace)));
          const wide = free.filter((sp) => fit(sp) >= (chute ? R.chutes.gap : R.way) - 1e-9);
          expect(wide.length, `tier ${tier} seed ${seed} row ${row}`).toBeGreaterThan(0);
          // Where the raft's middle can be in each way, and how far it can get from the last row.
          const at = Math.min(...things.map((th) => th.at));
          const pace = s.startPace * (1 + R.rapidsBoost) ** rapids.filter((a) => a < at).length;
          const reach = reachIn((at - lastAt) / pace) + 1e-6;
          const mids = wide.map(([a, b]): Span => [a + R.raft.hitW / 2, b - R.raft.hitW / 2]);
          const next = mids.filter(([a, b]) =>
            ways.some(([c, d]) => Math.max(0, a - d, c - b) <= reach),
          );
          expect(next.length, `tier ${tier} seed ${seed} row ${row} unreachable`).toBeGreaterThan(
            0,
          );
          ways = next;
          lastAt = Math.max(...things.map((th) => th.at));
          // Nothing in the [140] above a chute.
          if (chute) {
            const above = s.things.filter(
              (th) => th.kind !== 'rapids' && th.at > at && th.at < at + R.chutes.clearAbove,
            );
            expect(above, `tier ${tier} seed ${seed}`).toEqual([]);
          }
        }
      }
    },
    30_000,
  );

  it('logs drift across and bounce off the banks, reaching the raft’s line where the course put them', () => {
    const log: RaftThing = { kind: 'log', at: 500, x: 100, w: 44, vx: 30, row: 0 };
    expect(logXAt(log, 0, 100)).toBeCloseTo(100);
    // A second before (100 units up at pace 100) it was 30 to the left.
    expect(logXAt(log, 100, 100)).toBeCloseTo(70);
    // Never past a bank.
    for (let gap = -2000; gap < 2000; gap += 37) {
      const x = logXAt(log, gap, 100);
      expect(x - 22).toBeGreaterThanOrEqual(LEFT - 1e-9);
      expect(x + 22).toBeLessThanOrEqual(RIGHT + 1e-9);
    }
  });
});

describe('Rafting: what costs a life', () => {
  it('rapids raise the pace for the rest of the run, and never cost a life', () => {
    const s0 = newRafting({ tier: 2 }, THREE, 2);
    const s = run(only(s0, [{ kind: 'rapids', at: 30, x: MID, w: 120, row: -1 }]), 1);
    expect(speedUp(s)).toBeCloseTo(1 + R.rapidsBoost);
    expect(livesLeft(s)).toEqual(THREE);
    // It stays faster.
    expect(run(s, 2).pace).toBeCloseTo(s0.pace * (1 + R.rapidsBoost));
  });

  it('a rock costs a life, in line order, then a moment of safety', () => {
    const s0 = newRafting({ tier: 1 }, THREE, 3);
    const rock = { kind: 'rock' as const, size: 'm' as const, x: MID, w: 18, row: 0 };
    const s = run(
      only(s0, [
        { ...rock, at: 30 },
        { ...rock, at: 40, row: 1 },
      ]),
      1,
    );
    expect(s.lost).toEqual(['finn']);
    expect(s.lastHit?.hikerId).toBe('finn');
    expect(s.bump?.kind).toBe('rock');
  });

  it('a log, a low branch and a chute’s rocks each cost a life', () => {
    const s0 = newRafting({ tier: 5 }, THREE, 3);
    const log = run(only(s0, [{ kind: 'log', at: 20, x: MID, w: 44, vx: 0, row: 0 }]), 0.5);
    expect(log.lost).toEqual(['finn']);
    expect(log.bump?.kind).toBe('log');
    const branch = run(
      only(s0, [{ kind: 'branch', at: 20, x: 160, w: 140, side: 'left', reach: 140, row: 0 }]),
      0.5,
    );
    expect(branch.lost).toEqual(['finn']);
    const shelf: RaftThing = {
      kind: 'chute',
      at: 20,
      x: MID,
      w: RIGHT - LEFT,
      gaps: [[60, 100]],
      row: 0,
    };
    expect(run(only(s0, [shelf]), 0.5).lost).toEqual(['finn']);
  });

  it('through a chute’s gap: a splash, no harm', () => {
    const s0 = newRafting({ tier: 5 }, THREE, 3);
    const chute: RaftThing = {
      kind: 'chute',
      at: 20,
      x: MID,
      w: RIGHT - LEFT,
      gaps: [[MID - 20, MID + 20]],
      row: 0,
    };
    const s = run(only(s0, [chute]), 0.5);
    expect(s.lost).toEqual([]);
    expect(s.splashAt).toBeGreaterThan(0);
    expect(s.things[0]!.done).toBe(true);
    // Over the rocks while safe after a hit: no harm, and no splash either.
    const safe = run({ ...only(s0, [{ ...chute, gaps: [[50, 90]] }]), safeFor: 1 }, 0.5);
    expect(safe.lost).toEqual([]);
    expect(safe.splashAt).toBe(s0.splashAt);
    expect(safe.things[0]!.done).toBe(true);
  });

  it('a whirlpool pulls the raft in; its middle costs a life and the raft comes out the far side', () => {
    const s0 = newRafting({ tier: 3 }, THREE, 3);
    const pool: RaftThing = { kind: 'whirlpool', at: 60, x: MID + 10, w: 32, r: 16, row: 0 };
    let s = only(s0, [pool]);
    // Within [2.2]× its radius, the raft is pulled toward it.
    s = run(s, 0.15);
    expect(s.things[0]!.pulled).toBeUndefined();
    s = run(s, 0.15);
    expect(s.things[0]!.pulled).toBe(true);
    expect(s.vx).toBeGreaterThan(0);
    s = run(s, 1);
    expect(s.lost).toEqual(['finn']);
    expect(s.bump?.kind).toBe('whirlpool');
    expect(s.things[0]!.done).toBe(true);
    // Out the far side, clear of its pull.
    expect(Math.abs(s.x - pool.x)).toBeGreaterThan(16 * R.whirlpools.pullR);
    // Stroking hard the other way gets out.
    let away = only(s0, [pool]);
    for (let k = 0; k < 3; k++) away = stroke(away, -1);
    away = run(away, 1.5);
    expect(away.lost).toEqual([]);
  });

  it('the hit box is a little smaller than the raft', () => {
    const s0 = newRafting({ tier: 1 }, THREE, 3);
    const rock = (x: number): RaftThing => ({ kind: 'rock', size: 's', at: 0, x, w: 14, row: 0 });
    // A rock just past the hit box's edge, but under the raft's drawn edge, misses.
    expect(touching(s0, rock(MID + R.raft.hitW / 2 + 7.5))).toBe(false);
    expect(touching(s0, rock(MID + R.raft.hitW / 2 + 6))).toBe(true);
  });

  it('everyone passes with any life left at the dock; everyone fails with none', () => {
    const s0 = newRafting({ tier: 1, distance: 600 }, THREE, 4);
    const made = run({ ...s0, things: [], lost: ['finn', 'mom'] }, 60);
    expect(made.over).toBe(true);
    expect(result(made).passing).toEqual({ moveOn: THREE, goBack: [], stays: false });
    const sunk = run({ ...s0, things: [], lost: [...THREE] }, 1);
    expect(sunk.over).toBe(true);
    const r = result(sunk);
    expect(r.passing).toMatchObject({ moveOn: [], stays: true });
    for (const id of THREE) expect(r.pays?.[id]?.energy).toBeGreaterThan(0);
  });
});

describe('Rafting: the demo bot', () => {
  it('finishes Tier III with a life left in most seeded runs ([80%]), never more than [6] strokes a second', () => {
    let made = 0;
    const runs = 60;
    let fastest = Infinity;
    for (let seed = 1; seed <= runs; seed++) {
      let s = newRafting({ tier: 3 }, THREE, seed);
      const mem = {};
      const rng = seedRng(seed);
      let last = -Infinity;
      while (!s.over) {
        const dir = raftingBot(s, mem, rng, s.time);
        if (dir !== null) {
          fastest = Math.min(fastest, s.time - last);
          last = s.time;
          s = stroke(s, dir);
        }
        s = tick(s, DT);
      }
      if (livesLeft(s).length > 0) made++;
    }
    expect(made / runs).toBeGreaterThanOrEqual(0.8);
    expect(fastest).toBeGreaterThanOrEqual(1 / R.botStrokesPerSec - 1e-6);
  }, 30_000);
});
