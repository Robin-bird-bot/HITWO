/** Clear the Trail (98-new-games.md, sections 5, 8 and 12): pushing, the way out, UNDO, online, and the banks. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { canPlay, solvedIt } from '../bank/run';
import type { Way } from '../coopGames/walk';
import { packGame, unpackGame } from '../shared';
import { TIERS, type Tier } from '../types';
import { clearTrailBot, clearTrailSeatBot } from './bot';
import {
  aloneAt,
  answerOf,
  bankFor,
  canUndo,
  CLEAR_TRAIL_RULES,
  go,
  heldBack,
  holdBack,
  newClearTrail,
  puzzleOf,
  restart,
  result,
  tick,
  undo,
  type ClearTrailState,
} from './logic';
import { allIn, inPlace, lineAt, parseTrail, placesOf } from './trail';

const CT = BALANCE.minigames.clearTrail;
const BK = BALANCE.minigames.bank;
const [U, R, D, L] = [0, 1, 2, 3] as const;

const run = (s: ClearTrailState, sec: number) => {
  for (let t = 0; t < sec - 1e-9; t += 1 / 60) s = tick(s, 1 / 60);
  return s;
};
const until = (s: ClearTrailState, stop: (s: ClearTrailState) => boolean, most = 300) => {
  for (let t = 0; t < most && !stop(s); t += 1 / 60) s = tick(s, 1 / 60);
  expect(stop(s)).toBe(true);
  return s;
};
const AB = ['a', 'b'];
const started = (tier: Tier = 1, order: readonly string[] = AB, more = {}) =>
  until(newClearTrail({ tier, ...more }, order, 5), (s) => canPlay(s) && s.clock < s.sec);
/** A trail of its own, in place of the bank's. */
function on(
  rows: string[],
  exit: number,
  sideways = true,
  seats?: Record<string, number>,
): ClearTrailState {
  const s = started(sideways ? 3 : 4, AB, seats ? { seats } : {});
  const { trail, pieces } = parseTrail({ rows, exit, moves: 0, answer: '' }, sideways);
  const line = lineAt(trail, pieces, s.walkers.length);
  return {
    ...s,
    trail,
    pieces,
    clearAt: null,
    walkers: s.walkers.map((w, i) => ({ ...w, ...line[i]!, fx: line[i]!.x, fy: line[i]!.y })),
  };
}
/** One press: a square that way (or a push), and it's done. */
const step = (s: ClearTrailState, way: Way, seat = 0) => run(go(go(s, [way], seat), [], seat), 0.2);
const steps = (s: ClearTrailState, ways: readonly Way[], seat = 0) =>
  ways.reduce((now, way) => step(now, way, seat), s);
const spot = (s: ClearTrailState, i = 0) => [s.walkers[i]!.x - 1, s.walkers[i]!.y - 1];
const piece = (s: ClearTrailState, i = 0) => [
  s.pieces[i]!.x - 1,
  s.pieces[i]!.y - 1,
  s.pieces[i]!.done,
];

describe('walking and pushing', () => {
  it('one press is one square, and holding walks on at [6] a second', () => {
    const s = on(['@.........', 'o*........'], 0);
    expect(spot(step(s, R))).toEqual([1, 0]);
    const held = run(go(s, [R]), 0.2);
    expect(spot(held)).toEqual([1, 0]);
    expect(spot(run(go(s, [R]), CT.holdSec + 4 / CT.perSec - 0.02))).toEqual([5, 0]);
  });

  it('a boulder goes a square ahead of the hiker, and can’t be pulled', () => {
    const s = on(['@*...', 'o....'], 0);
    const one = step(s, R);
    expect(spot(one)).toEqual([1, 0]);
    expect(piece(one)).toEqual([2, 0, false]);
    const away = step(one, L);
    expect(spot(away)).toEqual([0, 0]);
    expect(piece(away)).toEqual([2, 0, false]);
  });

  it.each([
    ['rock', ['@*#..', 'o....']],
    ['another boulder', ['@**..', 'oo...']],
    ['a creek', ['@*~~.', 'o.~~.']],
    ['the wall', ['..@*', 'o...']],
  ])('it won’t go against %s', (_, rows) => {
    const s = on(rows, 0);
    const next = step(s, R);
    expect(spot(next)).toEqual(spot(s));
    expect(next.pieces).toEqual(s.pieces);
    expect(next.walkers[0]!.face).toBe(R);
  });

  it('a boulder fills a hole, which is ground from then on', () => {
    const s = steps(on(['@*o..', 'o..*.'], 0), [R]);
    expect(piece(s)).toEqual([2, 0, true]);
    expect(inPlace(s.pieces)).toBe(1);
    expect(placesOf(s.trail, s.pieces)).toBe(2);
    // They walk over it, and another boulder goes over it too.
    expect(spot(steps(s, [R, R]))).toEqual([3, 0]);
    const over = steps(on(['@*o*.', 'o....'], 1), [R]);
    expect(spot(steps(over, [R]))).toEqual([2, 0]);
  });

  it('nobody walks into a hole, the water or the wall', () => {
    const s = on(['@o~~.', '*....'], 0);
    expect(spot(step(s, R))).toEqual([0, 0]);
    expect(spot(step(s, U))).toEqual([0, 0]);
  });
});

describe('logs', () => {
  const lying = ['.@....', '.==...', '......', 'o*....'];
  it('goes along its length, and sideways up to Tier III', () => {
    const end = steps(on(['@==...', '......', 'o*....'], 0), [R]);
    expect(piece(end)).toEqual([2, 0, false]);
    const side = step(on(lying, 0), D);
    expect(piece(side)).toEqual([1, 2, false]);
    expect(CT.tiers[3].sideways).toBe(true);
  });

  it('only along its length from Tier IV', () => {
    expect(CT.tiers[4].sideways || CT.tiers[5].sideways).toBe(false);
    const s = on(lying, 0, false);
    expect(step(s, D).pieces).toEqual(s.pieces);
    expect(piece(step(on(['@==...', '......', 'o*....'], 0, false), R))).toEqual([2, 0, false]);
  });

  it('sideways needs both squares free', () => {
    const s = on(['.@....', '.==...', '..#...', 'o*....'], 0);
    expect(step(s, D).pieces).toEqual(s.pieces);
  });

  it('is a bridge only once it covers both of the creek’s squares', () => {
    let s = on(['@==~~..', '...~~..'], 0);
    s = step(s, R);
    expect(piece(s)).toEqual([2, 0, false]);
    expect(allIn(s.trail, s.pieces)).toBe(false);
    s = step(s, R);
    expect(piece(s)).toEqual([3, 0, true]);
    expect(allIn(s.trail, s.pieces)).toBe(true);
    expect(s.clearAt).not.toBeNull();
    // Over the bridge, and only there.
    expect(spot(steps(s, [R, R, R]))).toEqual([5, 0]);
    expect(spot(steps(s, [D, R]))).toEqual([2, 1]);
  });

  it('half across, it can’t be pushed off to the side', () => {
    const s = steps(on(['.......', '@==~~..', '...~~..', '...~~..'], 0), [R, U, R, D]);
    expect(piece(s)).toEqual([2, 1, false]);
    expect(spot(s)).toEqual([2, 0]);
  });
});

describe('the way out', () => {
  it('opens once everything’s in place, and whoever walks out passes', () => {
    let s = on(['@*o..'], 0);
    // It's shut till then.
    const shut = on(['.*o.@'], 0);
    expect(spot(step(shut, R))).toEqual([4, 0]);
    s = step(s, R);
    expect(s.clearAt).not.toBeNull();
    s = steps(s, [R, R, R]);
    expect(s.done).toBe(false);
    s = step(s, R);
    expect(s.walkers[0]!.out).toBe(true);
    expect([s.done, solvedIt(s)]).toEqual([true, true]);
    // The next hiker's trail comes after a moment.
    const next = run(s, BK.passSec + 0.1);
    expect(next.turns.done).toEqual({ a: true });
    expect(next.dealt).toHaveLength(2);
    expect(next.board).not.toBe(s.board);
  });

  it('out of time: the answer plays from the start, then the next hiker', () => {
    let s = { ...started(), clock: 0.01 };
    s = until(s, (g) => g.answer !== null);
    expect(solvedIt(s)).toBe(false);
    expect(s.pushes).toBe(0);
    // Nothing they do counts now.
    expect(go(s, [R])).toBe(s);
    s = until(s, (g) => g.walkers.every((w) => w.out));
    expect(s.pushes).toBe(puzzleOf(s).moves);
    s = until(s, (g) => g.dealt.length === 2);
    expect(s.turns.done).toEqual({ a: false });
    s = until({ ...s, clock: 0.01 }, (g) => g.over);
    expect(result(s).safe).toEqual([]);
    expect(result(s).hit.map((h) => h.hikerId)).toEqual(['a', 'b']);
  });
});

describe('UNDO and RESTART', () => {
  it('UNDO takes back the last push and the steps since, as often as they like', () => {
    const s0 = on(['@*.*.o', '......', 'o.....'], 0);
    expect(canUndo(s0)).toBe(false);
    const one = step(s0, R);
    const two = steps(one, [D, R, R, U, L]);
    expect(two.pushes).toBe(1);
    const back = undo(two);
    expect(back.pieces).toEqual(s0.pieces);
    expect(spot(back)).toEqual([0, 0]);
    expect(undo(back)).toBe(back);
    const three = steps(one, [L, D, R, R, R, R]);
    expect(undo(undo(three)).pieces).toEqual(s0.pieces);
  });

  it('RESTART puts the trail back, and the clock goes on', () => {
    const s0 = started();
    const way = answerOf(puzzleOf(s0));
    const s = steps(s0, way.slice(0, 6));
    const back = restart(s);
    expect(back.pieces.map((p) => [p.x, p.y])).toEqual(s0.pieces.map((p) => [p.x, p.y]));
    expect(spot(back)).toEqual(spot(s0));
    expect(back.clock).toBe(s.clock);
    expect(canUndo(back)).toBe(false);
  });

  it('Prepare: MORE TIME, and the hint till something’s pushed', () => {
    const s = started(2, AB, { extraSec: 15, hint: true });
    expect(s.sec).toBe(CT.tiers[2].sec + 15);
    const { piece: at, way } = s.hint!;
    let now = s;
    for (const w of answerOf(puzzleOf(s))) {
      if (now.pushes) break;
      expect(now.hint).toEqual(s.hint);
      now = step(now, w);
    }
    expect(now.hint).toBeNull();
    expect(now.pieces[at]!.x !== s.pieces[at]!.x).toBe(way === R || way === L);
    expect(started().hint).toBeNull();
  });
});

describe('online', () => {
  const seats = { a: 0, b: 1, c: 0 };
  const big = ['@.....', '..BB..', '..BB..', '......', 'OO....', 'OO....'];
  /** The two of them either side of the big boulder's middle, on its left. */
  const beside = () => {
    let s = on(big, 0, true, seats);
    s = {
      ...s,
      walkers: s.walkers.map((w, i) => ({ ...w, x: 2, fx: 2, y: 2 + i, fy: 2 + i, t: 1 })),
    };
    return s;
  };

  it('has a hiker for each player, side by side at the start', () => {
    const s = started(3, ['a', 'b', 'c'], { seats });
    expect(s.walkers.map((w) => [w.seat, w.hiker])).toEqual([
      [0, 'a'],
      [1, 'b'],
    ]);
    const [a, b] = s.walkers;
    expect(Math.abs(a!.x - b!.x) + Math.abs(a!.y - b!.y)).toBe(1);
  });

  it('the big boulder takes two, pushing the same way within [0.4] s', () => {
    const s = beside();
    const alone = run(go(s, [R], 0), 1);
    expect(alone.pieces).toEqual(s.pieces);
    expect(aloneAt(alone)?.seat).toBe(0);
    const both = go(alone, [R], 1);
    expect(piece(both)).toEqual([3, 1, false]);
    expect(both.walkers.map((w) => w.x)).toEqual([3, 3]);
    // Taps count for a moment…
    const tap = (now: ClearTrailState, seat: number, way: Way = R) =>
      go(go(now, [way], seat), [], seat);
    expect(piece(tap(run(tap(s, 0), CT.togetherSec - 0.05), 1))).toEqual([3, 1, false]);
    // …and not after it, nor another way.
    expect(piece(tap(run(tap(s, 0), CT.togetherSec + 0.05), 1))).toEqual([2, 1, false]);
    expect(piece(tap(tap(s, 0), 1, U))).toEqual([2, 1, false]);
  });

  it('drops into its hole only squarely', () => {
    let s = on(['@.BBOO.', '..BBOO.'], 0, true, seats);
    s = {
      ...s,
      walkers: s.walkers.map((w, i) => ({ ...w, x: 2, fx: 2, y: 1 + i, fy: 1 + i, t: 1 })),
    };
    const push = (now: ClearTrailState) => run(go(go(now, [R], 0), [R], 1), 0.1);
    s = push(s);
    expect(piece(s)).toEqual([3, 0, false]);
    s = run(s, 0.4);
    expect(piece(s)).toEqual([4, 0, true]);
    expect(s.clearAt).not.toBeNull();
  });

  it('nothing’s pushed onto a hiker, and hikers don’t block each other', () => {
    let s = on(['@*.....', '.......', 'o......'], 0, true, seats);
    const at = (i: number, x: number, y: number) =>
      (s = {
        ...s,
        walkers: s.walkers.map((w, k) => (k === i ? { ...w, x, fx: x, y, fy: y } : w)),
      });
    at(1, 3, 1);
    expect(step(s, R).pieces).toEqual(s.pieces);
    at(1, 1, 2);
    expect(spot(step(s, D))).toEqual([0, 1]);
  });

  it('there’s no UNDO: R held for [2] s puts the trail back for everyone', () => {
    let s = on(['@*.....', '.......', 'o......'], 0, true, seats);
    s = step(s, R);
    expect(canUndo(s)).toBe(false);
    expect(restart(s)).toBe(s);
    s = run(holdBack(s, 1, true), 1);
    expect(heldBack(s)).toBeCloseTo(1 / CT.backSec, 1);
    s = run(holdBack(s, 1, false), 2);
    expect(s.pushes).toBe(1);
    const { clock } = s;
    s = run(holdBack(s, 0, true), CT.backSec + 0.1);
    expect(s.pushes).toBe(0);
    expect(s.clock).toBeLessThan(clock);
  });

  it('everyone has to walk out, and it’s one result', () => {
    let s = on(['@*o..', '.....'], 0, true, seats);
    s = steps(s, [R, R, R, R, R]);
    expect(s.walkers[0]!.out).toBe(true);
    expect(s.done).toBe(false);
    s = steps(s, [R, R, R, R, U, R], 1);
    expect([s.done, solvedIt(s)]).toEqual([true, true]);
    s = until(s, (g) => g.over);
    expect(result(s).safe).toEqual(['a', 'b']);
  });

  it('goes to JSON and back mid-push', () => {
    const s = run(go(started(3, ['a', 'b'], { seats }), [R], 1), 0.05);
    expect(unpackGame(packGame(s))).toEqual(s);
  });

  it('a gone player’s hiker lends a hand with the big boulder, and walks out', () => {
    let s = on(big, 0, true, seats);
    s = { ...s, walkers: s.walkers.map((w, i) => (i ? w : { ...w, x: 2, fx: 2, y: 2, fy: 2 })) };
    const mem = {};
    const bot = (now: ClearTrailState, stop: (s: ClearTrailState) => boolean) => {
      for (let k = 0; k < 60 * 20 && !stop(now); k++) {
        const a = clearTrailSeatBot(now, 1, mem, undefined, now.age);
        if (a) now = CLEAR_TRAIL_RULES.act(now, a, 1);
        now = tick(now, 1 / 60);
      }
      expect(stop(now)).toBe(true);
      return now;
    };
    expect(bot(go(s, [R], 0), (g) => g.pushes > 0).pieces[0]!.x).toBe(s.pieces[0]!.x + 1);
    let open = on(['@*o...', '......'], 0, true, seats);
    open = steps(open, [R, R, R, R, R, R]);
    expect(bot(open, (g) => g.done).walkers.every((w) => w.out)).toBe(true);
  });
});

describe('the banks', () => {
  /** A trail from the bank, with nobody waiting. */
  const dealt = (tier: Tier, players: number, board: number) => {
    const order = ['a', 'b', 'c', 'd'].slice(0, players);
    const seats = players > 1 ? Object.fromEntries(order.map((id, i) => [id, i])) : undefined;
    let s = newClearTrail({ tier, seats }, order, 1);
    // Until it deals that one.
    for (let seed = 2; s.board !== board; seed++) s = newClearTrail({ tier, seats }, order, seed);
    return until(s, canPlay);
  };

  it.each([1, 2, 3, 4])(
    'every trail for %i has what its tier says, and its answer opens it',
    (n) => {
      for (const tier of TIERS) {
        const T = CT.tiers[tier];
        const bank = bankFor(tier, n);
        expect(bank, `tier ${tier}`).toHaveLength(BK.boards);
        expect(new Set(bank.map((p) => p.rows.join())).size).toBe(BK.boards);
        bank.forEach((p, board) => {
          const name = `tier ${tier}, ${n} players, trail ${board}`;
          const { trail, pieces } = parseTrail(p, T.sideways);
          expect([trail.w, trail.h], name).toEqual([T.w + 2, T.h + 2]);
          const count = (kind: string) => pieces.filter((q) => q.kind === kind).length;
          const bigs = n > 1 && tier >= CT.bigFrom ? 1 : 0;
          expect([count('boulder'), count('big'), count('log')], name).toEqual([
            T.boulders - bigs,
            bigs,
            T.logs,
          ]);
          expect(trail.creeks).toHaveLength(T.logs);
          expect(p.moves).toBeGreaterThanOrEqual(T.moves[0]!);
          expect(p.moves).toBeLessThanOrEqual(T.moves[1]!);
          // Its answer, through the game's own rules, a step at a time.
          let s: ClearTrailState = { ...dealt(tier, n, board), clock: 1e-6 };
          s = until(s, (g) => g.answer !== null && g.walkers.every((w) => w.out), 40);
          expect(s.pushes, name).toBe(p.moves);
          expect(allIn(s.trail, s.pieces), name).toBe(true);
        });
      }
    },
  );

  it.each(TIERS)('the demo’s bot walks out of every Tier %i trail in time', (tier) => {
    bankFor(tier, 1).forEach((_, board) => {
      let s = dealt(tier, 1, board);
      const mem = {};
      while (!s.done) {
        const ways = clearTrailBot(s, mem);
        if (ways) s = go(s, ways);
        s = tick(s, 1 / 60);
      }
      expect(solvedIt(s), `trail ${board}`).toBe(true);
      expect(s.clock / s.sec, `trail ${board}`).toBeGreaterThan(0.3);
    });
  });
});
