import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { coastalCliffBot } from './bot';
import {
  jump,
  mash,
  newCoastalCliff,
  promptX,
  reach,
  result,
  takeoffQuality,
  tick,
  zoneAt,
  type CoastalCliffState,
} from './logic';

const CC = BALANCE.minigames.coastalCliff;
const DT = 1 / 120;
const toReady = (s: CoastalCliffState) => tick(s, CC.introSec + CC.panSec + 0.01);

/** Mashes up to `speed`, then holds it there until the prompt shows. */
function runAt(s0: CoastalCliffState, speed: number): CoastalCliffState {
  let s = s0;
  for (let k = 0; k < 2000 && s.stage !== 'prompt'; k++) {
    if (s.speed + CC.pressGain <= speed + 1e-9) s = mash(s);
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
    s = mash(s);
    expect(s.stage).toBe('run');
    expect(s.speed).toBeCloseTo(CC.pressGain);
  });

  it('mashing fills the speed bar, and it drains (slower at Tier I)', () => {
    const one = tick(mash(mash(mash(toReady(newCoastalCliff({ tier: 1 }, ['a'], 1))))), 0.5);
    const two = tick(mash(mash(mash(toReady(newCoastalCliff({ tier: 2 }, ['a'], 1))))), 0.5);
    expect(one.speed).toBeCloseTo(3 * CC.pressGain - 0.5 * CC.tiers[1].drain);
    expect(two.speed).toBeCloseTo(3 * CC.pressGain - 0.5 * CC.tiers[2].drain);
    expect(CC.tiers[1].drain).toBeLessThan(CC.tiers[2].drain);
  });

  it('A/D and ← → only count when the side changes', () => {
    let s = toReady(newCoastalCliff({ tier: 1 }, ['a'], 1));
    s = mash(mash(mash(s, 'left'), 'left'), 'right');
    expect(s.speed).toBeCloseTo(2 * CC.pressGain);
    s = mash(s);
    expect(s.speed).toBeCloseTo(3 * CC.pressGain);
  });

  it('near the rock the game slows down and the prompt shows; mashing stops counting', () => {
    let s = runAt(toReady(newCoastalCliff({ tier: 1 }, ['a'], 1)), 0.5);
    expect(s.stage).toBe('prompt');
    expect(s.x).toBeGreaterThanOrEqual(promptX());
    const held = s.speed;
    expect(mash(s)).toBe(s);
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

  it('a tap only jumps once the prompt has been up a moment; a key jumps at once', () => {
    const s = runAt(toReady(newCoastalCliff({ tier: 1 }, ['a'], 1)), 0.5);
    expect(jump(s, 'tap')).toBe(s);
    expect(jump(s, 'key').stage).toBe('flight');
    expect(jump(tick(s, CC.tapLockSec + 0.01), 'tap').stage).toBe('flight');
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
        if (move === 'mash') s = mash(s);
        if (move === 'jump') s = jump(s);
        s = tick(s, DT);
      }
      expect(s.over).toBe(true);
      made += result(s).safe.length;
    }
    expect(made).toBeGreaterThanOrEqual(14);
  });
});
