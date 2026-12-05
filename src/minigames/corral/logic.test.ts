import { describe, expect, it } from 'vitest';
import { corralBot } from './bot';
import { hold, newCorral, result, share, tick, type CorralState, type Dir } from './logic';

const walk = (s: CorralState, d: Dir, steps: number) => {
  s = hold(s, d);
  for (let i = 0; i < steps * 6; i++) s = tick(s, 1 / 84);
  return hold(s, null);
};

describe('Corral', () => {
  it('a rope from fence to fence ropes off the side without the elk', () => {
    let s = newCorral({ tier: 1 }, ['a'], 1);
    s = { ...s, elk: { x: 50, y: 20, vx: 0, vy: 0 } };
    s = walk(s, 3, 22);
    s = walk(s, 0, 39);
    expect(s.rope.length).toBe(0);
    // x 1–10 of 62 columns: about a sixth.
    expect(share(s)).toBeGreaterThan(0.12);
    expect(share(s)).toBeLessThan(0.2);
  });

  it('the elk touching the rope snaps it, and the hiker fails', () => {
    let s = newCorral({ tier: 1 }, ['a', 'b'], 1);
    s = { ...s, elk: { x: 32, y: 34, vx: 0, vy: 0 } };
    s = walk(s, 0, 4);
    expect(s.caught).toEqual(['a']);
    expect(s.rope.length).toBe(0);
  });

  it('enough meadow roped off: everyone not caught passes', () => {
    let s = newCorral({ tier: 1 }, ['a', 'b'], 1);
    s = { ...s, caught: ['a'], elk: { x: 60, y: 3, vx: 0, vy: 0 } };
    s = walk(s, 3, 20);
    s = walk(s, 0, 39);
    s = walk(s, 1, 2);
    for (let i = 0; i < 10; i++) s = tick(s, 0.05);
    expect(s.won).toBe(share(s) >= 0.55);
  });

  it('the demo bot ropes off the meadow at Tier I', () => {
    let wins = 0;
    for (let seed = 1; seed <= 4; seed++) {
      let s = newCorral({ tier: 1 }, ['a', 'b', 'c'], seed);
      const mem = {};
      for (let i = 0; i < 60 * 240 && !s.over; i++) {
        s = hold(s, corralBot(s, mem));
        s = tick(s, 1 / 60);
      }
      if (result(s).safe.length) wins++;
    }
    expect(wins).toBeGreaterThanOrEqual(2);
  });
});
