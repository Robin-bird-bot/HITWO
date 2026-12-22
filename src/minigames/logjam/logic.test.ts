import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { TIERS } from '../types';
import { logjamBot } from './bot';
import {
  answerLogs,
  answerMove,
  answerMoveSec,
  answerSec,
  newLogjam,
  OUT,
  parse,
  result,
  room,
  select,
  SIZE,
  slide,
  tick,
  type LogjamState,
} from './logic';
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

describe('83 §3.2: the answer after a fail', () => {
  const DT = 1 / 60;
  const A = LJ.answer;
  /** Ticks until `done(s)`, or a minute has gone. */
  const until = (s0: LogjamState, done: (s: LogjamState) => boolean) => {
    let s = s0;
    for (let i = 0; i < 60 / DT && !done(s); i++) s = tick(s, DT);
    expect(done(s)).toBe(true);
    return s;
  };
  /** Out of time, with a log moved first. */
  const jammed = (tier: 1 | 5 = 1, seed = 1) => {
    let s = newLogjam({ tier }, ['finn', 'mom'], seed);
    const i = s.logs.findIndex((_, k) => k > 0 && room(s.logs, k).some((n) => n !== 0));
    s = slide(
      s,
      i,
      room(s.logs, i).find((n) => n !== 0)!,
    );
    expect(s.moves).toBe(1);
    return until({ ...s, clock: DT / 2 }, (x) => x.done);
  };

  it('STILL JAMMED first; then the logs slide back to the start and the bank’s answer frees the canoe', () => {
    let s = jammed();
    expect(s.passed).toEqual({ finn: false });
    expect(s.answer).toBeNull();
    const failedAt = s.time;
    const left = s.logs;
    s = until(s, (x) => x.answer !== null);
    expect(s.time - failedAt).toBeCloseTo(A.showFailSec, 1);
    expect(s.answer!.until - s.answer!.since).toBeCloseTo(answerSec(s));
    // From where they were left, back to the jam's start, together.
    const start = parse(s.puzzle.board);
    expect(answerLogs(s, 0)).toEqual(left);
    expect(answerLogs(s, A.resetSec)).toEqual(start);
    // A hiker who moved nothing: it's the jam's start from the first.
    expect(answerLogs({ ...s, logs: start }, 0)).toEqual(start);
    // Every move lands where the bank says, one after another.
    const step = answerMoveSec(s);
    let board: LogjamState = { ...s, logs: start, done: false, answer: null };
    s.puzzle.solution.forEach(([ch, d], n) => {
      expect(answerMove(s, A.resetSec + (n + 0.5) * step)).toBe(n + 1);
      board = slide(
        board,
        board.logs.findIndex((l) => l.ch === ch),
        d,
      );
      if (n < s.puzzle.solution.length - 1) {
        const at = answerLogs(s, A.resetSec + (n + 1) * step - 1e-9);
        at.forEach((l, k) => {
          expect(l.r).toBeCloseTo(board.logs[k]!.r, 4);
          expect(l.c).toBeCloseTo(board.logs[k]!.c, 4);
        });
      }
    });
    // The last one takes the canoe out through the gap, and it stays out for the hold.
    expect(board.done).toBe(true);
    const end = answerLogs(s, answerSec(s));
    expect(end[0]).toMatchObject({ ch: 'A', c: SIZE - 2 + OUT });
    expect(answerLogs(s, answerSec(s) - A.holdSec + 1e-6)[0]!.c).toBeCloseTo(SIZE - 2 + OUT, 4);
    expect(answerMove(s, answerSec(s))).toBe(s.puzzle.solution.length);
  });

  it('nothing moves while it plays; then the next hiker’s jam comes', () => {
    let s = until(jammed(), (x) => x.answer !== null);
    const since = s.time;
    const wait = answerSec(s);
    for (let i = 0; i < s.logs.length; i++) {
      for (const d of [-1, 1]) expect(slide(s, i, d)).toBe(s);
    }
    expect(select(s, 2)).toBe(s);
    expect(s.turns.done).toEqual({});
    s = until(s, (x) => x.answer === null);
    expect(s.time - since).toBeCloseTo(wait, 1);
    expect(s.turns.done).toEqual({ finn: false });
    expect(s).toMatchObject({ done: false, moves: 0, clock: LJ.tiers[1].sec });
    expect(s.logs).toEqual(parse(s.puzzle.board));
    // The last hiker's answer plays too, then the game is over.
    s = until({ ...s, clock: DT / 2, turns: { ...s.turns, handoff: 0 } }, (x) => !!x.answer);
    expect(s.over).toBe(false);
    s = until(s, (x) => x.over);
    expect(result(s).safe).toEqual([]);
  });

  it('a pass shows no answer', () => {
    let s = newLogjam({ tier: 1 }, ['finn', 'mom'], 1);
    for (const [ch, d] of s.puzzle.solution)
      s = slide(
        s,
        s.logs.findIndex((l) => l.ch === ch),
        d,
      );
    expect(s.passed).toEqual({ finn: true });
    while (!s.turns.done.finn) {
      expect(s.answer).toBeNull();
      s = tick(s, DT);
    }
    expect(s.answer).toBeNull();
  });

  it('a long answer goes quicker, so its moves never take longer than the most', () => {
    const all = TIERS.flatMap((tier) => PUZZLES[tier]);
    const longest = all.reduce((a, b) => (b.moves > a.moves ? b : a));
    expect(longest.moves).toBeGreaterThanOrEqual(33);
    const s: LogjamState = { ...newLogjam({ tier: 5 }, ['a'], 1), puzzle: longest };
    expect(longest.moves * answerMoveSec(s)).toBeCloseTo(A.maxSec);
    for (const puzzle of all) {
      const each = answerMoveSec({ ...s, puzzle });
      expect(each).toBeLessThanOrEqual(A.moveSec);
      expect(each * puzzle.moves).toBeLessThanOrEqual(A.maxSec + 1e-9);
    }
  });

  it('with reduced motion each move jumps into place, in turn', () => {
    const s = until(jammed(), (x) => x.answer !== null);
    expect(answerLogs(s, 0, false)).toEqual(parse(s.puzzle.board));
    for (let sec = 0; sec < answerSec(s) - A.holdSec - answerMoveSec(s); sec += 0.07) {
      for (const l of answerLogs(s, sec, false)) {
        expect(Number.isInteger(l.r) && Number.isInteger(l.c)).toBe(true);
      }
    }
  });
});
