/**
 * Line-Off's Dec 5 changes (48-hikers-games-and-gallery.md, section 6.3):
 * the sugar cube, obstacles from Tier III, low-tier ants that blunder into
 * the party's line, aggressive ants from Tier III and encircling at Tier V.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { lineOffBot } from './bot';
import { newLineOff, stepTime, tick, turn, type Cell, type LineOffState } from './logic';

const LO = BALANCE.minigames.lineOff;
const key = (c: Cell) => `${c[0]},${c[1]}`;
const mid = Math.floor(LO.rows / 2);

function run(s0: LineOffState, seconds: number, bot = false, seed = 1): LineOffState {
  let s = s0;
  const mem = {};
  const rng = seedRng(seed);
  for (let t = 0; !s.over && t < seconds; t += 1 / 60) {
    if (bot) {
      const d = lineOffBot(s, mem, rng, t);
      if (d) s = turn(s, d);
    }
    s = tick(s, 1 / 60);
  }
  return s;
}

describe('Line-Off, Dec 5: the sugar cube', () => {
  it('one on the board from the start, on a free cell', () => {
    const s = newLineOff({ tier: 1 }, ['a', 'b'], 1);
    expect(s.sugar).toHaveLength(LO.speedFood.count);
    const taken = new Set([...s.party.cells, ...s.ants.cells, ...s.food].map(key));
    for (const c of s.sugar) expect(taken.has(key(c))).toBe(false);
  });

  it('eating it grows the line and gives a burst of ×1.5 for half a second; another comes later', () => {
    let s = newLineOff({ tier: 1 }, ['a'], 2);
    const head = s.party.cells[0]!;
    const cube: Cell = [head[0] + 1, head[1]];
    s = { ...s, sugar: [cube], food: s.food.filter((f) => key(f) !== key(cube)) };
    const before = s.party.cells.length;
    const normal = stepTime(s.party, 0);
    for (let k = 0; k < 60 && s.sugar.length; k++) s = tick(s, 1 / 60);
    expect(s.sugar).toHaveLength(0);
    expect(s.party.cells.length).toBe(before + 1);
    expect(s.events.at(-1)).toMatchObject({ kind: 'sugar', who: 'party' });
    expect(s.party.fastUntil - s.time).toBeGreaterThan(LO.speedFood.sec - 0.1);
    // Faster now (the boost on top of the little speed-up from eating).
    const eatenFast = Math.min(LO.fastest, 1 + s.party.eaten * LO.speedUp);
    expect(stepTime(s.party, s.time)).toBeCloseTo(normal / eatenFast / LO.speedFood.boost);
    expect(stepTime(s.party, s.party.fastUntil + 0.01)).toBeCloseTo(normal / eatenFast);
    // A new one after the wait.
    const ate = s.time;
    while (!s.sugar.length && s.time < ate + LO.speedFood.respawnSec + 1) s = tick(s, 1 / 60);
    expect(s.sugar).toHaveLength(1);
    expect(s.time - ate).toBeGreaterThanOrEqual(LO.speedFood.respawnSec - 0.05);
  });
});

describe('Line-Off, Dec 5: obstacles', () => {
  it('none at Tiers I and II; from Tier III rocks and a stick, mirrored left and right', () => {
    expect(newLineOff({ tier: 1 }, ['a'], 1).obstacles).toHaveLength(0);
    expect(newLineOff({ tier: 2 }, ['a'], 1).obstacles).toHaveLength(0);
    for (let seed = 1; seed <= 10; seed++) {
      const three = newLineOff({ tier: 3 }, ['a'], seed).obstacles;
      expect(three.map((o) => o.kind)).toEqual(['rock', 'rock']);
      const four = newLineOff({ tier: 4 }, ['a'], seed).obstacles;
      expect(four.map((o) => o.kind)).toEqual(['rock', 'rock', 'stick', 'stick']);
      // Each pair mirrors left to right.
      for (let k = 0; k < four.length; k += 2) {
        const left = four[k]!.cells.map((c) => key([LO.cols - 1 - c[0], c[1]])).sort();
        expect(four[k + 1]!.cells.map(key).sort()).toEqual(left);
      }
      // Never on the middle rows, where the lines start, and nothing placed on them.
      const s = newLineOff({ tier: 4 }, ['a', 'b', 'c'], seed);
      const cells = s.obstacles.flatMap((o) => o.cells);
      for (const c of cells) expect(Math.abs(c[1] - mid)).toBeGreaterThan(1);
      const blocked = new Set(cells.map(key));
      for (const c of [...s.food, ...s.sugar]) expect(blocked.has(key(c))).toBe(false);
    }
  });

  it('running into one is a crash', () => {
    let s = newLineOff({ tier: 3 }, ['a'], 4);
    const head = s.party.cells[0]!;
    // Put a rock right in front of the party's head.
    s = {
      ...s,
      obstacles: [
        {
          kind: 'rock',
          cells: [
            [head[0] + 1, head[1]],
            [head[0] + 2, head[1]],
          ],
        },
      ],
    };
    for (let k = 0; k < 60 && !s.events.some((e) => e.kind === 'crash'); k++) s = tick(s, 1 / 60);
    expect(s.events.at(-1)).toMatchObject({ kind: 'crash', who: 'party' });
  });
});

describe('Line-Off, Dec 5: the ants', () => {
  /** A board with the party's line lying right beside the ants' head, across their way. */
  function beside(tier: 1 | 3, seed: number): LineOffState {
    const s = newLineOff({ tier }, ['a'], seed);
    const ah = s.ants.cells[0]!;
    // The party's line runs up and down, one cell in front of the ants.
    const wall: Cell[] = [];
    for (let y = 2; y < LO.rows - 2; y++) wall.push([ah[0] - 2, y]);
    return {
      ...s,
      party: { ...s.party, cells: wall, dir: 'up', least: 1, pausedUntil: 99 },
      food: [[1, 1]],
      sugar: [],
    };
  }

  it('low tiers blunder into the party’s line now and then, and pay for it', () => {
    let crashes = 0;
    for (let seed = 1; seed <= 20; seed++) {
      let s = beside(1, seed);
      for (let k = 0; k < 120 && !s.events.some((e) => e.kind === 'crash'); k++)
        s = tick(s, 1 / 60);
      if (s.events.some((e) => e.kind === 'crash' && e.who === 'ants')) {
        crashes++;
        expect(s.ants.pausedUntil).toBeGreaterThan(0);
      }
    }
    expect(crashes).toBeGreaterThan(0);
    expect(crashes).toBeLessThan(20);
  });

  it('from Tier III they don’t blunder', () => {
    for (let seed = 1; seed <= 10; seed++) {
      let s = beside(3, seed);
      s = run(s, 2);
      expect(s.events.some((e) => e.kind === 'crash' && e.who === 'ants')).toBe(false);
    }
  });

  it('the low tiers never hit a wall on their own', () => {
    for (let seed = 1; seed <= 6; seed++) {
      // A party far off in a corner, never in the way.
      let s = newLineOff({ tier: 1 }, ['a'], seed);
      s = { ...s, party: { ...s.party, cells: [[0, 0]], pausedUntil: 999 } };
      s = run(s, 20);
      expect(s.events.some((e) => e.kind === 'crash' && e.who === 'ants')).toBe(false);
    }
  });

  it('from Tier III they go for the party’s head when it’s close; below, they go for food', () => {
    const near = (tier: 2 | 3, seed: number) => {
      let s = newLineOff({ tier }, ['a'], seed);
      // The party a few cells straight ahead of the ants, going down, with food far behind the ants.
      const ah = s.ants.cells[0]!;
      s = {
        ...s,
        party: {
          ...s.party,
          cells: [
            [ah[0] - 4, ah[1] - 2],
            [ah[0] - 4, ah[1] - 3],
          ],
          dir: 'down',
          pausedUntil: 999,
        },
        food: [[LO.cols - 1, 0]],
        sugar: [],
      };
      const start = s.ants.cells[0]!;
      s = run(s, 0.6);
      const end = s.ants.cells[0]!;
      const front: Cell = [ah[0] - 4, ah[1]];
      const d = (c: Cell) => Math.abs(c[0] - front[0]) + Math.abs(c[1] - front[1]);
      return d(end) < d(start);
    };
    let hunts = 0;
    let greedy = 0;
    for (let seed = 1; seed <= 6; seed++) {
      hunts += near(3, seed) ? 1 : 0;
      greedy += near(2, seed) ? 1 : 0;
    }
    expect(hunts).toBeGreaterThanOrEqual(5);
    expect(greedy).toBeLessThanOrEqual(1);
  });

  it('at Tier V they close the party in: an ant steps into the one way out; Tier IV doesn’t', () => {
    /**
     * The party's head in a cup of rocks (inside 4–6 across and down) with
     * one way out at (7, 5), and the ants' head just outside it, going up.
     */
    const cup = (tier: 4 | 5, seed: number): LineOffState => {
      const s = newLineOff({ tier }, ['a'], seed);
      const walls: Cell[] = [];
      for (let i = 3; i <= 7; i++) walls.push([i, 3], [i, 7], [3, i]);
      for (const y of [4, 6]) walls.push([7, y]);
      const ants: Cell[] = [
        [8, 5],
        [8, 6],
        [8, 7],
        [8, 8],
        [8, 9],
      ];
      return {
        ...s,
        obstacles: [{ kind: 'rock', cells: walls }],
        party: { ...s.party, cells: [[5, 5]], dir: 'up', pausedUntil: 999 },
        ants: { ...s.ants, cells: ants, dir: 'up', least: ants.length, acc: 0 },
        food: [[LO.cols - 2, 1]],
        sugar: [],
      };
    };
    const firstStep = (s0: LineOffState) => {
      let s = s0;
      const start = key(s.ants.cells[0]!);
      for (let k = 0; k < 60 && key(s.ants.cells[0]!) === start; k++) s = tick(s, 1 / 60);
      return key(s.ants.cells[0]!);
    };
    let five = 0;
    let four = 0;
    for (let seed = 1; seed <= 10; seed++) {
      if (firstStep(cup(5, seed)) === '7,5') five++;
      if (firstStep(cup(4, seed)) === '7,5') four++;
    }
    expect(five).toBeGreaterThanOrEqual(9);
    expect(four).toBeLessThanOrEqual(1);
  });

  it('the bot still beats the Tier I ants most of the time', () => {
    let won = 0;
    for (let seed = 1; seed <= 8; seed++)
      won += run(newLineOff({ tier: 1 }, ['a', 'b', 'c'], seed), 200, true, seed).won ? 1 : 0;
    expect(won).toBeGreaterThanOrEqual(6);
  });
});
