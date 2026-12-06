import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { coastalCliffBot } from './bot';
import {
  jump,
  newCoastalCliff,
  promptX,
  reach,
  result,
  stride,
  takeoffQuality,
  tick,
  tookSameSide,
  zoneAt,
  type CoastalCliffState,
} from './logic';

const CC = BALANCE.minigames.coastalCliff;
const DT = 1 / 120;
const toReady = (s: CoastalCliffState) => tick(s, CC.introSec + CC.panSec + 0.01);

/** The other side from the last press. */
const other = (s: CoastalCliffState) => (s.lastSide === 'left' ? 'right' : 'left');
/** Runs (left and right in turn) up to `speed`, then holds it there until the prompt shows. */
function runAt(s0: CoastalCliffState, speed: number): CoastalCliffState {
  let s = s0;
  for (let k = 0; k < 2000 && s.stage !== 'prompt'; k++) {
    if (s.speed + CC.alternateGain <= speed + 1e-9) s = stride(s, other(s));
    else if (s.stage === 'run') s = { ...s, speed };
    s = tick(s, DT);
  }
  return s;
}
/** Waits in the prompt until the jumper is `before` units from the rock, then jumps. */
function jumpAt(s0: CoastalCliffState, before: number): CoastalCliffState {
  let s = s0;
  while (s.stage === 'prompt' && s.x < CC.rockX - before) s = tick(s, DT);
  return jump(s);
}
const land = (s: CoastalCliffState) => tick(s, CC.flightSec + 0.01);

describe('Coastal Cliff: run, then jump', () => {
  it('opens on the cliff, pans back, then waits for the first press to run', () => {
    let s = newCoastalCliff({ tier: 1 }, ['a'], 1);
    expect(s.stage).toBe('intro');
    s = tick(toReady(s), 2);
    expect(s.stage).toBe('ready');
    expect(s.x).toBe(CC.startX);
    s = stride(s, 'right');
    expect(s.stage).toBe('run');
    expect(s.speed).toBeCloseTo(CC.alternateGain);
  });

  it('left and right in turn build speed, and it falls on its own', () => {
    let s = toReady(newCoastalCliff({ tier: 1 }, ['a'], 1));
    s = stride(stride(stride(stride(s, 'left'), 'right'), 'left'), 'right');
    expect(s.speed).toBeCloseTo(4 * CC.alternateGain);
    expect(tookSameSide(s)).toBe(false);
    const later = tick(s, 0.5);
    expect(later.speed).toBeCloseTo(4 * CC.alternateGain - 0.5 * CC.decayPerSec);
    // Every tier falls the same.
    const five = tick(stride(toReady(newCoastalCliff({ tier: 5 }, ['a'], 1)), 'left'), 0.1);
    expect(five.speed).toBeCloseTo(CC.alternateGain - 0.1 * CC.decayPerSec);
    // It never goes below 0.
    expect(tick(s, 60).speed).toBe(0);
  });

  it('the same side twice slows you down and says SLOW DOWN! TAKE TURNS. for a moment', () => {
    let s = toReady(newCoastalCliff({ tier: 1 }, ['a'], 1));
    s = stride(stride(stride(s, 'left'), 'right'), 'left');
    expect(s.speed).toBeCloseTo(3 * CC.alternateGain);
    s = stride(s, 'left');
    expect(s.speed).toBeCloseTo(3 * CC.alternateGain - CC.samePenalty);
    expect(tookSameSide(s)).toBe(true);
    expect(tookSameSide(tick(s, CC.sameWordSec + 0.01))).toBe(false);
    // Never below 0, even from a standing start.
    let t = toReady(newCoastalCliff({ tier: 1 }, ['a'], 1));
    t = stride(stride(t, 'right'), 'right');
    expect(t.speed).toBe(0);
    expect(t.stage).toBe('run');
    // And never above 1.
    let u = toReady(newCoastalCliff({ tier: 1 }, ['a'], 1));
    for (let k = 0; k < 40; k++) u = stride(u, other(u));
    expect(u.speed).toBe(1);
  });

  it('each hiker starts fresh: no speed, no side, no warning', () => {
    let s = toReady(newCoastalCliff({ tier: 1 }, ['a', 'b'], 1));
    s = stride(stride(s, 'left'), 'left');
    expect(tookSameSide(s)).toBe(true);
    // Trip on the rock, then wait for the next hiker.
    for (let k = 0; k < 20000 && s.turns.at === 0; k++) s = tick(s, DT);
    expect(s.turns.at).toBe(1);
    expect([s.speed, s.lastSide, s.sameAt]).toEqual([0, null, null]);
  });

  it('near the rock the game slows down and the prompt shows; running stops counting', () => {
    let s = runAt(toReady(newCoastalCliff({ tier: 1 }, ['a'], 1)), 0.5);
    expect(s.stage).toBe('prompt');
    expect(s.x).toBeGreaterThanOrEqual(promptX());
    const held = s.speed;
    expect(stride(s, other(s))).toBe(s);
    expect(stride(s, s.lastSide!)).toBe(s);
    // Slowed down: a second moves the jumper only `slowMo` as far.
    const before = s.x;
    s = tick(s, 0.1);
    expect(s.x - before).toBeCloseTo((CC.runPace[0] + held * CC.runPace[1]) * 0.1 * CC.slowMo);
    expect(s.speed).toBe(held);
  });

  it('the later the press (up to the rock), the better the takeoff and the farther the jump', () => {
    expect(takeoffQuality(promptX())).toBeCloseTo(CC.worstTakeoff);
    expect(takeoffQuality(CC.rockX)).toBeCloseTo(1);
    const ready = runAt(toReady(newCoastalCliff({ tier: 1 }, ['a'], 1)), 0.7);
    const early = jumpAt(ready, CC.promptDist - 1);
    const late = jumpAt(ready, 1);
    expect(late.quality).toBeGreaterThan(early.quality);
    expect(late.landX).toBeGreaterThan(early.landX);
    expect(late.landX).toBeCloseTo(reach(late.takeoffX, late.speed, late.quality));
  });

  it('the jump only counts in the prompt, and works at once', () => {
    const ready = toReady(newCoastalCliff({ tier: 1 }, ['a'], 1));
    expect(jump(ready)).toBe(ready);
    const running = stride(ready, 'left');
    expect(jump(running)).toBe(running);
    const s = runAt(ready, 0.5);
    expect(jump(s).stage).toBe('flight');
  });

  it('missing the prompt trips on the rock: back, like short', () => {
    let s = runAt(toReady(newCoastalCliff({ tier: 1 }, ['a'], 1)), 0.5);
    for (let k = 0; k < 4000 && s.stage === 'prompt'; k++) s = tick(s, DT);
    expect(s.stage).toBe('landed');
    expect(s.landing).toBe('trip');
    s = tick(s, 1.5);
    expect(s.over).toBe(true);
    const r = result(s);
    expect(r.passing?.goBack).toEqual(['a']);
    expect(r.fell).toEqual([]);
  });

  it('too slow is short (back); too fast goes over the edge (stays, with a Fall); between makes it', () => {
    let s = toReady(newCoastalCliff({ tier: 1 }, ['a', 'b', 'c'], 2));
    s = land(jumpAt(runAt(s, 0.1), 1));
    expect(s.landing).toBe('short');
    s = tick(s, 1.5);
    s = land(jumpAt(runAt(s, 1), 0.5));
    expect(s.landing).toBe('over');
    s = tick(s, 1.5);
    // The speed that lands on the zone's middle, jumping 1 before the rock (Tier I: no wind, no tide).
    const z = zoneAt(s, 0);
    const takeoff = CC.rockX - 1;
    const speed =
      ((z.from + z.to) / 2 - takeoff - CC.jump[0]) /
      ((CC.jump[1] - CC.jump[0]) * takeoffQuality(takeoff));
    expect(speed).toBeGreaterThan(0);
    expect(speed).toBeLessThan(1);
    s = land(jumpAt(runAt(s, speed), 1));
    expect(s.landing).toBe('made');
    s = tick(s, 1.5);
    const r = result(s);
    expect(r.passing?.moveOn).toEqual(['c']);
    expect(r.passing?.goBack).toEqual(['a', 'b']);
    expect(r.fell).toEqual(['b']);
  });

  it('the bot makes most jumps at Tier I', () => {
    let made = 0;
    for (let seed = 1; seed <= 10; seed++) {
      let s = newCoastalCliff({ tier: 1 }, ['a', 'b'], seed);
      const mem = {};
      const rng = seedRng(seed);
      for (let k = 0; k < 6000 && !s.over; k++) {
        const move = coastalCliffBot(s, mem, rng);
        if (move === 'jump') s = jump(s);
        else if (move) {
          // Never the same side twice.
          expect(move).not.toBe(s.lastSide);
          s = stride(s, move);
        }
        s = tick(s, DT);
      }
      expect(s.over).toBe(true);
      made += result(s).safe.length;
    }
    expect(made).toBeGreaterThanOrEqual(14);
  });
});
