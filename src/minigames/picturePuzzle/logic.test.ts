/**
 * Picture Puzzle (docs/design/13-minigames-puzzles-2.md, section 6): shared
 * piles, top pieces only, back onto piles, finishing, Tier I locks, the
 * right-spot bonus (once per piece), 7 × 7 on Tier V, and the photos. Then the
 * jigsaw (94-practice-postcards-and-version.md, section 3.6): its shapes, the
 * turned pieces and the bots.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { playShared } from '../../test/sharedTable';
import { samples } from '../../test/slow';
import type { Tier } from '../types';
import { picturePuzzleBot, picturePuzzleDemo } from './bot';
import {
  complete,
  lands,
  move,
  newPicturePuzzle,
  nextRound,
  pairsOf,
  PICTURE_PUZZLE_RULES,
  pieceAt,
  result,
  shapeOf,
  tick,
  timeUp,
  turn,
  type PicturePuzzleState,
  type Spot,
} from './logic';

const P = BALANCE.minigames.picturePuzzle;
const HIKERS = ['finn', 'mom', 'ellie', 'wyatt'];
const cell = (picture: number, c: number): Spot => ({ kind: 'cell', picture, cell: c });
const pile = (k: number): Spot => ({ kind: 'pile', pile: k });

/** Puts every piece of the round in its own spot, taking from the piles' tops. */
function solveAll(s0: PicturePuzzleState): PicturePuzzleState {
  let s = s0;
  for (let guard = 0; guard < 500 && s.phase === 'play'; guard++) {
    const k = s.piles.findIndex((p) => p.length > 0);
    if (k < 0) break;
    const id = s.piles[k]!.at(-1)!;
    const piece = s.pieces[id]!;
    while (s.turned[id]) s = turn(s, id);
    s = move(s, pile(k), cell(piece.picture, piece.cell));
  }
  return s;
}

describe('setting up', () => {
  it('pairs hikers in line order (3 hikers: 1 and 2, then 3)', () => {
    expect(pairsOf(HIKERS)).toEqual([
      ['finn', 'mom'],
      ['ellie', 'wyatt'],
    ]);
    expect(pairsOf(HIKERS.slice(0, 3))).toEqual([['finn', 'mom'], ['ellie']]);
  });

  it('two pictures share the piles; every piece is in a pile; pictures never repeat', () => {
    const s = newPicturePuzzle({ tier: 2 }, HIKERS, 1);
    expect(s.piles).toHaveLength(P.tiers[2].piles);
    const all = s.piles.flat().sort((a, b) => a - b);
    expect(all).toEqual(s.pieces.map((_, i) => i));
    expect(s.piles.some((p) => p.some((id) => s.pieces[id]!.picture === 0))).toBe(true);
    expect(s.piles.some((p) => p.some((id) => s.pieces[id]!.picture === 1))).toBe(true);
    const mixed = s.piles.some((p) => new Set(p.map((id) => s.pieces[id]!.picture)).size === 2);
    expect(mixed).toBe(true);
    expect(new Set(Object.values(s.pictureOf)).size).toBe(4);
    expect(s.timeSec).toBe(P.tiers[2].secPerPiece * 32);
  });

  it('the grid and seconds-per-piece settings', () => {
    const s = newPicturePuzzle({ tier: 1, grid: 5, secPerPiece: 2 }, ['finn'], 1);
    expect(s.grid).toBe(5);
    expect(s.pieces).toHaveLength(25);
    expect(s.timeSec).toBe(50);
    expect(newPicturePuzzle({ tier: 3 }, ['finn'], 1).grid).toBe(5);
  });

  it('6 × 6 on Tier IV and 7 × 7 on Tier V (or by the Grid setting): 49 pieces, 4 piles', () => {
    const s = newPicturePuzzle({ tier: 5 }, ['finn'], 1);
    expect(s.grid).toBe(7);
    expect(s.pieces).toHaveLength(49);
    expect(s.piles).toHaveLength(4);
    expect(s.timeSec).toBe(P.tiers[5].secPerPiece * 49);
    expect(newPicturePuzzle({ tier: 4 }, ['finn'], 1).grid).toBe(6);
    expect(newPicturePuzzle({ tier: 1, grid: 7 }, ['finn'], 1).grid).toBe(7);
    expect(solveAll(s).results.finn).toBe('passed');
  });

  it('the photos: never repeated, and the Picture setting picks the first hiker’s', () => {
    for (let seed = 1; seed <= 5; seed++) {
      const s = newPicturePuzzle({ tier: 1, picture: 'rocky-butte' }, HIKERS, seed);
      expect(s.pictureOf.finn).toBe('rocky-butte');
      expect(new Set(Object.values(s.pictureOf)).size).toBe(4);
      expect(Object.values(s.pictureOf).every((n) => P.pictures.includes(n))).toBe(true);
    }
  });
});

describe('the clock and the right-spot bonus', () => {
  it('the first time a piece lands in its own spot, the clock gains the tier’s bonus; never again for that piece', () => {
    const s0 = newPicturePuzzle({ tier: 2 }, ['finn'], 3);
    const id = s0.piles[0]!.at(-1)!;
    const own = s0.pieces[id]!.cell;
    const placed = move(s0, pile(0), cell(0, own));
    expect(placed.timeLeft).toBe(s0.timeLeft + P.tiers[2].rightSpotSec);
    expect(placed.bonusNote).toMatchObject({ sec: P.tiers[2].rightSpotSec, picture: 0, cell: own });
    // Out and back in: nothing more.
    const out = move(placed, cell(0, own), pile(1));
    const back = move(out, pile(1), cell(0, own));
    expect(back.timeLeft).toBe(placed.timeLeft);
    // A wrong spot adds nothing.
    const id2 = back.piles[0]!.at(-1)!;
    const wrong = (back.pieces[id2]!.cell + 1) % 16;
    if (back.grids[0]![wrong] === null) {
      expect(move(back, pile(0), cell(0, wrong)).timeLeft).toBe(back.timeLeft);
    }
  });

  it('the Right-spot bonus setting, and 0 adds nothing', () => {
    const s0 = newPicturePuzzle({ tier: 1, rightSpotSec: 0 }, ['finn'], 4);
    const id = s0.piles[0]!.at(-1)!;
    const placed = move(s0, pile(0), cell(0, s0.pieces[id]!.cell));
    expect(placed.timeLeft).toBe(s0.timeLeft);
    expect(placed.bonusNote).toBeUndefined();
    expect(newPicturePuzzle({ tier: 1, rightSpotSec: 4 }, ['finn'], 4).rightSpotSec).toBe(4);
  });

  it('the clock runs down, and running out fails the unfinished pictures', () => {
    let s = newPicturePuzzle({ tier: 1 }, ['finn', 'mom'], 5);
    s = tick(s, 10);
    expect(s.timeLeft).toBeCloseTo(s.timeSec - 10);
    s = tick(s, s.timeLeft);
    expect(s.phase).toBe('between');
    expect(s.results).toEqual({ finn: 'failed', mom: 'failed' });
  });
});

describe('moving pieces', () => {
  it('only a pile’s top piece can be taken, and taking it shows the next one', () => {
    const s = newPicturePuzzle({ tier: 2 }, ['finn'], 2);
    const top = s.piles[0]!.at(-1)!;
    const under = s.piles[0]!.at(-2)!;
    expect(pieceAt(s, pile(0))).toBe(top);
    const t = move(s, pile(0), cell(0, 0));
    expect(t.grids[0]![0]).toBe(top);
    expect(pieceAt(t, pile(0))).toBe(under);
  });

  it('pieces move between cells (swapping) and go back onto any pile', () => {
    let s = newPicturePuzzle({ tier: 2 }, ['finn'], 3);
    const a = s.piles[0]!.at(-1)!;
    s = move(s, pile(0), cell(0, 5));
    const b = s.piles[1]!.at(-1)!;
    s = move(s, pile(1), cell(0, 6));
    s = move(s, cell(0, 5), cell(0, 6));
    expect(s.grids[0]![5]).toBe(b);
    expect(s.grids[0]![6]).toBe(a);
    const height = s.piles[2]!.length;
    s = move(s, cell(0, 6), pile(2));
    expect(s.grids[0]![6]).toBeNull();
    expect(s.piles[2]).toHaveLength(height + 1);
    expect(pieceAt(s, pile(2))).toBe(a);
  });

  it('a pile piece dropped on a filled cell swaps, and the cell’s piece goes on that pile', () => {
    let s = newPicturePuzzle({ tier: 2 }, ['finn'], 4);
    const a = s.piles[0]!.at(-1)!;
    s = move(s, pile(0), cell(0, 3));
    const b = s.piles[1]!.at(-1)!;
    s = move(s, pile(1), cell(0, 3));
    expect(s.grids[0]![3]).toBe(b);
    expect(pieceAt(s, pile(1))).toBe(a);
  });
});

describe('finishing', () => {
  it('a picture passes only when every piece is in its own spot', () => {
    let s = newPicturePuzzle({ tier: 2 }, ['finn', 'mom'], 5);
    s = solveAll(s);
    expect(s.done).toEqual([true, true]);
    expect(s.phase).toBe('between');
    s = nextRound(s);
    expect(s.phase).toBe('over');
    expect(result(s).safe).toEqual(['finn', 'mom']);
  });

  it('a full grid with two pieces swapped isn’t done', () => {
    let s = solveAll(newPicturePuzzle({ tier: 2 }, ['finn'], 6));
    expect(complete(s, 0)).toBe(true);
    // Build one with a swap: start fresh, place all but swap the first two.
    s = newPicturePuzzle({ tier: 2 }, ['finn'], 6);
    for (let guard = 0; guard < 100; guard++) {
      const k = s.piles.findIndex((p) => p.length > 0);
      if (k < 0) break;
      const id = s.piles[k]!.at(-1)!;
      const own = s.pieces[id]!.cell;
      const target = own === 0 ? 1 : own === 1 ? 0 : own;
      s = move(s, pile(k), cell(0, target));
    }
    expect(s.grids[0]!.every((x) => x !== null)).toBe(true);
    expect(complete(s, 0)).toBe(false);
    expect(s.phase).toBe('play');
    s = move(s, cell(0, 0), cell(0, 1));
    expect(complete(s, 0)).toBe(true);
    expect(s.results.finn).toBe('passed');
  });

  it('Tier I locks a piece dropped in its own spot; Tiers II and III don’t', () => {
    for (const tier of [1, 2, 3] as const) {
      let s = newPicturePuzzle({ tier }, ['finn'], 7);
      const id = s.piles[0]!.at(-1)!;
      const own = s.pieces[id]!.cell;
      s = move(s, pile(0), cell(0, own));
      expect(s.locked[id]).toBe(tier === 1);
      // A locked piece won't move.
      const moved = move(s, cell(0, own), pile(1));
      expect(moved.grids[0]![own] === id).toBe(tier === 1);
    }
  });

  it('when time runs out, unfinished pictures fail, then the next pair plays', () => {
    let s = newPicturePuzzle({ tier: 1 }, HIKERS.slice(0, 3), 8);
    s = timeUp(s);
    expect(s.results).toEqual({ finn: 'failed', mom: 'failed' });
    s = nextRound(s);
    expect(s.phase).toBe('play');
    expect(s.grids).toHaveLength(1);
    s = solveAll(s);
    s = nextRound(s);
    expect(s.phase).toBe('over');
    expect(result(s).safe).toEqual(['ellie']);
    // Over, it still shows the last pair (the screen draws it until the results).
    expect(s.rounds[s.round]).toEqual(['ellie']);
  });
});

const TIERS = [1, 2, 3, 4, 5] as const;

describe('the jigsaw’s shapes (94, section 3.1)', () => {
  /** Every piece's sides, by picture and cell. */
  const shapes = (s: PicturePuzzleState) => {
    const n = s.grid * s.grid;
    return s.grids.map((_, picture) =>
      Array.from({ length: n }, (_, c) =>
        shapeOf(
          s,
          s.pieces.findIndex((p) => p.picture === picture && p.cell === c),
        ),
      ),
    );
  };

  it('the outside is flat, and inside every tab meets a hole', () => {
    for (const tier of TIERS) {
      const s = newPicturePuzzle({ tier }, ['finn', 'mom'], tier);
      const g = s.grid;
      for (const cut of shapes(s)) {
        cut.forEach(([top, right, bottom, left], c) => {
          const [col, row] = [c % g, Math.floor(c / g)];
          expect(top === 'flat').toBe(row === 0);
          expect(right === 'flat').toBe(col === g - 1);
          expect(bottom === 'flat').toBe(row === g - 1);
          expect(left === 'flat').toBe(col === 0);
          if (col < g - 1) expect([right, cut[c + 1]![3]].sort()).toEqual(['hole', 'tab']);
          if (row < g - 1) expect([bottom, cut[c + g]![0]].sort()).toEqual(['hole', 'tab']);
        });
        // Both ways round, not all one.
        const inside = cut.flatMap(([, right, bottom]) => [right, bottom]);
        expect(new Set(inside)).toEqual(new Set(['flat', 'tab', 'hole']));
      }
    }
  });

  it('they come from the seed: the same again, others with another, and each picture its own', () => {
    const at = (seed: number) => shapes(newPicturePuzzle({ tier: 3 }, HIKERS, seed));
    expect(at(4)).toEqual(at(4));
    expect(at(4)).not.toEqual(at(5));
    expect(at(4)[0]).not.toEqual(at(4)[1]);
    // The next pair's too.
    const s = newPicturePuzzle({ tier: 3 }, HIKERS, 4);
    expect(shapes(nextRound(timeUp(s)))).not.toEqual(shapes(s));
  });

  it('a turned piece keeps its cut (its picture turns, not its shape)', () => {
    const s = newPicturePuzzle({ tier: 5 }, ['finn'], 2);
    const id = s.piles[0]!.at(-1)!;
    expect(shapeOf(turn(s, id), id)).toEqual(shapeOf(s, id));
  });
});

describe('turned pieces (94, section 3.3)', () => {
  const top = (s: PicturePuzzleState, k = 0) => s.piles[k]!.at(-1)!;
  /** A game whose first pile's top piece lies this many quarters from upright. */
  const askew = (quarters: number, tier: Tier = 5) => {
    const s = newPicturePuzzle({ tier }, ['finn'], 9);
    const id = top(s);
    return {
      s: { ...s, turned: s.turned.map((t, k) => (k === id ? quarters : t)) },
      id,
      own: cell(0, s.pieces[id]!.cell),
    };
  };

  it('Tiers IV and V start turned, every way; I to III upright; the setting says otherwise', () => {
    for (let seed = 1; seed <= 6; seed++) {
      for (const tier of TIERS) {
        const { turned, pieces } = newPicturePuzzle({ tier }, ['finn'], seed);
        expect(turned).toHaveLength(pieces.length);
        expect(new Set(turned)).toEqual(new Set(tier >= 4 ? [0, 1, 2, 3] : [0]));
      }
    }
    const all = (options: object) => newPicturePuzzle({ tier: 2, ...options }, ['finn'], 3).turned;
    expect(all({ turns: true }).some((t) => t !== 0)).toBe(true);
    expect(newPicturePuzzle({ tier: 5, turns: false }, ['finn'], 3).turned.every((t) => !t)).toBe(
      true,
    );
  });

  it('CORNERS start in place and upright', () => {
    for (const tier of [4, 5] as const) {
      const s = newPicturePuzzle({ tier, corners: true }, ['finn', 'mom'], 5);
      const g = s.grid;
      for (const grid of s.grids) {
        for (const c of [0, g - 1, g * (g - 1), g * g - 1]) {
          expect(s.pieces[grid[c]!]!.cell).toBe(c);
          expect(s.turned[grid[c]!]).toBe(0);
        }
      }
      expect(s.turned.some((t) => t !== 0)).toBe(true);
    }
  });

  it('a piece in its cell but turned isn’t right: the bonus comes once it’s upright, and only once', () => {
    const { s, id, own } = askew(3);
    let t = move(s, pile(0), own);
    expect(pieceAt(t, own)).toBe(id);
    expect(t.timeLeft).toBe(s.timeLeft);
    t = turn(t, id);
    expect(t.turned[id]).toBe(0);
    expect(t.timeLeft).toBe(s.timeLeft + P.tiers[5].rightSpotSec);
    for (let k = 0; k < 4; k++) t = turn(t, id);
    expect(t.turned[id]).toBe(0);
    expect(t.timeLeft).toBe(s.timeLeft + P.tiers[5].rightSpotSec);
  });

  it('a full picture with one piece turned isn’t finished until it’s upright', () => {
    let s = solveAll(newPicturePuzzle({ tier: 4 }, ['finn', 'mom'], 6));
    expect(s.done).toEqual([true, true]);
    s = newPicturePuzzle({ tier: 4 }, ['finn'], 6);
    const last = s.piles.find((p) => p.length)!.at(-1)!;
    for (let guard = 0; guard < 100; guard++) {
      const k = s.piles.findIndex((p) => p.length > 0);
      if (k < 0) break;
      const id = top(s, k);
      const want = id === last ? 2 : 0;
      while (s.turned[id] !== want) s = turn(s, id);
      s = move(s, pile(k), cell(0, s.pieces[id]!.cell));
    }
    expect([complete(s, 0), s.phase]).toEqual([false, 'play']);
    s = turn(turn(s, last), last);
    expect([complete(s, 0), s.phase]).toEqual([true, 'between']);
    expect(s.results.finn).toBe('passed');
    // A finished picture's pieces stay as they are.
    expect(turn(s, last)).toBe(s);
  });

  it('one in hand counts only once it’s put down', () => {
    const { s, id, own } = askew(3);
    const there = move(s, pile(0), own);
    const up = turn(there, id, true);
    expect(up.turned[id]).toBe(0);
    expect(up.timeLeft).toBe(there.timeLeft);
    expect(lands(up, id).timeLeft).toBe(there.timeLeft + P.tiers[5].rightSpotSec);
    // Put back on the same cell, the same.
    expect(move(up, own, own).timeLeft).toBe(there.timeLeft + P.tiers[5].rightSpotSec);
  });

  it('a locked piece, one under others, and any piece at Tiers I to III don’t turn', () => {
    const s = newPicturePuzzle({ tier: 5 }, ['finn'], 9);
    expect(turn(s, s.piles[0]![0]!)).toBe(s);
    const plain = newPicturePuzzle({ tier: 3 }, ['finn'], 9);
    expect(turn(plain, top(plain))).toBe(plain);
    // Tier I locks: with turned pieces by the setting, only an upright one does.
    let one = newPicturePuzzle({ tier: 1, turns: true }, ['finn'], 9);
    const id = top(one);
    one = { ...one, turned: one.turned.map((t, k) => (k === id ? 3 : t)) };
    one = move(one, pile(0), cell(0, one.pieces[id]!.cell));
    expect(one.locked[id]).toBeFalsy();
    one = turn(one, id);
    expect(one.locked[id]).toBe(true);
    expect(turn(one, id)).toBe(one);
  });
});

describe('the bots', () => {
  const SEEDS = samples([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 3);

  it('the pop-up’s demo finishes a 7 × 7 with turned pieces in its time', () => {
    for (const seed of SEEDS) {
      let s = newPicturePuzzle({ tier: 5 }, ['finn'], seed);
      const mem = {};
      const rng = seedRng(seed);
      for (let k = 0; k < 60 * 400 && s.phase === 'play'; k++) {
        s = tick(s, 1 / 60);
        const a = picturePuzzleDemo(s, mem, rng, k / 60);
        if (a?.k === 'turn') s = turn(s, a.id);
        if (a?.k === 'put') s = move(s, a.from, a.to);
      }
      expect([seed, s.results.finn]).toEqual([seed, 'passed']);
    }
  });

  it('two bots finish both 7 × 7s in their time, and every device agrees', () => {
    for (const seed of SEEDS) {
      const start = newPicturePuzzle(
        { tier: 5, seats: { finn: 0, mom: 1 } },
        ['finn', 'mom'],
        seed,
      );
      const ends = playShared(start, PICTURE_PUZZLE_RULES, picturePuzzleBot, {
        trips: [0, 6],
        sec: 500,
        seed,
      });
      expect([seed, result(ends[0]!).safe]).toEqual([seed, ['finn', 'mom']]);
      expect(ends[1]).toEqual(ends[0]);
    }
  });
});
