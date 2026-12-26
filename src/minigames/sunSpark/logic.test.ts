/** Sun Spark (98-new-games.md, sections 2 and 12): the beam, the moves, the fires and the bank. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { SLOW_TESTS as SLOW } from '../../test/slow';
import { TIERS, type Tier } from '../types';
import { answerMoveSec } from '../bank/run';
import { sunSparkBot } from './bot';
import {
  answerOf,
  beamOf,
  canMove,
  cloudOver,
  DX,
  DY,
  filled,
  firesLit,
  hinting,
  isLit,
  movePiece,
  newSunSpark,
  parseSun,
  puzzleOf,
  result,
  smoke,
  SUN_SPARK_RULES,
  tick,
  undo,
  WAYS,
  type Did,
  type SunSparkState,
} from './logic';
import { PUZZLES, type SunPuzzle } from './puzzles';

const SS = BALANCE.minigames.sunSpark;
const BK = BALANCE.minigames.bank;

/** A game on a board of our own. */
function on(rows: string[], more: Partial<SunPuzzle> = {}, tier: Tier = 1): SunSparkState {
  const p: SunPuzzle = { rows, sun: ['left', 0], moves: 0, answer: '0f', ...more };
  const b = parseSun(p);
  return {
    ...newSunSpark({ tier }, ['a', 'b'], 1),
    ...b,
    heat: b.tinder.map(() => 0),
    litAt: b.tinder.map(() => null),
  };
}
/** This bank board, as a game. */
function board(tier: Tier, i: number): SunSparkState {
  const s = newSunSpark({ tier }, ['a', 'b'], 1);
  const b = parseSun(PUZZLES[tier][i]!);
  return {
    ...s,
    ...b,
    board: i,
    heat: b.tinder.map(() => 0),
    litAt: b.tinder.map(() => null),
  };
}
const run = (s: SunSparkState, sec: number, step = 1 / 60) => {
  let out = s;
  for (let t = 0; t < sec - 1e-9; t += step) out = tick(out, step);
  return out;
};
const ways = (s: SunSparkState) =>
  beamOf(s).rays.map((r) => `${r.c0},${r.r0} ${'urdl'[r.way]}${r.hot ? ' hot' : ''}`);

describe('the beam', () => {
  it('goes straight in from the sun, and out the far side', () => {
    const [ray, ...rest] = beamOf(on(['.....', '.....'])).rays;
    expect(rest).toEqual([]);
    expect(ray).toMatchObject({ c0: -1, r0: 0, c1: 4.5, r1: 0, way: 1, hot: false });
    const right = beamOf(on(['.....', '.....'], { sun: ['right', 1] })).rays[0]!;
    expect(right).toMatchObject({ c0: 5, r0: 1, c1: -0.5, way: 3 });
  });

  it('turns at a mirror, by the way it lies, bolted or not', () => {
    expect(ways(on(['..\\.', '....', '....']))).toEqual(['-1,0 r', '2,0 d']);
    expect(ways(on(['..].', '....', '....']))).toEqual(['-1,0 r', '2,0 d']);
    expect(ways(on(['....', '../.', '....'], { sun: ['left', 1] }))).toEqual(['-1,1 r', '2,1 u']);
    expect(ways(on(['....', '..[.', '....'], { sun: ['right', 1] }))).toEqual(['4,1 l', '2,1 d']);
  });

  it('goes straight through the glass, and comes out hot', () => {
    expect(ways(on(['.o..']))).toEqual(['-1,0 r', '1,0 r hot']);
    expect(beamOf(on(['....'])).hot).toBe(false);
    expect(beamOf(on(['.o..'])).hot).toBe(true);
  });

  it('leaves a prism both ways at right angles, hot if it came in hot', () => {
    expect(ways(on(['...', '.^.', '...'], { sun: ['left', 1] }))).toEqual([
      '-1,1 r',
      '1,1 d',
      '1,1 u',
    ]);
    expect(ways(on(['....', 'o.^.', '....'], { sun: ['left', 1] }))).toEqual([
      '-1,1 r',
      '0,1 r hot',
      '2,1 d hot',
      '2,1 u hot',
    ]);
  });

  it('stops at rocks, packs, logs and clouds, with a flare', () => {
    for (const ch of ['#', 'P', 'L']) {
      const [ray, ...rest] = beamOf(on([`..${ch}.*`])).rays;
      expect(rest).toEqual([]);
      expect(ray!.stopped).toBe(true);
      expect(ray!.c1).toBeLessThan(2);
    }
    const cloudy = beamOf(on(['.....'], { clouds: [[3, 0]] })).rays[0]!;
    expect(cloudy.stopped).toBe(true);
    expect(cloudy.c1).toBeGreaterThan(2);
    expect(cloudy.c1).toBeLessThan(3);
  });

  it('ends even when a prism sends it round in a ring', () => {
    const s = on(['\\....', '.\\.\\.', '.....', '.\\.^.'], { sun: ['left', 3] });
    expect(beamOf(s).rays.length).toBeLessThan(40);
  });
});

describe('the tinder', () => {
  it(`lights after ${SS.catchSec} s of hot sun, and never of plain sun`, () => {
    const hot = on(['.o..*']);
    expect(isLit(run(hot, SS.catchSec - 0.1), 0)).toBe(false);
    expect(smoke(run(hot, SS.catchSec / 2), 0)).toBeCloseTo(0.5, 1);
    expect(isLit(run(hot, SS.catchSec), 0)).toBe(true);
    expect(isLit(run(on(['....*']), 10), 0)).toBe(false);
  });

  it('starts over when the sun leaves it, and stays lit once it’s lit', () => {
    let s = run(on(['.o./*', '.....']), 0.1);
    expect(s.heat[0]).toBe(0);
    s = run(movePiece(s, 1, 2), 1);
    expect(s.heat[0]).toBeGreaterThan(0.9);
    s = run(movePiece(s, 1, 0), 0.1);
    expect(s.heat[0]).toBe(0);
    s = run(movePiece(s, 1, 2), 1.4);
    expect(firesLit(s)).toBe(0);
    const two = run(movePiece(on(['.o./*', '....*']), 1, 'flip'), 0.1);
    expect(two.done).toBe(false);
    const lit = run(on(['.o..*', '....*']), 2);
    expect(lit.litAt.map((at) => at !== null)).toEqual([true, false]);
  });

  it('a cloud going over starts the count again', () => {
    // It's over the beam from half a square on (1.25 s) to a square and a half (3.75 s).
    const s = on(['......', 'o.\\...', '......', '..*...'], {
      sun: ['left', 1],
      clouds: [[1, 2]],
    });
    expect(cloudOver(s, s.clouds[0]!)).toEqual({ c: 1, r: 2 });
    const [on1, off] = [SS.cloudSec / 2, SS.cloudSec * 1.5];
    expect(run(s, on1 - 0.1).heat[0]).toBeGreaterThan(1);
    expect(run(s, on1 + 0.1).heat[0]).toBe(0);
    expect(isLit(run(s, off + SS.catchSec - 0.1), 0)).toBe(false);
    expect(isLit(run(s, off + SS.catchSec + 0.1), 0)).toBe(true);
    // Round the far side it comes back over the row's start.
    expect(cloudOver({ ...s, age: SS.cloudSec * 5 }, s.clouds[0]!)).toEqual({ c: 0, r: 2 });
  });
});

describe('moving', () => {
  const s = on(['P/#', '.]L', 'o^*'], {}, 4);
  const at = (kind: string, fixed?: boolean) =>
    s.pieces.findIndex((p) => p.kind === kind && !!p.fixed === !!fixed);

  it('one square, onto an empty one on the board', () => {
    const pack = at('pack');
    expect(WAYS.map((w) => canMove(s, pack, w))).toEqual([false, false, true, false]);
    const down = movePiece(s, pack, 2);
    expect(down.pieces[pack]).toMatchObject({ c: 0, r: 1 });
    // Into a mirror, a rock, off the board: refused, and nothing changes.
    for (const w of [0, 1, 3] as const) expect(movePiece(s, pack, w)).toBe(s);
    expect(movePiece(s, at('log'), 2)).toBe(s);
  });

  it('the beam doesn’t fill a square', () => {
    const b = on(['.....', '..P..']);
    expect(filled(b, 2, 0)).toBe(false);
    expect(movePiece(b, 0, 0).pieces[0]).toMatchObject({ c: 2, r: 0 });
  });

  it('flips only mirrors, and a bolted one flips but doesn’t move', () => {
    for (const kind of ['pack', 'log', 'glass', 'prism']) {
      const i = s.pieces.findIndex((p) => p.kind === kind);
      expect(canMove(s, i, 'flip')).toBe(false);
    }
    const bolted = at('mirror', true);
    expect(s.pieces[bolted]!.back).toBe(true);
    expect(movePiece(s, bolted, 'flip').pieces[bolted]!.back).toBe(false);
    expect(WAYS.some((w) => canMove(s, bolted, w))).toBe(false);
    const free = at('mirror');
    expect(movePiece(s, free, 'flip').pieces[free]!.back).toBe(true);
  });

  it('UNDO takes back every move, in turn', () => {
    let out = movePiece(s, at('pack'), 2);
    out = movePiece(out, at('mirror', true), 'flip');
    out = movePiece(out, at('pack'), 0);
    for (let i = 0; i < 3; i++) out = undo(out);
    expect(out.pieces).toEqual(s.pieces);
    expect(undo(out)).toBe(out);
  });
});

describe('the bank', () => {
  it('has 12 boards a tier, all different, as the tier has them', () => {
    for (const tier of TIERS) {
      const T = SS.tiers[tier];
      const all = PUZZLES[tier];
      expect(all).toHaveLength(BK.boards);
      expect(new Set(all.map((p) => p.rows.join() + p.sun.join())).size).toBe(BK.boards);
      for (const p of all) {
        const b = parseSun(p);
        const mirrors = b.pieces.filter((x) => x.kind === 'mirror');
        expect([b.cols, b.rows]).toEqual(T.board);
        expect(mirrors).toHaveLength(T.mirrors);
        const bolted = mirrors.filter((m) => m.fixed).length;
        expect(bolted).toBeGreaterThanOrEqual(T.bolted[0]);
        expect(bolted).toBeLessThanOrEqual(T.bolted[1]);
        expect(b.tinder).toHaveLength(T.fires);
        expect(b.clouds).toHaveLength(T.clouds);
        expect(b.pieces.some((x) => x.kind === 'prism')).toBe(T.prism);
        expect(b.pieces.find((x) => x.kind === 'glass')!.fixed ?? false).toBe(!T.glassMoves);
      }
    }
  });

  it('every answer is in the tier’s range, lights every fire, and uses what the tier brings', () => {
    for (const tier of TIERS)
      PUZZLES[tier].forEach((p, i) => {
        const T = SS.tiers[tier];
        const steps = answerOf(p);
        expect(steps).toHaveLength(p.moves);
        expect(p.moves).toBeGreaterThanOrEqual(T.moves[0]);
        expect(p.moves).toBeLessThanOrEqual(T.moves[1]);
        let s = board(tier, i);
        expect(beamOf({ ...s, clouds: [] }).onTinder.some(Boolean)).toBe(false);
        for (const { piece, move } of steps) {
          const next = movePiece(s, piece, move);
          expect(next).not.toBe(s);
          s = next;
        }
        const done = { ...s, clouds: [] };
        const beam = beamOf(done);
        expect(beam.onTinder.every(Boolean)).toBe(true);
        const moved = new Set(steps.map((d) => s.pieces[d.piece]!.kind));
        // Tier II: something's in the way. Tier III: the prism. Tier IV: the glass moves.
        if (tier === 2) expect(moved.has('pack') || moved.has('log')).toBe(true);
        if (T.prism) {
          const none = { ...done, pieces: done.pieces.filter((x) => x.kind !== 'prism') };
          expect(beamOf(none).onTinder.every(Boolean)).toBe(false);
        }
        if (T.glassMoves) expect(moved.has('glass')).toBe(true);
        // Tier V: each cloud goes over the finished beam.
        for (const cloud of p.clouds ?? [])
          expect(
            beam.rays.some((r) => {
              const [from, to] = [Math.round(r.r0), Math.round(r.r1)];
              return Math.min(from, to) <= cloud[1] && cloud[1] <= Math.max(from, to);
            }),
          ).toBe(true);
      });
  });

  /** The fewest moves that light everything, breadth first (a fire may be lit on the way). */
  function quickest(tier: Tier, i: number, most: number): number | null {
    const start = { ...board(tier, i), clouds: [] };
    const look = (s: SunSparkState, lit: number) =>
      beamOf(s).onTinder.reduce((bits, on, k) => (on ? bits | (1 << k) : bits), lit);
    const all = (1 << start.tinder.length) - 1;
    const key = (s: SunSparkState, lit: number) =>
      `${lit}${s.pieces.map((p) => String.fromCharCode(48 + p.r * s.cols + p.c + (p.back ? 100 : 0))).join('')}`;
    let front: [SunSparkState, number][] = [[start, look(start, 0)]];
    const seen = new Set([key(...front[0]!)]);
    for (let n = 0; n <= most; n++) {
      const next: typeof front = [];
      for (const [s, lit] of front) {
        if (lit === all) return n;
        if (n === most) continue;
        s.pieces.forEach((p, piece) => {
          for (const move of [...WAYS, 'flip'] as const) {
            if (!canMove(s, piece, move)) continue;
            const to: SunSparkState = {
              ...s,
              pieces: s.pieces.map((x, k) =>
                k !== piece
                  ? x
                  : move === 'flip'
                    ? { ...p, back: !p.back }
                    : { ...p, c: p.c + DX[move], r: p.r + DY[move] },
              ),
            };
            const now = look(to, lit);
            const k = key(to, now);
            if (seen.has(k)) continue;
            seen.add(k);
            next.push([to, now]);
          }
        });
      }
      front = next;
    }
    return null;
  }

  it('nothing is quicker than the answer', () => {
    for (const tier of [1, 2] as const)
      PUZZLES[tier].forEach((p, i) => {
        // Every board one move short of its answer has none; the longest only on a slow run.
        if (!SLOW && p.moves > 5) return;
        expect(quickest(tier, i, p.moves)).toBe(p.moves);
      });
    if (!SLOW) return;
    PUZZLES[3].forEach((p, i) => {
      if (p.moves <= 6) expect(quickest(3, i, p.moves)).toBe(p.moves);
    });
  }, 600_000);

  it('the bot does every board in good time, clouds and all', () => {
    for (const tier of TIERS)
      PUZZLES[tier].forEach((p, i) => {
        let s = board(tier, i);
        for (let t = 0; t < SS.tiers[tier].sec && !s.done; t += 1 / 30) {
          const did = sunSparkBot(s);
          if (did) s = movePiece(s, did.piece, did.move);
          s = tick(s, 1 / 30);
        }
        expect(s.passed.a, `${tier} ${i}`).toBe(true);
        expect(s.clock).toBeGreaterThan(SS.tiers[tier].sec * 0.3);
        expect(s.did).toHaveLength(p.moves);
      });
  });
});

describe('a game', () => {
  const play = (s0: SunSparkState, until: (s: SunSparkState) => boolean, bot = true) => {
    let s = s0;
    for (let k = 0; k < 60 * 600 && !until(s); k++) {
      const did = bot ? sunSparkBot(s) : null;
      if (did) s = movePiece(s, did.piece, did.move);
      s = tick(s, 1 / 60);
    }
    return s;
  };

  it('plays to a pass, a board for each hiker', () => {
    const s = play(newSunSpark({ tier: 3 }, ['a', 'b', 'c'], 7), (x) => x.over);
    expect(new Set(s.dealt).size).toBe(3);
    expect(result(s)).toMatchObject({ safe: ['a', 'b', 'c'] });
  });

  it('the fires go on burning until the next hiker’s board', () => {
    const s = play(newSunSpark({ tier: 1 }, ['a', 'b'], 7), (x) => x.done);
    const later = run(s, 0.5);
    expect(later.done).toBe(true);
    expect(later.age).toBeCloseTo(s.age + 0.5);
    expect(later.clock).toBe(s.clock);
  });

  it('plays to a fail: the sun sets, the answer plays from the start, then the next hiker', () => {
    let s = play(newSunSpark({ tier: 5 }, ['a', 'b'], 7), (x) => x.done, false);
    expect(s.passed).toEqual({ a: false });
    const start = parseSun(puzzleOf(s)).pieces;
    s = play(s, (x) => !!x.answer, false);
    expect(s.pieces).toEqual(start);
    // Nothing can be moved while it plays.
    const steps = answerOf(puzzleOf(s));
    expect(movePiece(s, steps[0]!.piece, steps[0]!.move)).toBe(s);
    const from = s.time;
    s = play(s, (x) => x.answer?.until != null, false);
    expect(s.did).toEqual(steps);
    expect(s.litAt.every((at) => at !== null)).toBe(true);
    // Its moves, the fires catching, and at most the clouds' wait.
    expect(s.time - from).toBeLessThan(
      BK.answer.resetSec + steps.length * answerMoveSec(steps.length) + SS.cloudWaitSec + 1,
    );
    s = play(s, (x) => x.turns.at === 1, false);
    expect(s.dealt).toHaveLength(2);
    expect(s.clock).toBe(SS.tiers[5].sec);
    s = play(s, (x) => x.over, false);
    expect(result(s)).toMatchObject({ safe: [] });
  });

  it('every answer plays out within the clouds’ wait', () => {
    PUZZLES[5].forEach((_, i) => {
      let s = { ...board(5, i), clock: 0.01 };
      s = play(s, (x) => x.answer?.until != null, false);
      expect(firesLit(s)).toBe(2);
    });
  });

  it('Prepare: a longer day, and the first move of each board', () => {
    const s = newSunSpark({ tier: 1, extraSec: 30, hint: true }, ['a', 'b'], 3);
    expect(s.clock).toBe(SS.tiers[1].sec + 30);
    expect(hinting(s)).toBe(true);
    const first = answerOf(puzzleOf(s))[0] as Did;
    expect(hinting(movePiece(s, first.piece, first.move))).toBe(false);
    expect(hinting(run(s, SS.hintSec + 0.1))).toBe(false);
    const next = play(s, (x) => x.turns.at === 1 && x.turns.handoff <= 0);
    expect(hinting(next)).toBe(true);
    expect(next.sec).toBe(SS.tiers[1].sec + 30);
  });

  it('survives a JSON round trip', () => {
    const s = play(newSunSpark({ tier: 5, hint: true }, ['a', 'b'], 9), (x) => x.did.length > 3);
    expect(JSON.parse(JSON.stringify(s))).toEqual(s);
  });
});

describe('online: one board for everyone (section 8)', () => {
  const R = SUN_SPARK_RULES;
  const start = () => newSunSpark({ tier: 2, together: true }, ['a', 'b', 'c'], 5);

  it('one result for all, after one board', () => {
    let s = start();
    for (const { piece, move } of answerOf(puzzleOf(s)))
      s = R.act(s, { k: 'move', piece, move }, 1);
    for (let k = 0; k < 60 * 10 && !R.over(s); k++) s = R.step(s, R.sec);
    expect(R.over(s)).toBe(true);
    expect(s.dealt).toHaveLength(1);
    expect(result(s)).toMatchObject({ safe: ['a', 'b', 'c'] });
    expect(R.step(s, R.sec)).toBe(s);
  });

  it('a piece under someone’s pointer is theirs until they let go, or it’s been still a while', () => {
    const first = answerOf(puzzleOf(start()))[0]!;
    const move = { k: 'move' as const, ...first };
    let s = R.act(start(), { k: 'over', piece: first.piece }, 1);
    expect(R.act(s, { k: 'over', piece: first.piece }, 2).hands[2]).toBeUndefined();
    expect(R.act(s, move, 2)).toBe(s);
    expect(R.act(s, move, 1)).not.toBe(s);
    expect(R.act(R.act(s, { k: 'over', piece: null }, 1), move, 2).did).toHaveLength(1);
    for (let t = 0; t <= SS.holdSec; t += R.sec) s = R.step(s, R.sec);
    s = R.step(s, R.sec);
    expect(s.hands).toEqual({});
    expect(R.act(s, move, 2).did).toHaveLength(1);
  });
});
