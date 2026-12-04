import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { coastalCliffBot } from './bot';
import { jump, newCoastalCliff, result, tick, type CoastalCliffState } from './logic';

const CC = BALANCE.minigames.coastalCliff;
const toMeter = (s: CoastalCliffState) => tick(s, CC.introSec + CC.panSec + 0.01);
const land = (s: CoastalCliffState) => tick(tick(s, CC.runSec + 0.01), CC.flightSec + 0.01);
/** Waits until the meter reads about `p`, then jumps. */
function jumpAt(s: CoastalCliffState, p: number): CoastalCliffState {
  const sweep = CC.tiers[s.tier].meterSec;
  return jump(tick(s, p * sweep));
}

describe('Coastal Cliff', () => {
  it('opens on the cliff, pans back, then the meter sweeps', () => {
    const s = newCoastalCliff({ tier: 1 }, ['a'], 1);
    expect(s.stage).toBe('intro');
    expect(toMeter(s).stage).toBe('meter');
  });

  it('too little power is short (back); too much goes over the edge (stays, with a Fall)', () => {
    let s = toMeter(newCoastalCliff({ tier: 1 }, ['a', 'b', 'c'], 2));
    s = land(jumpAt(s, 0.05));
    expect(s.landing).toBe('short');
    s = tick(s, 1.5);
    s = land(jumpAt(s, 0.999));
    expect(s.landing).toBe('over');
    s = tick(s, 1.5);
    // The zone's middle at Tier I (no wind, no tide).
    const target =
      (CC.edgeX - CC.edgeMargin - CC.tiers[1].zone / 2 - CC.launchX - CC.jump[0]) /
      (CC.jump[1] - CC.jump[0]);
    s = land(jumpAt(s, target));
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
      for (let k = 0; k < 3000 && !s.over; k++) {
        if (coastalCliffBot(s, mem, rng)) s = jump(s);
        s = tick(s, 1 / 120);
      }
      made += result(s).safe.length;
    }
    expect(made).toBeGreaterThanOrEqual(14);
  });
});
