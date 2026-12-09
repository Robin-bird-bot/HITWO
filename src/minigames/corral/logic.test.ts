import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playing } from '../quick/turns';
import { corralBot } from './bot';
import {
  COLS,
  FENCE,
  fenceSteps,
  FOX_STARTS,
  hold,
  newCorral,
  result,
  ROWS,
  share,
  startAwayFrom,
  tick,
  type CorralState,
  type Dir,
} from './logic';

const CR = BALANCE.minigames.corral;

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

describe('Corral: a fresh start after a catch (57 §5)', () => {
  it('after a fox catch, the foxes are at their starts and don’t move for 2 s; the next hiker isn’t caught then (100 seeds)', () => {
    expect(CR.grace).toBe(2);
    for (let seed = 1; seed <= 100; seed++) {
      let s = newCorral({ tier: 5 }, ['a', 'b'], seed);
      // The first hiker waits on the top fence, where the foxes run.
      s = { ...s, hiker: { x: 1 + ((seed * 7) % (COLS - 2)), y: 0 } };
      for (let k = 0; k < 60 * 90 && !s.caught.length; k++) s = tick(s, 1 / 60);
      expect(s.caught, `seed ${seed}`).toEqual(['a']);
      expect(s.foxes.map(({ x, y, dir }) => ({ x, y, dir }))).toEqual(
        FOX_STARTS.map(({ x, y, dir }) => ({ x, y, dir })),
      );
      expect(s.grace).toBe(CR.grace);
      // The next hiker starts well away from both foxes along the fence.
      for (const f of s.foxes) {
        const d = fenceSteps(s.cells, f)[s.hiker.y * COLS + s.hiker.x]!;
        expect(d < 0 || d > CR.startAway, `seed ${seed}`).toBe(true);
      }
      // The hand-off, then the grace: nobody moves the foxes, nobody is caught.
      for (let k = 0; k < 600 && !playing(s.turns); k++) s = tick(s, 1 / 60);
      const still = s.foxes;
      for (let k = 0; k < Math.floor(CR.grace * 60) - 1; k++) s = tick(s, 1 / 60);
      expect(s.foxes).toEqual(still);
      expect(s.caught).toEqual(['a']);
      // Then they run again (a quarter second: a couple of cells).
      for (let k = 0; k < 16; k++) s = tick(s, 1 / 60);
      expect(s.caught).toEqual(['a']);
      expect(s.foxes).not.toEqual(still);
    }
  });

  it('the start spot moves when a fox’s corner is within 6 along the fence, and stays when it isn’t', () => {
    const s = newCorral({ tier: 5 }, ['a'], 1);
    const bottom = { x: Math.floor(COLS / 2), y: ROWS - 1 };
    expect(startAwayFrom(s.cells, { x: 4, y: 0 }, FOX_STARTS)).toEqual(bottom);
    expect(startAwayFrom(s.cells, { x: COLS - 1, y: 6 }, FOX_STARTS)).toEqual(bottom);
    expect(startAwayFrom(s.cells, { x: 20, y: 0 }, FOX_STARTS)).toEqual({ x: 20, y: 0 });
    // No foxes (Tiers I–II): it never moves.
    expect(startAwayFrom(s.cells, { x: 1, y: 0 }, [])).toEqual({ x: 1, y: 0 });
    // The bottom middle roped off: the fence cell farthest from both foxes.
    const cells = new Uint8Array(s.cells);
    for (let y = ROWS - 6; y < ROWS - 1; y++)
      for (let x = 1; x < COLS - 1; x++) cells[y * COLS + x] = FENCE;
    const far = startAwayFrom(cells, { x: 3, y: 0 }, FOX_STARTS);
    expect(far).not.toEqual(bottom);
    expect(far.y).toBe(ROWS - 6);
  });

  it('after the elk snaps a rope, the next hiker starts where it began and the elk stays where it is', () => {
    let s = newCorral({ tier: 3 }, ['a', 'b'], 1);
    s = { ...s, elk: { x: 32, y: 34, vx: 0, vy: 0 } };
    s = walk(s, 0, 4);
    expect(s.caught).toEqual(['a']);
    expect(s.hiker).toEqual({ x: 32, y: ROWS - 1 });
    expect(Math.abs(s.elk.x - 32)).toBeLessThan(1);
    expect(Math.abs(s.elk.y - 34)).toBeLessThan(1);
  });
});
