/**
 * Snagged Pack (docs/design/30-quick-minigames.md, sections 4 and 6): every
 * board (over many seeds, every tier) has an answer; ropes never share a
 * cell; joining every pair passes; Prepare; and the demo bot. The harder
 * rules (Dec 8, 57-minigame-changes.md, sections 9 and 14): rings,
 * diamonds, MAX and MIN tags, and filling every cell (from Tier III since
 * Dec 9, 58-hikers-unlocks-and-crafters.md, section 21, with rings only at
 * I and II); and the answer shown after a fail (58, section 21).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { seedRng } from '../../engine/rng';
import { TIERS, type Tier } from '../types';
import { makeBoard, nextTo, xy, type Board, type Pair } from './boards';
import { snaggedPackBot, type SnaggedMove } from './bot';
import {
  allJoined,
  answerDrawn,
  answerSec,
  atMax,
  clearRope,
  counts,
  covered,
  dragTo,
  emptyCells,
  grab,
  joined,
  joinedCount,
  newSnaggedPack,
  packDone,
  problem,
  pulsing,
  release,
  result,
  ropeAt,
  showHint,
  tagWrong,
  tick,
  type SnaggedState,
} from './logic';

const SP = BALANCE.minigames.snaggedPack;
const DT = 1 / 60;

/** Draws a pair's answer, cell by cell. */
function solve(s0: SnaggedState, color: number): SnaggedState {
  const p = s0.board.pairs.find((x) => x.color === color)!;
  let s = grab(s0, p.a);
  for (const c of p.path.slice(1)) s = dragTo(s, c);
  return release(s);
}

describe('the boards', () => {
  it.each(TIERS)(
    'Tier %i: every board has an answer that uses each cell once; no pair side by side; no rope under [3]',
    (tier) => {
      const { size, pairs } = SP.tiers[tier];
      for (let seed = 1; seed <= 40; seed++) {
        const board = makeBoard(size, pairs, seedRng(seed * 31 + tier));
        expect(board.pairs).toHaveLength(pairs);
        const cells = board.pairs.flatMap((p) => p.path);
        expect(new Set(cells).size).toBe(size * size);
        expect(cells).toHaveLength(size * size);
        for (const p of board.pairs) {
          expect(p.path[0]).toBe(p.a);
          expect(p.path.at(-1)).toBe(p.b);
          expect(p.path.length).toBeGreaterThanOrEqual(SP.shortest);
          expect(nextTo(size, p.a, p.b)).toBe(false);
          // The answer steps cell to cell.
          for (let k = 1; k < p.path.length; k++)
            expect(nextTo(size, p.path[k - 1]!, p.path[k]!)).toBe(true);
        }
        expect(board.pairs.map((p) => p.color).sort((a, b) => a - b)).toEqual([
          ...Array(pairs).keys(),
        ]);
      }
    },
  );

  it('the same seed makes the same board; each hiker gets a new one', () => {
    expect(makeBoard(6, 5, seedRng(9))).toEqual(makeBoard(6, 5, seedRng(9)));
    let s = newSnaggedPack({ tier: 1 }, ['finn', 'mom'], 3);
    const first = s.board;
    for (const p of first.pairs) s = solve(s, p.color);
    expect(s.turns.done).toEqual({ finn: true });
    expect(s.board).not.toEqual(first);
  });
});

describe('the ropes', () => {
  it('drawing each answer joins every pair, and the hiker passes', () => {
    let s = newSnaggedPack({ tier: 2 }, ['finn'], 1);
    for (const p of s.board.pairs) {
      s = solve(s, p.color);
      if (!s.over) expect(joined(s, p.color)).toBe(true);
    }
    expect(s.over).toBe(true);
    expect(s.turns.done).toEqual({ finn: true });
    expect(result(s).safe).toEqual(['finn']);
  });

  it('a rope stops at another rope or another color’s socket: ropes never share a cell', () => {
    const s0 = newSnaggedPack({ tier: 3 }, ['finn'], 2);
    const [p, q] = s0.board.pairs;
    let s = solve(s0, p!.color);
    // Drag q's rope at every cell of the board; it never enters p's cells.
    s = grab(s, q!.a);
    for (let c = 0; c < s.size * s.size; c++) {
      s = dragTo(s, c);
      const mine = s.ropes[q!.color] ?? [];
      for (const cell of mine) {
        expect(ropeAt({ ...s, ropes: { [p!.color]: s.ropes[p!.color]! } }, cell)).toBeNull();
      }
      if (s.drag === null) break;
    }
    const all = Object.values(s.ropes).flat();
    expect(new Set(all).size).toBe(all.length);
  });

  it('dragging back shortens a rope; grabbing its socket starts it again; a tap clears it', () => {
    const s0 = newSnaggedPack({ tier: 1 }, ['finn'], 4);
    const p = s0.board.pairs[0]!;
    let s = grab(s0, p.a);
    s = dragTo(s, p.path[1]!);
    s = dragTo(s, p.path[2]!);
    expect(s.ropes[p.color]).toEqual(p.path.slice(0, 3));
    s = dragTo(s, p.path[1]!);
    expect(s.ropes[p.color]).toEqual(p.path.slice(0, 2));
    s = release(s);
    s = solve(s, p.color);
    expect(joined(s, p.color)).toBe(true);
    // Grabbing a joined rope's socket clears it and starts again.
    s = grab(s, p.b);
    expect(s.ropes[p.color]).toEqual([p.b]);
    s = release(s);
    expect(s.ropes[p.color]).toBeUndefined();
    s = clearRope(solve(s, p.color), p.color);
    expect(s.ropes[p.color]).toBeUndefined();
  });

  it('the clock running out fails the hiker; after the answer shows, the next one starts', () => {
    let s = newSnaggedPack({ tier: 1 }, ['finn', 'mom'], 5);
    for (let k = 0; k < (SP.tiers[1].clockSec + 0.5) / DT; k++) s = tick(s, DT);
    expect(s.answer).not.toBeNull();
    for (let k = 0; k < answerSec(s) / DT; k++) s = tick(s, DT);
    expect(s.turns.done).toEqual({ finn: false });
    expect(result({ ...s, over: true }).pays?.finn).toEqual({ energy: 1 });
  });
});

describe('Prepare', () => {
  it('FOOD adds seconds; SORTED starts a pair joined; a SACK takes one away', () => {
    const s = newSnaggedPack({ tier: 2, extraSec: 8, sorted: 1, fewer: 1 }, ['finn'], 1);
    expect(s.clockSec).toBe(SP.tiers[2].clockSec + 8);
    expect(s.board.pairs).toHaveLength(SP.tiers[2].pairs - 1);
    expect(joinedCount(s)).toBe(1);
  });

  it('a LUCKY CHARM shows a rope’s path for a moment, once each', () => {
    let s = newSnaggedPack({ tier: 1, hints: 1 }, ['finn'], 1);
    const color = s.board.pairs[0]!.color;
    s = showHint(s, color);
    expect(s.hint?.color).toBe(color);
    expect(showHint(s, color)).toBe(s);
    for (let k = 0; k < (SP.hintSec + 0.1) / DT; k++) s = tick(s, DT);
    expect(s.hint).toBeNull();
  });
});

describe('the demo bot', () => {
  const act = (s: SnaggedState, m: SnaggedMove): SnaggedState =>
    m.kind === 'grab'
      ? grab(s, m.cell)
      : m.kind === 'drag'
        ? dragTo(s, m.cell)
        : m.kind === 'release'
          ? release(s)
          : clearRope(s, m.color);

  function passRate(tier: Tier, runs = 20): number {
    let passed = 0;
    for (let seed = 1; seed <= runs; seed++) {
      let s = newSnaggedPack({ tier }, ['finn'], seed);
      const mem: Record<string, unknown> = {};
      const rng = seedRng(seed * 17 + 2);
      while (!s.over) {
        const m = snaggedPackBot(s, mem, rng, s.time);
        if (m) s = act(s, m);
        s = tick(s, DT);
      }
      if (s.turns.done.finn) passed++;
    }
    return passed / runs;
  }

  // 30 aims for [70–85%] at Tier I; the bot does better (the PR has the numbers).
  it('passes Tier I most of the time, and no more often at Tier V', () => {
    const one = passRate(1);
    expect(one).toBeGreaterThanOrEqual(0.7);
    expect(passRate(5)).toBeLessThanOrEqual(one);
  });

  // 57 §9.4: it follows the answers, so it meets the rings, diamonds, tags and Tier V's full board.
  it('follows the answer paths: it passes Tiers IV and V too', () => {
    expect(passRate(4, 10)).toBeGreaterThanOrEqual(0.8);
    expect(passRate(5, 10)).toBeGreaterThanOrEqual(0.8);
  });
});

// ── 57 §9: the harder rules ─────────────────────────────────────────────────

/** Every pair on its answer. */
const allAnswers = (s: SnaggedState): SnaggedState => ({
  ...s,
  ropes: Object.fromEntries(s.board.pairs.map((p) => [p.color, p.path])),
});

/** How many cells longer than the shortest way between its sockets a pair's answer is. */
const slackOf = (size: number, p: Pair) => {
  const a = xy(size, p.a);
  const b = xy(size, p.b);
  return p.path.length - (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + 1);
};

/** A game with this board and nothing drawn (one hiker). */
const withBoard = (tier: Tier, board: Board, fill = false): SnaggedState => ({
  ...newSnaggedPack({ tier }, ['finn'], 1),
  size: board.size,
  board,
  ropes: {},
  fill,
});

describe('57 §9: the rules by tier', () => {
  it('the clocks, and what each tier has', () => {
    expect(TIERS.map((t) => SP.tiers[t].clockSec)).toEqual([40, 50, 60, 70, 80]);
    expect(TIERS.map((t) => [SP.tiers[t].size, SP.tiers[t].pairs])).toEqual([
      [5, 4],
      [6, 5],
      [7, 6],
      [7, 7],
      [8, 8],
    ]);
    // 58 §21: rings only at I and II; every cell from Tier III.
    expect(TIERS.map((t) => SP.tiers[t].rings)).toEqual([2, 2, 0, 0, 0]);
    expect(TIERS.map((t) => SP.tiers[t].diamonds)).toEqual([0, 2, 2, 2, 2]);
    expect(TIERS.map((t) => SP.tiers[t].max)).toEqual([0, 0, 1, 1, 1]);
    expect(TIERS.map((t) => SP.tiers[t].min)).toEqual([0, 0, 0, 1, 1]);
    expect(TIERS.map((t) => SP.tiers[t].fill)).toEqual([false, false, true, true, true]);
  });

  it.each(TIERS)('Tier %i: every board’s answer meets all its rules (1000 seeds)', (tier) => {
    const t = SP.tiers[tier];
    for (let seed = 1; seed <= 1000; seed++) {
      const s = newSnaggedPack({ tier }, ['finn'], seed);
      const { pairs, spots } = s.board;
      const sockets = new Set(pairs.flatMap((p) => [p.a, p.b]));
      // The answer fills every cell.
      expect(new Set(pairs.flatMap((p) => p.path)).size).toBe(t.size * t.size);
      // The tier's spots, on answer cells, never on a socket or each other.
      const rings = spots.filter((sp) => sp.color === null);
      const diamonds = spots.filter((sp) => sp.color !== null);
      expect(rings).toHaveLength(t.rings);
      expect(diamonds).toHaveLength(t.diamonds);
      expect(new Set(spots.map((sp) => sp.cell)).size).toBe(spots.length);
      for (const sp of spots) expect(sockets.has(sp.cell)).toBe(false);
      // A diamond on its own color's answer, each on a different pair.
      for (const d of diamonds)
        expect(pairs.find((p) => p.color === d.color)!.path).toContain(d.cell);
      expect(new Set(diamonds.map((d) => d.color)).size).toBe(diamonds.length);
      // MAX on the straightest answer, MIN on the most winding; each the answer's length.
      const maxed = pairs.filter((p) => p.max !== undefined);
      const mined = pairs.filter((p) => p.min !== undefined);
      expect(maxed).toHaveLength(t.max);
      expect(mined).toHaveLength(t.min);
      const slacks = pairs.map((p) => slackOf(t.size, p));
      for (const p of maxed) {
        expect(p.max).toBe(p.path.length);
        expect(slackOf(t.size, p)).toBe(Math.min(...slacks));
      }
      for (const p of mined) {
        expect(p.min).toBe(p.path.length);
        expect(p.max).toBeUndefined();
        expect(slackOf(t.size, p)).toBe(
          Math.max(...pairs.filter((q) => q.max === undefined).map((q) => slackOf(t.size, q))),
        );
      }
      // So the answer is done: every pair counts, every spot covered, no cell empty.
      const solved = allAnswers(s);
      expect(packDone(solved), `tier ${tier} seed ${seed}`).toBe(true);
      expect(joinedCount(solved)).toBe(pairs.length);
      expect(emptyCells(solved)).toBe(0);
    }
  });

  it('drawing the answers rope by rope passes the hiker, at every tier', () => {
    for (const tier of TIERS) {
      let s = newSnaggedPack({ tier }, ['finn'], 7);
      for (const p of s.board.pairs) s = solve(s, p.color);
      expect(s.turns.done, `tier ${tier}`).toEqual({ finn: true });
    }
  });
});

describe('57 §9: MAX, MIN, spots and filling every cell', () => {
  // A 7 × 7 board with one pair along the top row: (0, 0) to (3, 0).
  const straight = (tag: { max?: number; min?: number }, spots: Board['spots'] = []): Board => ({
    size: 7,
    pairs: [{ color: 0, a: 0, b: 3, path: [0, 1, 2, 3], ...tag }],
    spots,
  });
  const drag = (s0: SnaggedState, cells: number[]) => {
    let s = grab(s0, cells[0]!);
    for (const c of cells.slice(1)) s = dragTo(s, c);
    return s;
  };

  it('a MAX rope stops growing at its number', () => {
    const s0 = withBoard(3, straight({ max: 4 }));
    // Down the left side: it stops at 4 cells.
    let s = drag(s0, [0, 7, 14, 21, 28, 35]);
    expect(s.ropes[0]).toEqual([0, 7, 14, 21]);
    expect(atMax(s, 0)).toBe(true);
    // Back along it still works, and the straight way joins at 4.
    s = dragTo(s, 7);
    expect(s.ropes[0]).toEqual([0, 7]);
    expect(atMax(s, 0)).toBe(false);
    s = release(drag(s, [0, 1, 2, 3]));
    expect(joined(s, 0)).toBe(true);
    expect(counts(s, 0)).toBe(true);
    expect(s.turns.done).toEqual({ finn: true });
  });

  it('a joined MIN rope that’s too short doesn’t count; its tag turns red; the long way does', () => {
    const s0 = withBoard(4, straight({ min: 6 }));
    let s = release(drag(s0, [0, 1, 2, 3]));
    expect(joined(s, 0)).toBe(true);
    expect(tagWrong(s, 0)).toBe(true);
    expect(counts(s, 0)).toBe(false);
    expect(joinedCount(s)).toBe(0);
    expect(s.turns.done).toEqual({});
    expect(problem(s)).toEqual({ kind: 'short', color: 0 });
    // Round by the row below: 6 cells.
    s = release(drag(s, [0, 7, 8, 9, 10, 3]));
    expect(tagWrong(s, 0)).toBe(false);
    expect(s.turns.done).toEqual({ finn: true });
  });

  it('a ring needs some rope through it; a diamond its own color’s rope; they pulse when missed', () => {
    // Two pairs: blue (0) along the top row, yellow (1) along the third.
    const board: Board = {
      size: 7,
      pairs: [
        { color: 0, a: 0, b: 3, path: [0, 1, 2, 3] },
        { color: 1, a: 14, b: 17, path: [14, 15, 16, 17] },
      ],
      spots: [
        { cell: 15, color: 1 },
        { cell: 8, color: null },
      ],
    };
    const s0 = withBoard(2, board);
    // Both joined straight: the ring at (1, 1) has no rope.
    let s = release(drag(release(drag(s0, [0, 1, 2, 3])), [14, 15, 16, 17]));
    expect(allJoined(s)).toBe(true);
    expect(covered(s, board.spots[0]!)).toBe(true);
    expect(pulsing(s, board.spots[1]!)).toBe(true);
    expect(problem(s)).toEqual({ kind: 'ring' });
    expect(s.turns.done).toEqual({});
    // Yellow up through the ring instead: now it misses its own diamond.
    s = release(drag(s, [14, 7, 8, 9, 10, 17]));
    expect(covered(s, board.spots[1]!)).toBe(true);
    expect(pulsing(s, board.spots[0]!)).toBe(true);
    expect(problem(s)).toEqual({ kind: 'diamond', color: 1 });
    // Yellow straight again, and blue round through the ring: done.
    s = release(drag(s, [14, 15, 16, 17]));
    s = release(drag(s, [0, 7, 8, 9, 10, 3]));
    expect(s.turns.done).toEqual({ finn: true });
  });

  it('a diamond on another color’s rope doesn’t count', () => {
    const board: Board = {
      size: 7,
      pairs: [
        { color: 0, a: 0, b: 3, path: [0, 1, 2, 3] },
        { color: 1, a: 14, b: 17, path: [14, 15, 16, 17] },
      ],
      spots: [{ cell: 1, color: 1 }],
    };
    const s = release(drag(withBoard(2, board), [0, 1, 2, 3]));
    expect(covered(s, board.spots[0]!)).toBe(false);
    expect(pulsing(s, board.spots[0]!)).toBe(false);
  });

  it('a full-board tier isn’t done with an empty cell', () => {
    // A 3 × 3 board: one pair, (0, 0) to (2, 0), whose answer winds through every cell.
    const board: Board = {
      size: 3,
      pairs: [{ color: 0, a: 0, b: 2, path: [0, 3, 6, 7, 8, 5, 4, 1, 2] }],
      spots: [],
    };
    const s0 = withBoard(5, board, true);
    expect(emptyCells(s0)).toBe(7);
    let s = release(drag(s0, [0, 1, 2]));
    expect(joined(s, 0)).toBe(true);
    expect(emptyCells(s)).toBe(6);
    expect(problem(s)).toEqual({ kind: 'empty', cells: 6 });
    expect(packDone(s)).toBe(false);
    expect(s.turns.done).toEqual({});
    s = release(drag(s, board.pairs[0]!.path as number[]));
    expect(s.turns.done).toEqual({ finn: true });
    // Without the rule (Tiers I and II) the short way is fine.
    const easy = release(drag(withBoard(2, board), [0, 1, 2]));
    expect(easy.turns.done).toEqual({ finn: true });
  });

  it('the problems come in order: a ring, a diamond, a short rope, empty cells', () => {
    const board: Board = {
      size: 3,
      pairs: [{ color: 0, a: 0, b: 2, path: [0, 3, 6, 7, 8, 5, 4, 1, 2], min: 9 }],
      spots: [
        { cell: 4, color: null },
        { cell: 7, color: 0 },
      ],
    };
    const s = release(drag(withBoard(5, board, true), [0, 1, 2]));
    expect(problem(s)).toEqual({ kind: 'ring' });
    expect(problem({ ...s, board: { ...board, spots: board.spots.slice(1) } })).toEqual({
      kind: 'diamond',
      color: 0,
    });
    expect(problem({ ...s, board: { ...board, spots: [] } })).toEqual({ kind: 'short', color: 0 });
    const noTag = { ...board, spots: [], pairs: [{ ...board.pairs[0]!, min: undefined }] };
    expect(problem({ ...s, board: noTag })).toEqual({ kind: 'empty', cells: 6 });
    // Nothing while a pair isn't joined.
    expect(problem(withBoard(5, board, true))).toBeNull();
  });
});

describe('57 §9.4: Prepare with the rules', () => {
  it('SORTED’s pair meets its rules', () => {
    let tagged = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const s = newSnaggedPack({ tier: 4, sorted: 2 }, ['finn'], seed);
      const sorted = s.board.pairs.filter((p) => s.ropes[p.color]);
      expect(sorted).toHaveLength(2);
      for (const p of sorted) {
        expect(counts(s, p.color)).toBe(true);
        expect(tagWrong(s, p.color)).toBe(false);
        for (const sp of s.board.spots)
          if (sp.color === p.color || p.path.includes(sp.cell)) expect(covered(s, sp)).toBe(true);
        if (
          p.max !== undefined ||
          p.min !== undefined ||
          s.board.spots.some((sp) => sp.color === p.color)
        )
          tagged++;
      }
    }
    // Some of those pairs had a tag or a diamond.
    expect(tagged).toBeGreaterThan(10);
  });

  it('a SACK takes a pair away with its spots and tags; the answer still fills every cell', () => {
    let spots = 0;
    let tags = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = newSnaggedPack({ tier: 4, fewer: 1 }, ['finn'], seed);
      const t = SP.tiers[4];
      expect(s.board.pairs).toHaveLength(t.pairs - 1);
      expect(new Set(s.board.pairs.flatMap((p) => p.path)).size).toBe(t.size * t.size);
      expect(s.board.spots.length).toBeLessThanOrEqual(t.rings + t.diamonds);
      for (const p of s.board.pairs) expect(nextTo(t.size, p.a, p.b)).toBe(false);
      // The colors are 0 to 5, and the answer still meets every rule.
      expect(s.board.pairs.map((p) => p.color)).toEqual([0, 1, 2, 3, 4, 5]);
      expect(packDone(allAnswers(s))).toBe(true);
      spots += s.board.spots.length;
      tags += s.board.pairs.filter((p) => p.max !== undefined || p.min !== undefined).length;
    }
    // Now and then the pair that went had a spot or a tag.
    expect(spots).toBeLessThan(200 * (SP.tiers[4].rings + SP.tiers[4].diamonds));
    expect(tags).toBeLessThan(200 * (SP.tiers[4].max + SP.tiers[4].min));
    // At Tier V too, with two SACKs.
    const v = newSnaggedPack({ tier: 5, fewer: 2 }, ['finn'], 3);
    expect(v.board.pairs).toHaveLength(SP.tiers[5].pairs - 2);
    expect(packDone(allAnswers(v))).toBe(true);
  });

  it('a LUCKY CHARM’s hint is the pair’s answer', () => {
    let s = newSnaggedPack({ tier: 4, hints: 1 }, ['finn'], 2);
    const p = s.board.pairs.find((x) => x.min !== undefined)!;
    s = showHint(s, p.color);
    expect(s.hint?.color).toBe(p.color);
    expect(p.path).toHaveLength(p.min!);
  });
});

// ── 58 §21: fill from Tier III, and the answer after a fail ─────────────────

describe('58 §21 Snagged Pack: fill from Tier III, and the answer after a fail', () => {
  const drag = (s0: SnaggedState, cells: number[]) => {
    let s = grab(s0, cells[0]!);
    for (const c of cells.slice(1)) s = dragTo(s, c);
    return s;
  };

  it.each([3, 4] as const)('Tier %i boards need every cell filled and have no rings', (tier) => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = newSnaggedPack({ tier }, ['finn'], seed);
      expect(s.fill).toBe(true);
      expect(s.board.spots.filter((sp) => sp.color === null)).toEqual([]);
      // The board's answer fills every cell, so it's done.
      expect(packDone(allAnswers(s))).toBe(true);
    }
    // A pair joined but a cell left empty isn't done.
    const board: Board = {
      size: 3,
      pairs: [{ color: 0, a: 0, b: 2, path: [0, 3, 6, 7, 8, 5, 4, 1, 2] }],
      spots: [],
    };
    const s0 = { ...newSnaggedPack({ tier }, ['finn'], 1), size: 3, board, ropes: {} };
    const short = release(drag(s0, [0, 1, 2]));
    expect(problem(short)).toEqual({ kind: 'empty', cells: 6 });
    expect(short.turns.done).toEqual({});
  });

  it('Tiers I and II keep their rings and don’t need every cell', () => {
    for (const tier of [1, 2] as const) {
      const s = newSnaggedPack({ tier }, ['finn'], 3);
      expect(s.fill).toBe(false);
      expect(s.board.spots.filter((sp) => sp.color === null)).toHaveLength(2);
    }
  });

  it('a fail shows the answer: the hiker’s ropes stay, nothing can be played, the board’s own paths draw in rope by rope', () => {
    let s = newSnaggedPack({ tier: 3 }, ['finn', 'mom'], 7);
    const board = s.board;
    const p = board.pairs[0]!;
    s = release(dragTo(grab(s, p.a), p.path[1]!));
    const mine = s.ropes;
    s = { ...s, timeLeft: DT / 2 };
    s = tick(s, DT);
    expect(s.answer).toEqual({ since: s.time, until: s.time + answerSec(s) });
    // [0.25] s a rope and [2] s more: about [3.5] to [4] s in all.
    expect(answerSec(s)).toBeCloseTo(board.pairs.length * SP.answer.ropeSec + SP.answer.holdSec);
    expect(answerSec(s)).toBeGreaterThanOrEqual(3.5);
    expect(answerSec(s)).toBeLessThanOrEqual(4);
    expect(s.board).toBe(board);
    expect(s.ropes).toEqual(mine);
    expect(s.turns.done).toEqual({});
    // Nothing can be played meanwhile.
    expect(grab(s, p.a)).toBe(s);
    expect(clearRope(s, p.color)).toBe(s);
    expect(showHint({ ...s, hintsLeft: 1 }, p.color).hint).toBeNull();
    // Rope by rope, in the board's order, each over [0.25] s.
    const r = SP.answer.ropeSec;
    expect(answerDrawn(s, 0)[board.pairs[0]!.color]).toBe(0);
    expect(answerDrawn(s, r / 2)[board.pairs[0]!.color]).toBeCloseTo(0.5);
    expect(answerDrawn(s, r / 2)[board.pairs[1]!.color]).toBe(0);
    expect(answerDrawn(s, r * 1.5)[board.pairs[0]!.color]).toBe(1);
    expect(answerDrawn(s, r * 1.5)[board.pairs[1]!.color]).toBeCloseTo(0.5);
    const all = answerDrawn(s, board.pairs.length * r);
    expect(Object.values(all).every((f) => f === 1)).toBe(true);
    // Then the next hiker's board.
    for (let k = 0; k < answerSec(s) / DT + 1; k++) s = tick(s, DT);
    expect(s.answer).toBeNull();
    expect(s.turns.done).toEqual({ finn: false });
    expect(s.board).not.toBe(board);
  });

  it('a pass shows no answer', () => {
    let s = newSnaggedPack({ tier: 3 }, ['finn', 'mom'], 2);
    for (const p of s.board.pairs) s = solve(s, p.color);
    expect(s.turns.done).toEqual({ finn: true });
    expect(s.answer).toBeNull();
  });

  it('the last hiker’s fail shows it too, then the game ends', () => {
    let s = { ...newSnaggedPack({ tier: 1 }, ['finn'], 4), timeLeft: DT / 2 };
    s = tick(s, DT);
    expect(s.answer).not.toBeNull();
    expect(s.over).toBe(false);
    for (let k = 0; k < answerSec(s) / DT + 1; k++) s = tick(s, DT);
    expect(s.over).toBe(true);
    expect(s.turns.done).toEqual({ finn: false });
  });

  it('the bot’s fails show it too', () => {
    const act = (s: SnaggedState, m: SnaggedMove): SnaggedState =>
      m.kind === 'grab'
        ? grab(s, m.cell)
        : m.kind === 'drag'
          ? dragTo(s, m.cell)
          : m.kind === 'release'
            ? release(s)
            : clearRope(s, m.color);
    // A clock too short to finish: the bot fails, and the answer shows.
    let s = newSnaggedPack({ tier: 5, clockSec: 3 }, ['finn'], 9);
    const mem: Record<string, unknown> = {};
    const rng = seedRng(5);
    let shown = false;
    while (!s.over) {
      const m = snaggedPackBot(s, mem, rng, s.time);
      if (m) s = act(s, m);
      s = tick(s, DT);
      if (s.answer) shown = true;
    }
    expect(shown).toBe(true);
    expect(s.turns.done).toEqual({ finn: false });
  });
});
