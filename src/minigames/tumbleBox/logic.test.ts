/** Tumble Box (98-new-games.md, sections 3, 8 and 12): sliding, a turn at the box, online, and the bank. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { SLOW_TESTS as SLOW } from '../../test/slow';
import { canPlay, solvedIt } from '../bank/run';
import { packGame, unpackGame } from '../shared';
import { TIERS, type Tier } from '../types';
import { tumbleBoxBot, tumbleBoxSeatBot } from './bot';
import {
  allOut,
  isOpen,
  OUT,
  parseBox,
  slideStep,
  tilted,
  wayOut,
  type Box,
  type Way,
} from './box';
import {
  answerOf,
  bankFor,
  canRestart,
  canUndo,
  newTumbleBox,
  puzzleOf,
  restart,
  result,
  seatUp,
  tick,
  tiltBox,
  TUMBLE_BOX_RULES,
  undo,
  type TumbleBoxState,
} from './logic';

const TB = BALANCE.minigames.tumbleBox;
const BK = BALANCE.minigames.bank;
const [UP, RIGHT, DOWN, LEFT] = [0, 1, 2, 3] as const;

/** A box from its rows, and its tilts: `at` gives a mover's column and row. */
const boxOf = (...rows: string[]) => {
  const { room, box } = parseBox({ rows, moves: 0, answer: '' });
  const at = (b: Box | null, i: number) =>
    b && (b.at[i] === OUT ? 'out' : [b.at[i]! % room.n, Math.floor(b.at[i]! / room.n)]);
  return { room, box, at, tilt: (b: Box, way: Way) => tilted(room, b, way) };
};

const run = (s: TumbleBoxState, sec: number, dt = 1 / 60) => {
  for (let t = 0; t < sec - 1e-9; t += dt) s = tick(s, dt);
  return s;
};
const until = (s: TumbleBoxState, stop: (s: TumbleBoxState) => boolean, most = 300) => {
  for (let t = 0; t < most && !stop(s); t += 1 / 60) s = tick(s, 1 / 60);
  expect(stop(s)).toBe(true);
  return s;
};
const started = (tier: Tier = 1, order = ['a', 'b'], more = {}) =>
  until(newTumbleBox({ tier, ...more }, order, 5), (s) => canPlay(s) && s.clock < s.sec);
/** A game on this box, just started. */
const on = (rows: string[], more: Partial<TumbleBoxState> = {}): TumbleBoxState => {
  const { room, box } = parseBox({ rows, moves: 0, answer: '' });
  return {
    ...started(),
    room,
    box,
    was: box,
    outAt: room.kinds.filter((k) => k === 'hiker').map(() => null),
    fellAt: room.ledges.map(() => null),
    ...more,
  };
};

describe('sliding', () => {
  it('goes on till a wall, a square a step', () => {
    const { room, box, at, tilt } = boxOf('1...', '....', '..#.', 'H..o');
    expect(at(slideStep(room, box, RIGHT, []).box, 0)).toEqual([1, 0]);
    expect(at(tilt(box, RIGHT), 0)).toEqual([3, 0]);
    expect(at(tilt(box, DOWN), 0)).toEqual([0, 3]);
  });

  it('what’s nearest the side goes first, so a row stacks up in order', () => {
    const { box, at, tilt } = boxOf('1C.C.', '.....', '.....', '....H', 'o....');
    const right = tilt(box, RIGHT)!;
    expect([0, 1, 2].map((i) => at(right, i))).toEqual([
      [2, 0],
      [3, 0],
      [4, 0],
    ]);
    const left = tilt(right, LEFT)!;
    expect([0, 1, 2].map((i) => at(left, i))).toEqual([
      [0, 0],
      [1, 0],
      [2, 0],
    ]);
  });

  it('a tilt that moves nothing gives the same box', () => {
    const { box, tilt } = boxOf('1..', '...', 'oH.');
    expect(tilt(box, UP)).toBe(box);
    expect(tilt(box, LEFT)).toBe(box);
  });

  it('picks up acorns in passing, and only the hiker does', () => {
    const { box, tilt } = boxOf('1.o.', '....', 'C.o.', '...H');
    const b = tilt(box, RIGHT)!;
    expect(b.acorns).toEqual([false, true]);
  });

  it('the hatch only opens with every acorn, and a hiker drops through it as they pass over', () => {
    const { room, box, at, tilt } = boxOf('1..o', '.H..', '....', '...o');
    // Over the shut hatch: they slide on.
    const shut = boxOf('....', '1H..', '....', '...o');
    expect(shut.at(shut.tilt(shut.box, RIGHT), 0)).toEqual([3, 1]);
    let b = tilt(box, RIGHT)!;
    expect(isOpen(b)).toBe(false);
    b = tilt(b, DOWN)!;
    expect(isOpen(b)).toBe(true);
    b = tilt(b, LEFT)!;
    b = tilt(b, UP)!;
    // Column 0 misses it. From the row's end it's right in the way.
    expect(at(b, 0)).toEqual([0, 0]);
    const open: Box = { ...b, at: [1 * 4 + 3] };
    const through = tilt(open, LEFT)!;
    expect(at(through, 0)).toBe('out');
    expect(allOut(room, through)).toBe(true);
  });

  it('drops a hiker held on the shut hatch as someone else gets the last acorn', () => {
    const { box, at, tilt } = boxOf('H#..', '.2o.', '....', '...1');
    const b = tilt({ ...box, at: [0, 5] }, RIGHT)!;
    expect([at(b, 0), at(b, 1)]).toEqual(['out', [3, 1]]);
  });

  it('thorns start a hiker’s box over, and stop anything else', () => {
    const { box, at, tilt } = boxOf('1.x.', '....', 'C.x.', 'o..H');
    expect(tilt(box, RIGHT)).toBeNull();
    const crate = boxOf('1...', '....', 'C.x.', 'o..H');
    expect(crate.at(crate.tilt(crate.box, RIGHT), 1)).toEqual([1, 2]);
    expect(at(box, 0)).toEqual([0, 0]);
  });

  it('a ledge stops the first thing to slide into it, then crumbles away', () => {
    const { box, at, tilt } = boxOf('1..=.', '.....', '.....', '....H', 'o....');
    const b = tilt(box, RIGHT)!;
    expect(at(b, 0)).toEqual([2, 0]);
    expect(b.ledges).toEqual([false]);
    expect(at(tilt(b, RIGHT), 0)).toEqual([4, 0]);
  });

  it('a ledge right beside something gives way, and that counts as a tilt', () => {
    const { box, at, tilt } = boxOf('1=..', '....', '....', 'o..H');
    const b = tilt(box, RIGHT)!;
    expect(b).not.toBe(box);
    expect(at(b, 0)).toEqual([0, 0]);
    expect(b.ledges).toEqual([false]);
  });

  it('a bear catches a hiker from either side', () => {
    // The hiker slides into the bear, held by the wall.
    const into = boxOf('1..B', '....', '....', 'o..H');
    expect(into.tilt(into.box, RIGHT)).toBeNull();
    // The bear slides into the hiker, held by the wall.
    expect(into.tilt(into.box, LEFT)).toBeNull();
    // A crate between them keeps them apart.
    const apart = boxOf('1.CB', '....', '....', 'o..H');
    expect(apart.at(apart.tilt(apart.box, RIGHT), 0)).toEqual([1, 0]);
    expect(apart.at(apart.tilt(apart.box, LEFT), 2)).toEqual([2, 0]);
  });

  it('two hikers only block each other, and one who’s out blocks nothing', () => {
    const two = boxOf('12..', '....', '..H.', '...o');
    const right = two.tilt(two.box, RIGHT)!;
    expect([two.at(right, 0), two.at(right, 1)]).toEqual([
      [2, 0],
      [3, 0],
    ]);
    const gone: Box = { ...two.box, at: [0, OUT], acorns: [false] };
    expect(two.at(two.tilt(gone, RIGHT), 0)).toEqual([3, 0]);
  });
});

describe('a turn at the box', () => {
  it('takes a square every slideSec, and one tilt waits for the last', () => {
    let s = on(['1...', '....', '....', 'o..H']);
    s = tiltBox(s, RIGHT);
    expect(s.box.at).toEqual([1]);
    expect(s.did).toBe('r');
    s = tiltBox(s, DOWN);
    expect(s.queued).toBe(DOWN);
    s = run(s, TB.slideSec * 1.5);
    expect(s.box.at).toEqual([2]);
    s = until(s, (x) => !x.slide && x.queued === null);
    expect(s.did).toBe('rd');
    expect(s.box.at).toEqual([15]);
  });

  it('one that moves nothing isn’t counted', () => {
    const s = tiltBox(on(['1...', '....', '....', 'o..H']), UP);
    expect(s.did).toBe('');
    expect(s.before).toHaveLength(0);
    expect(s.lean?.way).toBe(UP);
  });

  it.each([
    ['thorns', ['1.x.', '....', '....', 'o..H']],
    ['bear', ['1..B', '....', '....', 'o..H']],
  ] as const)('%s: the box starts over, and the clock keeps going', (kind, rows) => {
    let s = on([...rows]);
    s = until(tiltBox(s, RIGHT), (x) => !!x.oops);
    expect(s.oops).toMatchObject({ kind, who: 0 });
    expect(tiltBox(s, DOWN)).toBe(s);
    expect(canUndo(s)).toBe(false);
    const { clock, undos, board } = s;
    s = run(s, TB.oopsSec + 0.05);
    expect(s.oops).toBeNull();
    // (It's the bank's box that comes back.)
    expect(s.box).toEqual(parseBox(puzzleOf(s)).box);
    expect(s).toMatchObject({ did: '', undos, board });
    expect(s.clock).toBeCloseTo(clock - TB.oopsSec - 0.05, 1);
  });

  it('UNDO takes back a tilt, as often as the tier says; RESTART is free', () => {
    let s = started(4);
    const first = s.box;
    const n = TB.tiers[4].undos;
    expect(s.undos).toBe(n);
    expect(canUndo(s)).toBe(false);
    const [a] = answerOf(puzzleOf(s)) as [Way];
    for (let k = 0; k < n; k++) {
      s = until(tiltBox(s, a), (x) => !x.slide);
      expect(s.box).not.toEqual(first);
      s = undo(s);
      expect(s.box).toEqual(first);
      expect(s.undos).toBe(n - 1 - k);
    }
    s = until(tiltBox(s, a), (x) => !x.slide);
    expect(canUndo(s)).toBe(false);
    expect(undo(s)).toBe(s);
    expect(canRestart(s)).toBe(true);
    s = restart(s);
    expect(s.box).toEqual(first);
    expect(s.undos).toBe(0);
    expect(canRestart(s)).toBe(false);
  });

  it('Prepare adds undos and seconds, to every hiker’s box', () => {
    const s = started(1, ['a', 'b'], { extraUndos: TB.moreUndos, extraSec: 15 });
    expect(s.undos).toBe(TB.tiers[1].undos + TB.moreUndos);
    expect(s.sec).toBe(TB.tiers[1].sec + 15);
  });

  it('plays to a pass: a new box for each hiker', () => {
    let s = started(3);
    const boards: number[] = [];
    for (let t = 0; !s.over && t < 400; t += 1 / 60) {
      if (s.board !== boards.at(-1)) boards.push(s.board);
      const way = tumbleBoxBot(s);
      if (way !== null) s = tiltBox(s, way);
      s = tick(s, 1 / 60);
    }
    expect(result(s).safe).toEqual(['a', 'b']);
    expect(new Set(boards).size).toBe(2);
  });

  it('plays to a fail: the answer plays, then it’s the next hiker’s box', () => {
    let s = until(started(2), (x) => x.done, 200);
    expect(solvedIt(s)).toBe(false);
    const { board } = s;
    s = until(s, (x) => !!x.answer);
    expect(tiltBox(s, UP)).toBe(s);
    s = until(s, (x) => x.answer?.until !== null, BK.answer.maxSec * 3);
    expect(s.board).toBe(board);
    expect(allOut(s.room, s.box)).toBe(true);
    s = until(s, (x) => x.board !== board);
    expect(s.turns.at).toBe(1);
    s = until(s, (x) => x.over, 200);
    expect(result(s).safe).toEqual([]);
  });

  it('survives JSON, and goes on the same', () => {
    let s = started(3);
    s = run(tiltBox(s, answerOf(puzzleOf(s))[0]!), 0.2);
    const copy = unpackGame<TumbleBoxState>(packGame(s));
    expect(copy).toEqual(s);
    expect(run(copy, 1)).toEqual(run(s, 1));
  });
});

describe('online: one box, and turns to tilt it', () => {
  const seats = { a: 0, b: 2, c: 2, d: 1 };
  const online = (tier: Tier = 1) => started(tier, ['a', 'b', 'c', 'd'], { seats });
  const act = (s: TumbleBoxState, way: Way, seat: number) =>
    TUMBLE_BOX_RULES.act(s, { k: 'tilt', way }, seat);

  it('has everyone’s hiker in it, from the bank for that many', () => {
    const s = online(3);
    expect(s.room.kinds.filter((k) => k === 'hiker')).toHaveLength(4);
    expect(bankFor(4)[3]).toContain(puzzleOf(s));
    for (const n of [1, 2, 3])
      expect(
        bankFor(n)[1][0]!
          .rows.join('')
          .replace(/[^1-4]/g, ''),
      ).toHaveLength(n);
  });

  it('goes round the players in line order, a tilt each', () => {
    let s = online();
    expect(s.seats).toEqual([0, 2, 1]);
    for (const [k, way] of answerOf(puzzleOf(s)).slice(0, 3).entries()) {
      const up = seatUp(s);
      expect(up).toBe([0, 2, 1][k]);
      for (const other of [0, 1, 2].filter((x) => x !== up)) expect(act(s, way, other)).toBe(s);
      s = until(act(s, way, up), (x) => !x.slide);
    }
  });

  it('a tilt that moves nothing, or one undone, is still their turn', () => {
    let s = online();
    const way = answerOf(puzzleOf(s))[0]!;
    s = until(act(s, way, 0), (x) => !x.slide);
    expect(seatUp(s)).toBe(2);
    s = act(s, way, 2);
    expect(seatUp(s)).toBe(2);
    s = TUMBLE_BOX_RULES.act(s, { k: 'undo' }, 1);
    expect(seatUp(s)).toBe(0);
  });

  it('is one result for everyone', () => {
    let s = online(2);
    const mem = {};
    while (!s.over) {
      for (const seat of [0, 1, 2]) {
        const a = tumbleBoxSeatBot(s, seat, mem);
        if (a) s = TUMBLE_BOX_RULES.act(s, a, seat);
      }
      s = tick(s, 1 / 60);
    }
    expect(result(s).safe).toEqual(['a', 'b', 'c', 'd']);
    s = until(online(2), (x) => x.over, 200);
    expect(result(s).safe).toEqual([]);
  });

  it('a player who’s gone: the bot finds the way from wherever the box is', () => {
    let s = online(3);
    const mem = {};
    // Someone's tilts that aren't the answer's, as long as they start nothing over.
    const [first] = answerOf(puzzleOf(s));
    const other = ([0, 1, 2, 3] as const).find((w) => {
      const to = tilted(s.room, s.box, w);
      return w !== first && to && to !== s.box && wayOut(s.room, to);
    });
    expect(other).toBeDefined();
    s = until(act(s, other!, 0), (x) => !x.slide);
    while (!s.done) {
      for (const seat of [0, 1, 2]) {
        const a = tumbleBoxSeatBot(s, seat, mem);
        if (a) s = TUMBLE_BOX_RULES.act(s, a, seat);
      }
      s = tick(s, 1 / 60);
    }
    expect(solvedIt(s)).toBe(true);
  });
});

describe('the bank', () => {
  const ALL = [1, 2, 3, 4].flatMap((hikers) =>
    TIERS.flatMap((tier) => bankFor(hikers)[tier].map((p, i) => ({ hikers, tier, i, p }))),
  );

  it('has [12] different boxes a tier, for 1 to 4 hikers', () => {
    for (const hikers of [1, 2, 3, 4])
      for (const tier of TIERS) expect(bankFor(hikers)[tier]).toHaveLength(BK.boards);
    expect(new Set(ALL.map((x) => x.p.rows.join())).size).toBe(ALL.length);
  });

  it('every box is the tier’s: its size, its pieces, and its number of tilts', () => {
    for (const { hikers, tier, p } of ALL) {
      const T = TB.tiers[tier];
      const { room } = parseBox(p);
      expect(p.rows).toHaveLength(T.size);
      for (const row of p.rows) expect(row).toHaveLength(T.size);
      expect(room.acorns).toHaveLength(T.acorns);
      const count = (kind: string) => room.kinds.filter((k) => k === kind).length;
      expect(count('hiker')).toBe(hikers);
      expect(count('bear')).toBe(T.bears);
      const ranges: readonly (readonly [number, readonly number[]])[] = [
        [room.walls.length, T.walls],
        [room.thorns.length, T.thorns],
        [count('crate'), T.crates],
        [room.ledges.length, T.ledges],
        [p.moves, T.moves],
      ];
      for (const [n, [lo = 0, hi = 0]] of ranges) {
        expect(n).toBeGreaterThanOrEqual(lo);
        expect(n).toBeLessThanOrEqual(hi);
      }
      expect(p.answer).toHaveLength(p.moves);
    }
  });

  it('every answer gets everyone out, on its last tilt and not before', () => {
    for (const { p } of ALL) {
      const { room, box } = parseBox(p);
      let b: Box = box;
      for (const way of answerOf(p)) {
        expect(allOut(room, b)).toBe(false);
        const next = tilted(room, b, way);
        expect(next).not.toBeNull();
        expect(next).not.toBe(b);
        b = next!;
      }
      expect(allOut(room, b)).toBe(true);
    }
  });

  it('no box has a quicker way out', () => {
    // A few a tier; all of them with SLOW_TESTS=1.
    for (const { tier, i, p } of ALL) {
      if (!SLOW && (tier > 3 || i % 4)) continue;
      const { room, box } = parseBox(p);
      expect(wayOut(room, box, 1e6)).toHaveLength(p.moves);
    }
  }, 240_000);

  it('needs what the tier brings: thorns and bears cost a longer way, crates and ledges change it', () => {
    for (const { tier, i, p } of ALL) {
      if (tier === 1 || (!SLOW && (tier > 3 || i % 6))) continue;
      const { room, box } = parseBox(p);
      const quickest = (r: Partial<typeof room>, b: Partial<Box> = {}) =>
        wayOut({ ...room, ...r }, { ...box, ...b }, 1e6)?.length ?? Infinity;
      if (room.thorns.length) expect(quickest({ thorns: [] })).toBeLessThan(p.moves);
      if (room.ledges.length) {
        const none = { ledges: [] };
        expect(quickest(none, none)).not.toBe(p.moves);
        expect(quickest({ walls: [...room.walls, ...room.ledges] })).not.toBe(p.moves);
      }
      room.kinds.forEach((kind, k) => {
        if (kind === 'hiker') return;
        const n = quickest(
          { kinds: room.kinds.filter((_, x) => x !== k) },
          { at: box.at.filter((_, x) => x !== k) },
        );
        if (kind === 'bear') expect(n).toBeLessThan(p.moves);
        else expect(n).not.toBe(p.moves);
      });
    }
  }, 240_000);

  it('the bot gets every hiker out in time, at every tier', () => {
    for (const tier of TIERS) {
      const order = bankFor(1)[tier].map((_, i) => `h${i}`);
      let s = newTumbleBox({ tier }, order, 11);
      let least = 1;
      while (!s.over) {
        const way = tumbleBoxBot(s);
        if (way !== null) s = tiltBox(s, way);
        const was = s;
        s = tick(s, 1 / 60);
        if (s.done && !was.done) least = Math.min(least, s.clock / s.sec);
      }
      expect(result(s).safe).toEqual(order);
      expect(least).toBeGreaterThan(0.3);
    }
  });
});
