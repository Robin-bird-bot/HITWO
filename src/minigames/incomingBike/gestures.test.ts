/**
 * Incoming Bike! on a phone (60-phone-controls.md, section 8.4): what the
 * bubbles show by tier (a swipe; a double tap from Tier II; two swipes in a
 * row from III; three from IV; crossed out at V), the odds, the combo's
 * [0.6 s], a wrong swipe's stumble, and the bot playing them.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { TIERS, type Tier } from '../types';
import { incomingBikeBot } from './bot';
import {
  comboCold,
  comboLength,
  DOUBLE_TAP,
  doubleTapShare,
  gestureSign,
  gestureSigns,
  isGestureSign,
  phoneSigns,
  SWIPES,
} from './gestures';
import { newIncomingBike, onTrail, press, tick, type BikeState } from './logic';

const B = BALANCE.minigames.incomingBike;
const PB = BALANCE.phone.reaction.incomingBike;
const DT = 1 / 120;

function until(s0: BikeState, when: (s: BikeState) => boolean): BikeState {
  let s = s0;
  for (let k = 0; k < 120 * 60 && !when(s) && !s.over; k++) s = tick(s, DT);
  return s;
}
const phone = (tier: Tier, seed = 1, order = ['finn']) =>
  newIncomingBike({ tier, input: 'swipe' }, order, seed);

/** Every bike's signs over many seeded games at a tier. */
function bikesAt(tier: Tier, games = 30): { signs: readonly string[]; crossed: boolean }[] {
  const out: { signs: readonly string[]; crossed: boolean }[] = [];
  for (let seed = 1; seed <= games; seed++) {
    let s = phone(tier, seed);
    const seen = new Set<number>();
    for (let k = 0; k < 120 * 90 && !s.over; k++) {
      for (const b of onTrail(s)) {
        if (seen.has(b.id)) continue;
        seen.add(b.id);
        out.push({ signs: b.signs, crossed: b.crossed });
        // Do it right away (crossed ones are left), so the game goes on.
      }
      const b = onTrail(s).find((x) => !x.crossed);
      if (b && s.turnTime >= b.ringAt) s = press(s, b.signs[b.done]!);
      s = tick(s, DT);
    }
  }
  return out;
}

describe('what a bubble shows by tier (section 8.4)', () => {
  it('the odds: double taps [0, 0.3, 0.25, 0.2, 0.2]; `two` and `twoKeys` are the combos', () => {
    expect(TIERS.map(doubleTapShare)).toEqual([0, 0.3, 0.25, 0.2, 0.2]);
    expect(gestureSigns(1)).toEqual([...SWIPES]);
    expect(gestureSigns(2)).toEqual([...SWIPES, DOUBLE_TAP]);
    // Tier III: two in a row only; IV and V: three too.
    expect(B.tiers[3].two).toBeGreaterThan(0);
    expect(B.tiers[3].twoKeys).toBe(0);
    expect(B.tiers[4].twoKeys).toBeGreaterThan(0);
  });

  it('Tier I: one swipe each, never a double tap, never crossed out', () => {
    const bikes = bikesAt(1, 10);
    expect(bikes.length).toBeGreaterThan(20);
    for (const b of bikes) {
      expect(b.signs).toHaveLength(1);
      expect(SWIPES).toContain(b.signs[0]);
      expect(b.crossed).toBe(false);
    }
  });

  it('Tier II: double taps come, about their share; still no combos', () => {
    const bikes = bikesAt(2);
    const doubles = bikes.filter((b) => b.signs[0] === DOUBLE_TAP).length / bikes.length;
    expect(doubles).toBeGreaterThan(PB.doubleTap[1] - 0.12);
    expect(doubles).toBeLessThan(PB.doubleTap[1] + 0.12);
    expect(bikes.every((b) => b.signs.length === 1)).toBe(true);
  });

  it('Tier III: two swipes in a row (never the same twice running); Tier IV: three', () => {
    const three = bikesAt(3);
    expect(three.some((b) => b.signs.length === 2)).toBe(true);
    expect(three.every((b) => b.signs.length <= 2)).toBe(true);
    const four = bikesAt(4);
    expect(four.some((b) => b.signs.length === 3)).toBe(true);
    for (const b of [...three, ...four]) {
      if (b.signs.length > 1) expect(b.signs.every((k) => SWIPES.includes(k as never))).toBe(true);
      for (let k = 1; k < b.signs.length; k++) expect(b.signs[k]).not.toBe(b.signs[k - 1]);
    }
    // On a phone two bikes never come at once: `two` is the combos'.
    expect(three.length).toBeGreaterThan(0);
  });

  it('Tier V: now and then a crossed-out single swipe', () => {
    const bikes = bikesAt(5);
    const crossed = bikes.filter((b) => b.crossed);
    expect(crossed.length).toBeGreaterThan(0);
    for (const b of crossed) {
      expect(b.signs).toHaveLength(1);
      expect(b.signs[0]).not.toBe(DOUBLE_TAP);
    }
  });

  it('phoneSigns and comboLength are seeded', () => {
    expect(phoneSigns(seedRng(9), 4)).toEqual(phoneSigns(seedRng(9), 4));
    expect(comboLength(seedRng(3), 1)).toBe(1);
  });
});

describe('gestures as signs', () => {
  it('a swipe is its way; a double tap is the target; a single tap is nothing', () => {
    expect(gestureSign({ kind: 'swipe', way: 'left' })).toBe('left');
    expect(gestureSign({ kind: 'swipe', way: 'up-left' })).toBeNull();
    expect(gestureSign({ kind: 'double tap' })).toBe(DOUBLE_TAP);
    expect(gestureSign({ kind: 'tap' })).toBeNull();
    expect(isGestureSign('up')).toBe(true);
    expect(isGestureSign('double')).toBe(true);
    expect(isGestureSign('ArrowUp')).toBe(false);
  });
});

describe('combos and mistakes', () => {
  /** A Tier IV game, ticked until a bike asks for a combo. */
  function comboBike(): { s: BikeState; id: number } {
    for (let seed = 1; seed < 200; seed++) {
      let s = phone(4, seed);
      for (let k = 0; k < 120 * 60 && !s.over; k++) {
        const b = onTrail(s)[0];
        if (b && b.signs.length > 1 && !b.crossed) return { s, id: b.id };
        if (b && !b.crossed) s = press(s, b.signs[b.done]!);
        s = tick(s, DT);
      }
    }
    throw new Error('no combo');
  }

  it('each swipe within [0.6 s] of the last: the combo goes on and dodges', () => {
    const start = comboBike();
    const id = start.id;
    let s = start.s;
    const bike = () => s.bikes.find((b) => b.id === id)!;
    const n = bike().signs.length;
    for (let k = 0; k < n; k++) {
      s = press(s, bike().signs[k]!);
      if (k < n - 1) {
        expect(bike().done).toBe(k + 1);
        for (let j = 0; j < Math.round((PB.comboGapSec - 0.1) / DT); j++) s = tick(s, DT);
        expect(bike().done).toBe(k + 1);
      }
    }
    expect(bike()).toMatchObject({ outcome: 'dodged', how: 'hop' });
  });

  it('too slow: the combo starts over (no heart lost)', () => {
    const start = comboBike();
    const id = start.id;
    let s = start.s;
    const hearts = s.heartsLeft;
    s = press(s, s.bikes.find((b) => b.id === id)!.signs[0]!);
    for (let j = 0; j < Math.round((PB.comboGapSec + 0.05) / DT); j++) s = tick(s, DT);
    const b = s.bikes.find((x) => x.id === id)!;
    expect(b.outcome).toBeUndefined();
    expect(b.done).toBe(0);
    expect(s.heartsLeft).toBe(hearts);
    expect(comboCold(1, 0, PB.comboGapSec)).toBe(false);
    expect(comboCold(1, 0, PB.comboGapSec + 0.01)).toBe(true);
    expect(comboCold(0, 1, 9)).toBe(false);
  });

  it('a wrong swipe stumbles, as a wrong key does', () => {
    let s = until(phone(1), (x) => onTrail(x).length > 0);
    const b = onTrail(s)[0]!;
    s = press(
      s,
      SWIPES.find((k) => k !== b.signs[0])!,
    );
    expect(s.heartsLeft).toBe(B.hearts - 1);
    expect(s.stumbleUntil).toBeGreaterThan(s.turnTime);
  });
});

describe('the bot learns the gestures', () => {
  function passRate(tier: Tier, runs = 30): number {
    let passed = 0;
    for (let seed = 1; seed <= runs; seed++) {
      let s = phone(tier, seed);
      const mem: Record<string, unknown> = {};
      const rng = seedRng(seed * 7 + 1);
      for (let k = 0; k < 120 * 120 && !s.over; k++) {
        const sign = incomingBikeBot(s, mem, rng, s.time);
        if (sign) s = press(s, sign);
        s = tick(s, DT);
      }
      if (s.turns.done.finn) passed++;
    }
    return passed / runs;
  }

  it('does double taps and combos in time: most hikers pass Tier I, and some pass Tier V', () => {
    expect(passRate(1)).toBeGreaterThanOrEqual(0.7);
    expect(passRate(5)).toBeGreaterThan(0);
  });

  it('never breaks a combo by waiting', () => {
    expect(PB.botComboSec[1]).toBeLessThan(PB.comboGapSec);
  });
});
