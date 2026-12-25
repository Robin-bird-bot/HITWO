import { describe, expect, it } from 'vitest';
import { hailstormBot } from './bot';
import { HERO, newHailstorm, result, setAim, throwBall, tick, type HailstormState } from './logic';

const run = (s: HailstormState, sec: number) => {
  for (let i = 0; i < sec * 60 && !s.over; i++) s = tick(s, 1 / 60);
  return s;
};

describe('Hailstorm', () => {
  it('on one device it goes as it did before there were several (96, section 2)', () => {
    // [tier, steps, stones there ever were, where they were in all, who passed], from the game before.
    const before = [
      [1, 3303, 45, 3364060, 'ac'],
      [2, 3738, 60, 5165263, 'abc'],
      [3, 3875, 75, 6998543, 'ac'],
      [4, 3353, 90, 7101876, 'ac'],
      [5, 3259, 105, 7247982, 'ac'],
    ] as const;
    for (const row of before) {
      const [tier] = row;
      const extra = tier === 3 ? { extraLives: 1 } : {};
      let s = newHailstorm({ tier, ...extra }, ['a', 'b', 'c'], 11 * tier);
      let sum = 0;
      let n = 0;
      while (!s.over && n < 60 * 200) {
        // The second hiker only stands there.
        const a = s.turns.at === 1 ? null : hailstormBot(s);
        if (a === 'throw') s = throwBall(s);
        else if (a) s = setAim(s, a.aim);
        s = tick(s, 1 / 60);
        n++;
        for (const st of s.stones) sum += st.x + 2 * st.y;
        sum += 7 * s.balls.length;
      }
      expect([tier, n, s.ids, Math.round(sum), result(s).safe.join('')]).toEqual(row);
    }
  });

  it('a snowball breaks a big stone into two middling ones', () => {
    let s = newHailstorm({ tier: 1 }, ['a'], 1);
    s = { ...s, stones: [{ id: 1, x: HERO.x + 60, y: HERO.y, vx: 0, vy: 0, size: 'big' }] };
    s = throwBall(setAim(s, 0));
    s = run(s, 0.6);
    expect(s.stones.map((x) => x.size)).toEqual(['medium', 'medium']);
  });

  it('a stone that reaches the hiker costs a heart, with a moment safe after', () => {
    let s = newHailstorm({ tier: 1 }, ['a'], 1);
    s = { ...s, stones: [{ id: 1, x: HERO.x + 30, y: HERO.y, vx: -40, vy: 0, size: 'big' }] };
    s = run(s, 0.6);
    expect(s.throwers[0]!.hearts).toBe(2);
  });

  it('out of hearts fails; clearing the hail passes', () => {
    let s = newHailstorm({ tier: 5 }, ['a', 'b'], 1);
    s = { ...s, stones: [{ id: 1, x: HERO.x + 20, y: HERO.y, vx: -40, vy: 0, size: 'big' }] };
    s = run(s, 2.5);
    s = { ...s, stones: [] };
    s = run(s, 5);
    const r = result(s);
    expect(r.hit.map((h) => h.hikerId)).toContain('a');
    expect(r.safe).toContain('b');
  });

  it('the demo bot weathers Tier I', () => {
    let passed = 0;
    for (let seed = 1; seed <= 8; seed++) {
      let s = newHailstorm({ tier: 1 }, ['a'], seed);
      for (let i = 0; i < 60 * 45 && !s.over; i++) {
        const a = hailstormBot(s);
        if (a === 'throw') s = throwBall(s);
        else if (a) s = setAim(s, a.aim);
        s = tick(s, 1 / 60);
      }
      if (result(s).safe.includes('a')) passed++;
    }
    expect(passed).toBeGreaterThanOrEqual(6);
  });
});
