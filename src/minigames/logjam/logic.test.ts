import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { TIERS } from '../types';
import { logjamBot } from './bot';
import { newLogjam, parse, result, room, SIZE, slide, tick, type LogjamState } from './logic';
import { PUZZLES } from './puzzles';

const LJ = BALANCE.minigames.logjam;

/**
 * The fewest moves to free the canoe (a slide of any length is 1 move),
 * breadth first: each log's place along its line, on a grid of what's taken.
 */
function fewestMoves(board: string): number | null {
  const logs = parse(board);
  const line = logs.map((l) => (l.h ? l.r : l.c));
  const at = (pos: readonly number[], i: number, j: number) =>
    logs[i]!.h ? line[i]! * SIZE + pos[i]! + j : (pos[i]! + j) * SIZE + line[i]!;
  const start = logs.map((l) => (l.h ? l.c : l.r));
  // Each place is 0–5, so the places as base-6 digits make a number to remember.
  const keyOf = (pos: readonly number[]) => pos.reduce((k, x) => k * SIZE + x, 0);
  const seen = new Set([keyOf(start)]);
  let frontier = [start];
  for (let n = 0; frontier.length; n++) {
    const next: number[][] = [];
    for (const pos of frontier) {
      if (pos[0] === SIZE - 2) return n;
      const taken = new Uint8Array(SIZE * SIZE);
      logs.forEach((l, i) => {
        for (let j = 0; j < l.len; j++) taken[at(pos, i, j)] = 1;
      });
      logs.forEach((l, i) => {
        for (const d of [-1, 1]) {
          for (let to = pos[i]! + d; ; to += d) {
            const lead = d < 0 ? to : to + l.len - 1;
            if (lead < 0 || lead >= SIZE) break;
            if (taken[l.h ? line[i]! * SIZE + lead : lead * SIZE + line[i]!]) break;
            const moved = pos.slice();
            moved[i] = to;
            const k = keyOf(moved);
            if (seen.has(k)) continue;
            seen.add(k);
            next.push(moved);
          }
        }
      });
    }
    frontier = next;
  }
  return null;
}

describe('Logjam', () => {
  it('every puzzle in the bank is solved by its answer, in the moves it says', () => {
    for (const tier of [1, 2, 3, 4, 5] as const) {
      expect(PUZZLES[tier].length).toBeGreaterThanOrEqual(10);
      for (const p of PUZZLES[tier]) {
        let s: LogjamState = { ...newLogjam({ tier }, ['a'], 1), puzzle: p, logs: parse(p.board) };
        for (const [ch, d] of p.solution)
          s = slide(
            s,
            s.logs.findIndex((l) => l.ch === ch),
            d,
          );
        expect(s.done).toBe(true);
        expect(p.solution.length).toBe(p.moves);
      }
    }
  });

  it('harder (53, section 11): each tier’s jams take the fewest moves in its range, checked by a solver', () => {
    for (const tier of TIERS) {
      const [lo, hi] = LJ.tiers[tier].moves;
      for (const p of PUZZLES[tier]) {
        expect(p.moves).toBeGreaterThanOrEqual(lo);
        expect(p.moves).toBeLessThanOrEqual(hi);
        expect(fewestMoves(p.board)).toBe(p.moves);
      }
    }
    const least = (t: 1 | 2 | 3 | 4 | 5) => Math.min(...PUZZLES[t].map((p) => p.moves));
    expect(least(5)).toBeGreaterThan(least(3));
    expect(least(3)).toBeGreaterThan(least(1));
  }, 30_000);

  it('the clock by tier', () => {
    for (const tier of TIERS) expect(newLogjam({ tier }, ['a'], 1).clock).toBe(LJ.tiers[tier].sec);
  });

  it('a log only slides into open water', () => {
    const logs = parse('ooooooDooooEDoAAFEDoooFooooBCCGGoBoo');
    const a = logs.findIndex((l) => l.ch === 'A');
    const [back, fwd] = room(logs, a);
    expect(back).toBeLessThanOrEqual(0);
    expect(fwd).toBe(0);
  });

  it('time running out fails the hiker', () => {
    let s = newLogjam({ tier: 1 }, ['a'], 1);
    for (let i = 0; i < 70 * 30 && !s.over; i++) s = tick(s, 1 / 30);
    expect(result(s).safe).toEqual([]);
  });

  it('the demo bot frees every canoe', () => {
    let s = newLogjam({ tier: 4 }, ['a', 'b'], 3);
    const mem = {};
    for (let i = 0; i < 200 * 30 && !s.over; i++) {
      const m = logjamBot(s, mem);
      if (m) s = slide(s, m.log, m.delta);
      s = tick(s, 1 / 30);
    }
    expect(result(s).safe).toEqual(['a', 'b']);
  });
});
