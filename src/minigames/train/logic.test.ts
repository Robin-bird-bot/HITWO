/**
 * Train! (docs/design/17-minigames-lanes.md, section 5): one track is always
 * clear; every train is warned for the tier's time (fog too); switching and
 * lives work as in Dodge; the result. Run and grab (53, section 12):
 * running, 2 gear out, grabs per hiker, pass and fail.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { TIERS } from '../types';
import { trainBot } from './bot';
import {
  fromSprite,
  hop,
  newTrain,
  result,
  run as runTo,
  spriteTrack,
  stillIn,
  tick,
  trackBusy,
  trainSpan,
  type TrainState,
} from './logic';

const T = BALANCE.minigames.train;
const THREE = ['finn', 'mom', 'ellie'];
const DT = 1 / 60;

const run = (s0: TrainState, sec: number, each?: (s: TrainState) => void) => {
  let s = s0;
  for (let t = 0; t < sec - 1e-9 && !s.over; t += DT) {
    s = tick(s, DT);
    each?.(s);
  }
  return s;
};

describe('Train!', () => {
  it.each(TIERS)('Tier %i: one track is always clear, and every train is warned first', (tier) => {
    const t = T.tiers[tier];
    for (const fog of ['auto', 'on'] as const) {
      const s0 = newTrain({ tier, lives: 99, timeSec: 60, fog }, THREE, tier * 3);
      expect(s0.tracks).toBe(t.tracks);
      const seen = new Map<number, number>();
      run(s0, 60, (s) => {
        for (const tr of s.trains) {
          seen.set(tr.id, tr.enterAt - tr.warnAt);
          if (tier < T.bothSidesFrom) expect(tr.dir).toBe(-1);
        }
        const busy = new Set(
          s.trains
            .filter((tr) => tr.warnAt <= s.time && s.time <= tr.leaveAt)
            .map((tr) => tr.track),
        );
        expect(busy.size).toBeLessThan(s.tracks);
      });
      expect(seen.size).toBeGreaterThan(10);
      for (const warn of seen.values()) expect(warn).toBeCloseTo(t.warnSec);
    }
  });

  it('hops one track at a time, up and down, within the tracks', () => {
    let s = newTrain({ tier: 3 }, THREE, 1);
    const start = s.track;
    s = run(hop(s, -1), T.hopSec + DT);
    expect(s.track).toBe(start - 1);
    let top = s;
    for (let k = 0; k < 10; k++) top = run(hop(top, -1), T.hopSec + DT);
    expect(top.track).toBe(0);
  });

  it('a hit costs the active hiker a life, then a moment of safety; out, the next takes over at once', () => {
    let s = newTrain({ tier: 1, lives: 1, timeSec: 60 }, THREE, 2);
    const train = {
      id: 99,
      track: s.track,
      dir: -1 as const,
      cars: ['boxcar' as const],
      length: 120,
      speed: 200,
      warnAt: 0,
      enterAt: 0,
      leaveAt: 5,
    };
    s = { ...s, trains: [train], nextTrain: 99 };
    s = run(s, (322 - 165) / 200 + 0.05);
    expect(s.lastHit?.hikerId).toBe('finn');
    expect(s.lives.finn).toBe(0);
    expect(s.active).toBe('mom');
    expect(s.safeFor).toBeGreaterThan(0);
  });

  it('switches the active hiker every few seconds, as in Dodge', () => {
    const s = run(newTrain({ tier: 1, lives: 99, timeSec: 60 }, THREE, 4), T.switchSec + 0.1);
    expect(s.active).toBe('mom');
    expect(trainSpan({ ...s.trains[0]!, enterAt: 0 }, -1)).toBeNull();
  });

  it('pass: lives left and the grabs by the time the clock runs out; the rest lose Energy', () => {
    const s0 = newTrain({ tier: 2, timeSec: 10 }, THREE, 5);
    const goal = T.tiers[2].grabs;
    const end = run(
      {
        ...s0,
        nextTrain: 99,
        lives: { finn: 1, mom: 0, ellie: 2 },
        grabs: { finn: goal, mom: goal, ellie: goal - 1 },
      },
      11,
    );
    expect(end.over).toBe(true);
    expect(end.time).toBeGreaterThanOrEqual(10);
    expect(stillIn(end)).toEqual(['finn', 'ellie']);
    const r = result(end);
    // Mom is out; Ellie is one grab short.
    expect(r.passing).toEqual({ moveOn: ['finn'], goBack: ['mom', 'ellie'], stays: false });
    expect(r.pays).toEqual({
      mom: { energy: T.failEnergy },
      ellie: { energy: T.failEnergy },
    });
  });

  it('it ends early once every hiker still in has their grabs', () => {
    const s0 = newTrain({ tier: 1, timeSec: 40 }, THREE, 5);
    const goal = T.tiers[1].grabs;
    const end = run(
      {
        ...s0,
        nextTrain: 99,
        lives: { finn: 1, mom: 0, ellie: 2 },
        grabs: { finn: goal, mom: 0, ellie: goal },
      },
      1,
    );
    expect(end.over).toBe(true);
    expect(end.time).toBeLessThan(0.1);
    expect(result(end).safe).toEqual(['finn', 'ellie']);
  });

  it('running: A D or the arrows run along the track smoothly at [70] units/s, within the screen', () => {
    let s = runTo({ ...newTrain({ tier: 1, timeSec: 60 }, THREE, 1), nextTrain: 99 }, 1);
    const x0 = s.x;
    s = run(s, 1);
    expect(s.x - x0).toBeCloseTo(T.runSpeed, 0);
    // Smooth: a little each step.
    const a = tick(s, DT);
    expect(a.x - s.x).toBeCloseTo(T.runSpeed * DT, 5);
    // Stopped, it stays; running while hopping is fine.
    s = runTo(s, 0);
    expect(run(s, 0.5).x).toBe(s.x);
    s = runTo(hop(s, 1), -1);
    const b = run(s, T.hopSec + DT);
    expect(b.track).toBe(s.track + 1);
    expect(b.x).toBeLessThan(s.x);
    // Never off the screen.
    expect(run(runTo(s, 1), 10).x).toBe(320 - T.runMargin);
    expect(run(runTo(s, -1), 10).x).toBe(T.runMargin);
  });

  it.each(TIERS)(
    'Tier %i: [2] gear out at a time, never dropped on a busy track or next to the sprite',
    (tier) => {
      let s = newTrain({ tier, lives: 99, timeSec: 60 }, THREE, tier * 7);
      expect(s.gear).toHaveLength(T.gearOut);
      const mem = {};
      const rng = seedRng(tier);
      const seen = new Set(s.gear.map((g) => g.id));
      let drops = 0;
      for (let t = 0; t < 60 && !s.over; t += DT) {
        const a = trainBot(s, mem, rng, s.time);
        if (a && 'hop' in a) s = hop(s, a.hop);
        else if (a) s = runTo(s, a.run);
        s = tick(s, DT);
        expect(s.gear.length).toBe(T.gearOut);
        for (const g of s.gear) {
          if (seen.has(g.id)) continue;
          seen.add(g.id);
          drops++;
          expect(trackBusy(s, g.track)).toBe(false);
          expect(fromSprite(s, g.track, g.x)).toBeGreaterThanOrEqual(T.gearFar);
          expect(g.x).toBeGreaterThanOrEqual(T.gearMargin);
          expect(g.x).toBeLessThanOrEqual(320 - T.gearMargin);
        }
      }
      // The bot ran for the gear and grabbed some.
      expect(drops).toBeGreaterThan(3);
    },
  );

  it('a grab counts for the active hiker; each needs the tier’s grabs', () => {
    expect(TIERS.map((t) => newTrain({ tier: t }, THREE, 1).goal)).toEqual(
      TIERS.map((t) => T.tiers[t].grabs),
    );
    expect(newTrain({ tier: 1, grabs: 7 }, THREE, 1).goal).toBe(7);
    let s = { ...newTrain({ tier: 1, timeSec: 60 }, THREE, 3), nextTrain: 99 };
    const g = s.gear[0]!;
    s = { ...s, track: g.track, x: g.x - T.grabReach - 4 };
    s = runTo(s, 1);
    for (let k = 0; k < 60 && s.grabs.finn === 0; k++) s = tick(s, DT);
    expect(s.grabs).toEqual({ finn: 1, mom: 0, ellie: 0 });
    expect(s.lastGrab?.hikerId).toBe('finn');
    expect(s.gear.some((x) => x.id === g.id)).toBe(false);
    expect(s.gear).toHaveLength(T.gearOut);
    // After the switch, grabs count for Mom.
    s = { ...run(runTo(s, 0), T.switchSec), nextTrain: 99 };
    expect(s.active).toBe('mom');
    const h = s.gear[0]!;
    s = tick({ ...s, track: h.track, x: h.x }, DT);
    expect(spriteTrack(s)).toBe(h.track);
    expect(s.grabs.mom).toBe(1);
    expect(s.grabs.finn).toBe(1);
  });

  it('the bot grabs enough to pass at Tier I', () => {
    let s = newTrain({ tier: 1 }, ['finn'], 11);
    const mem = {};
    const rng = seedRng(2);
    for (let t = 0; t < 60 && !s.over; t += DT) {
      const a = trainBot(s, mem, rng, s.time);
      if (a && 'hop' in a) s = hop(s, a.hop);
      else if (a) s = runTo(s, a.run);
      s = tick(s, DT);
    }
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(['finn']);
  });

  it('fog: on at Tiers IV and V, and the setting can switch it', () => {
    expect(newTrain({ tier: 3 }, THREE, 1).fog).toBe(false);
    expect(newTrain({ tier: 4 }, THREE, 1).fog).toBe(true);
    expect(newTrain({ tier: 5, fog: 'off' }, THREE, 1).fog).toBe(false);
    expect(newTrain({ tier: 1, fog: 'on' }, THREE, 1).fog).toBe(true);
  });
});
