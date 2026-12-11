import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { rockSkippingBot } from './bot';
import { ARROW_KEYS, newRockSkipping, press, result, tick, type RockSkippingState } from './logic';

const RK = BALANCE.minigames.rockSkipping;
const toRing = (s: RockSkippingState) => tick(s, RK.throwSec + 0.01);

describe('Rock Skipping', () => {
  it('the target is the tier’s skips per hiker; arrows only until Tier III', () => {
    const s = newRockSkipping({ tier: 1 }, ['a', 'b'], 1);
    expect(s.target).toBe(RK.tiers[1].perHiker * 2);
    expect(s.keys).toEqual([...ARROW_KEYS]);
    expect(newRockSkipping({ tier: 3 }, ['a'], 1).keys).toContain('a');
  });

  it('the right key skips and the next ring is quicker; the wrong key sinks the stone', () => {
    let s = toRing(newRockSkipping({ tier: 1 }, ['a', 'b'], 2));
    const first = s.ringSec;
    s = press(s, s.key);
    expect(s.skips).toBe(1);
    s = tick(s, RK.hopSec + 0.01);
    expect(s.ringSec).toBeLessThan(first);
    const wrong = s.keys.find((k) => k !== s.key)!;
    s = press(s, wrong);
    expect(s.stage).toBe('sunk');
  });

  it('too late sinks it', () => {
    const s = toRing(newRockSkipping({ tier: 1 }, ['a'], 3));
    expect(tick(s, s.ringSec + 0.01).stage).toBe('sunk');
  });

  it('on a phone (60 §8.5): the arrows only, even from Tier III; the wrong way sinks it', () => {
    expect(newRockSkipping({ tier: 3 }, ['a'], 3).keys).toHaveLength(8);
    const phone = toRing(newRockSkipping({ tier: 3, swipes: true }, ['a'], 3));
    expect(phone.keys).toEqual(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    expect(phone.keys).toContain(phone.key);
    expect(press(phone, phone.key).skips).toBe(1);
    expect(
      press(
        phone,
        phone.keys.find((k) => k !== phone.key)!,
      ).stage,
    ).toBe('sunk');
  });

  it('reaching the target ends it with everyone passing; falling short fails everyone', () => {
    let s = toRing(newRockSkipping({ tier: 1, perHiker: 1 }, ['a', 'b'], 4));
    s = press(s, s.key);
    s = tick(s, RK.hopSec + 0.01);
    s = press(s, s.key);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual(['a', 'b']);
    let f = toRing(newRockSkipping({ tier: 1 }, ['a'], 5));
    f = tick(tick(f, 9), 2);
    expect(f.over).toBe(true);
    expect(result(f).safe).toEqual([]);
  });

  it('the bot usually makes the target at Tier I', () => {
    let wins = 0;
    for (let seed = 1; seed <= 20; seed++) {
      let s = newRockSkipping({ tier: 1 }, ['a', 'b', 'c'], seed);
      const mem = {};
      const rng = seedRng(seed);
      for (let k = 0; k < 6000 && !s.over; k++) {
        const key = rockSkippingBot(s, mem, rng);
        if (key) s = press(s, key);
        s = tick(s, 1 / 60);
      }
      if (result(s).safe.length) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(12);
  });
});
