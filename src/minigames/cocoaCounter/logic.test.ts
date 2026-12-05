import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { cocoaCounterBot } from './bot';
import {
  DOOR,
  move,
  newCocoaCounter,
  result,
  serve,
  tick,
  winFor,
  type CocoaCounterState,
} from './logic';

const CC = BALANCE.minigames.cocoaCounter;
const run = (s: CocoaCounterState, sec: number) => {
  for (let i = 0; i < sec * 60 && !s.over; i++) s = tick(s, 1 / 60);
  return s;
};

describe('Cocoa Counter', () => {
  it('a mug that reaches someone serves them', () => {
    let s = newCocoaCounter({ tier: 1 }, ['a'], 1);
    s = {
      ...s,
      nextIn: 99,
      customers: [{ id: 50, counter: 0, x: 120, state: 'walk', t: 0, kind: 0 }],
    };
    s = serve(s);
    s = run(s, 1.5);
    expect(s.served).toBe(1);
  });

  it('a mug with nobody to catch it is a miss, and three misses end the shift', () => {
    let s = newCocoaCounter({ tier: 1 }, ['a', 'b'], 1);
    s = { ...s, nextIn: 99 };
    s = run(serve(s), 3);
    expect(s.misses.map((m) => m.why)).toEqual(['mug']);
    s = run(serve(move(s, 1)), 3);
    s = run(serve(move(s, 1)), 3);
    expect(s.shiftOver || s.turns.at === 1).toBe(true);
  });

  it('someone who reaches the pot cold is a miss', () => {
    let s = newCocoaCounter({ tier: 1 }, ['a'], 1);
    s = {
      ...s,
      nextIn: 99,
      customers: [{ id: 50, counter: 1, x: DOOR, state: 'walk', t: 0, kind: 0 }],
    };
    s = run(s, 20);
    expect(s.misses.some((m) => m.why === 'cold')).toBe(true);
  });

  it('winnings climb with the number served', () => {
    expect(winFor(CC.served.small - 1, 1)).toEqual({});
    expect(winFor(CC.served.small, 1).morale).toBeGreaterThan(0);
    expect(winFor(CC.served.medium, 3).energy).toBeGreaterThan(0);
    expect(winFor(CC.served.big, 5).morale).toBeGreaterThan(0);
  });

  it('the demo bot serves enough for a prize at Tier I', () => {
    let good = 0;
    for (let seed = 1; seed <= 6; seed++) {
      let s = newCocoaCounter({ tier: 1 }, ['a'], seed);
      const mem = {};
      for (let i = 0; i < 60 * 60 && !s.over; i++) {
        const a = cocoaCounterBot(s, mem);
        if (a === 'up') s = move(s, -1);
        else if (a === 'down') s = move(s, 1);
        else if (a === 'serve') s = serve(s);
        s = tick(s, 1 / 60);
      }
      if (Object.keys(result(s).wins?.a ?? {}).length) good++;
    }
    expect(good).toBeGreaterThanOrEqual(5);
  });
});
