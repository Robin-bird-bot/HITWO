/** Water Filter (98-new-games.md, sections 4, 8 and 12): pouring, the filter, who passes, online, and the bank. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { canPlay, solvedIt } from '../bank/run';
import { packGame, unpackGame } from '../shared';
import { TIERS, type Tier } from '../types';
import { waterFilterBot } from './bot';
import {
  answerOf,
  bankFor,
  canUndo,
  clickCan,
  colorsFor,
  doneIds,
  isDone,
  newWaterFilter,
  onTable,
  pourSize,
  puzzleOf,
  restart,
  result,
  tick,
  undo,
  WATER_FILTER_RULES,
  waterSec,
  type Can,
  type WaterFilterState,
} from './logic';

const WF = BALANCE.minigames.waterFilter;
const BK = BALANCE.minigames.bank;

const run = (s: WaterFilterState, sec: number) => {
  for (let t = 0; t < sec - 1e-9; t += 1 / 60) s = tick(s, 1 / 60);
  return s;
};
const until = (s: WaterFilterState, stop: (s: WaterFilterState) => boolean, most = 300) => {
  for (let t = 0; t < most && !stop(s); t += 1 / 60) s = tick(s, 1 / 60);
  expect(stop(s)).toBe(true);
  return s;
};
const ABC = ['a', 'b', 'c'];
const started = (tier: Tier = 1, order = ABC, more = {}) =>
  until(newWaterFilter({ tier, ...more }, order, 5), (s) => canPlay(s) && s.clock < s.sec);
/** A table: the hikers' canteens, then spares (`_`) and the filter (`~`). */
const cansOf = (holds: number, ...waters: string[]): Can[] =>
  waters.map((w) =>
    w.startsWith('~')
      ? { kind: 'filter', holds: 1, water: w.slice(1) }
      : w.startsWith('_')
        ? { kind: 'spare', holds, water: w.slice(1) }
        : { kind: 'hiker', holds, water: w },
  );
const on = (cans: Can[], more: Partial<WaterFilterState> = {}): WaterFilterState => ({
  ...started(),
  cans,
  ...more,
});
const pourOver = (s: WaterFilterState, from: number, to: number, seat = 0) =>
  clickCan(clickCan(s, from, seat), to, seat);
const waters = (s: WaterFilterState) => s.cans.map((c) => c.water);

describe('pouring', () => {
  it('a run of the same water pours together, as many layers as fit', () => {
    const s = on(cansOf(4, 'abbb', 'aab', '_', '_b'));
    expect(pourSize(s.cans, 0, 1)).toBe(1);
    expect(pourSize(s.cans, 0, 2)).toBe(3);
    expect(waters(pourOver(s, 0, 1))).toEqual(['abb', 'aabb', '', 'b']);
    expect(waters(pourOver(s, 0, 3))).toEqual(['a', 'aab', '', 'bbbb']);
  });

  it('never onto different water, into a full canteen, or into itself', () => {
    const s = on(cansOf(3, 'ab', 'bba', 'c', '_'));
    expect(pourSize(s.cans, 0, 1)).toBe(0);
    expect(pourSize(s.cans, 0, 2)).toBe(0);
    expect(pourSize(s.cans, 0, 0)).toBe(0);
    expect(pourSize(s.cans, 3, 0)).toBe(0);
    const refused = pourOver(s, 0, 2);
    expect(waters(refused)).toEqual(waters(s));
    // It clinks, and the canteen goes back down.
    expect(refused.clink).toMatchObject({ can: 2 });
    expect(refused.hands).toEqual({});
    expect(refused.did).toEqual([]);
  });

  it('muddy water goes one layer at a time, only into the filter or an empty spare', () => {
    const cans = cansOf(4, 'aBB', '', '_', '_c', '~');
    expect(pourSize(cans, 0, 1)).toBe(0);
    expect(pourSize(cans, 0, 2)).toBe(1);
    expect(pourSize(cans, 0, 3)).toBe(0);
    expect(pourSize(cans, 0, 4)).toBe(1);
    expect(pourSize(cansOf(4, 'aB', '_', '~c'), 0, 2)).toBe(0);
    // Still muddy in the spare, and nothing goes on top of it.
    const s = pourOver(on(cans), 0, 2);
    expect(waters(s)[2]).toBe('B');
    expect(pourSize(s.cans, 3, 2)).toBe(0);
    expect(pourSize(cansOf(4, 'b', '_B'), 0, 1)).toBe(0);
  });

  it('the filter shows whose it is, and pours out like any other; clean water can wait there too', () => {
    let s = pourOver(on(cansOf(4, 'aB', 'bb', '_', '~')), 0, 3);
    expect(waters(s)[3]).toBe('b');
    s = pourOver(s, 3, 1);
    expect(waters(s)).toEqual(['a', 'bbb', '', '']);
    expect(pourSize(cansOf(4, 'abb', 'b', '~'), 0, 2)).toBe(1);
  });

  it('a click lifts a canteen, another puts it down, and an empty one only clinks', () => {
    const s = on(cansOf(3, 'ab', 'b', '_'));
    const up = clickCan(s, 0);
    expect(up.hands[0]).toMatchObject({ id: 0 });
    expect(clickCan(up, 0).hands).toEqual({});
    expect(clickCan(s, 2)).toMatchObject({ hands: {}, clink: { can: 2 } });
  });

  it('takes [0.6] s, and a click on it cuts that short', () => {
    let s = pourOver(on(cansOf(3, 'ab', 'b', '_')), 0, 1);
    expect(s.pours).toHaveLength(1);
    expect(run(s, WF.pourSec - 0.05).pours).toHaveLength(1);
    expect(run(s, WF.pourSec + 0.05).pours).toHaveLength(0);
    s = clickCan(s, 1);
    expect(s.pours).toHaveLength(0);
    expect(s.hands[0]).toMatchObject({ id: 1 });
  });

  it('UNDO puts it back just as it was, mud too, and RESTART starts the table over', () => {
    const s = started(3);
    const before = waters(s);
    const [from, to] = answerOf(puzzleOf(s))[0]!;
    expect(canUndo(s)).toBe(false);
    let t = pourOver(s, from, to);
    expect(waters(t)).not.toEqual(before);
    expect(waters(undo(t))).toEqual(before);
    expect(undo(undo(t)).did).toEqual([]);
    for (const [a, b] of answerOf(puzzleOf(s)).slice(1, 6)) t = pourOver(t, a, b);
    expect(waters(restart(t))).toEqual(before);
    let muddyOne = pourOver(on(cansOf(4, 'aB', '~')), 0, 1);
    muddyOne = undo(muddyOne);
    expect(waters(muddyOne)).toEqual(['aB', '']);
  });
});

describe('who passes', () => {
  it('a canteen’s done when it’s full of its own water, with no mud', () => {
    const can = (water: string): Can => ({ kind: 'hiker', holds: 3, water });
    expect(isDone(can('bbb'), 1)).toBe(true);
    expect(isDone(can('bb'), 1)).toBe(false);
    expect(isDone(can('bbB'), 1)).toBe(false);
    expect(isDone(can('bbb'), 0)).toBe(false);
  });

  it('everyone, as soon as every hiker’s canteen is done, whatever the creek’s is', () => {
    let s = on([
      { kind: 'hiker', holds: 3, water: 'aa' },
      { kind: 'hiker', holds: 3, water: 'bbb' },
      { kind: 'creek', holds: 3, water: 'cca' },
      { kind: 'spare', holds: 3, water: 'c' },
    ]);
    s = { ...s, turns: { ...s.turns, order: ['a', 'b'] } };
    s = pourOver(s, 2, 0);
    s = until(s, (x) => x.done, 2);
    expect(solvedIt(s)).toBe(true);
    s = until(s, (x) => x.over, 5);
    expect(result(s).safe).toEqual(['a', 'b']);
  });

  it('out of time, only the ones whose canteens are done', () => {
    let s = started(1);
    // Two pours from the end of its answer, say: some are done already.
    const pours = answerOf(puzzleOf(s));
    for (const [a, b] of pours.slice(0, -1)) s = pourOver(s, a, b);
    const done = doneIds(s);
    expect(done.length).toBeGreaterThan(0);
    expect(done.length).toBeLessThan(3);
    s = until(s, (x) => x.done, 100);
    expect(solvedIt(s)).toBe(false);
    s = until(s, (x) => x.answer?.until != null, 20);
    expect(doneIds(s)).toEqual(ABC);
    s = until(s, (x) => x.over, 5);
    expect(result(s).safe).toEqual(done);
  });

  it('plays to a fail by itself, and then the answer', () => {
    const s = until(started(4, ['a', 'b', 'c', 'd']), (x) => x.over, 200);
    expect(result(s).safe).toEqual([]);
  });

  it('creek canteens make up the tier’s colors, and more hikers mean more time', () => {
    const s = started(3, ['a', 'b']);
    expect(s.cans.map((c) => c.kind)).toEqual([
      'hiker',
      'hiker',
      'creek',
      'creek',
      'spare',
      'spare',
      'filter',
    ]);
    expect(colorsFor(1, 4)).toBe(4);
    expect(colorsFor(1, 2, 6)).toBe(6);
    expect(colorsFor(5, 4)).toBe(5);
    expect(waterSec(1, 4)).toBe(WF.tiers[1].sec + WF.colorSec);
  });

  it('Prepare’s spare stands with the others, left of the filter', () => {
    const s = started(4, ABC, { extraSpares: 1, extraSec: 15 });
    expect(s.sec).toBe(WF.tiers[4].sec + 15);
    const kinds = onTable(s).map((i) => s.cans[i]!.kind);
    expect(kinds.slice(-3)).toEqual(['spare', 'spare', 'filter']);
    // The answer still works with it there.
    let t = s;
    for (const [a, b] of answerOf(puzzleOf(s))) t = pourOver(t, a, b);
    expect(doneIds(t)).toEqual(ABC);
  });
});

describe('online: one table', () => {
  const act = WATER_FILTER_RULES.act;
  it('a lifted canteen is the lifter’s until they pour or put it down', () => {
    const s = on(cansOf(3, 'ab', 'b', '_', '_'));
    const up = act(s, { k: 'can', can: 0 }, 1);
    expect(act(up, { k: 'can', can: 0 }, 0)).toBe(up);
    // Nor can anyone pour into it.
    const both = act(up, { k: 'can', can: 1 }, 0);
    expect(both.hands).toMatchObject({ 0: { id: 1 }, 1: { id: 0 } });
    expect(act(both, { k: 'can', can: 0 }, 0)).toBe(both);
    const down = act(both, { k: 'down' }, 1);
    expect(down.hands).toEqual({ 0: both.hands[0] });
    expect(waters(act(down, { k: 'can', can: 2 }, 0))).toEqual(['ab', '', 'b', '']);
  });

  it('one held up for [8] s goes back down', () => {
    let s = WATER_FILTER_RULES.act(on(cansOf(3, 'ab', 'b', '_')), { k: 'can', can: 0 }, 1);
    for (let t = 0; t < WF.holdSec + 0.1; t += 1 / 60) s = WATER_FILTER_RULES.step(s, 1 / 60);
    expect(s.hands).toEqual({});
  });

  it('survives JSON, and goes on the same', () => {
    const s = started(5, ['a', 'b', 'c', 'd']);
    const t = run(pourOver(s, ...answerOf(puzzleOf(s))[0]!), 0.2);
    const copy = unpackGame<WaterFilterState>(packGame(t));
    expect(copy).toEqual(t);
    expect(run(copy, 1)).toEqual(run(t, 1));
  });
});

describe('the bank', () => {
  const ALL = TIERS.flatMap((tier) =>
    Array.from({ length: WF.mostColors - WF.tiers[tier].colors + 1 }, (_, i) => ({
      tier,
      colors: WF.tiers[tier].colors + i,
    })),
  );

  it.each(ALL)('tier $tier, $colors colors: [12] tables, each sorted by its answer', (x) => {
    const T = WF.tiers[x.tier];
    const bank = bankFor(x.tier, x.colors);
    expect(bank).toHaveLength(BK.boards);
    expect(new Set(bank.map((p) => p.cans.join())).size).toBe(BK.boards);
    bank.forEach((p, board) => {
      const all = p.cans.join('');
      // Every layer of every color's there, and the tier's muddy ones.
      expect([...all.toLowerCase()].sort().join('')).toBe(
        Array.from({ length: x.colors }, (_, c) =>
          String.fromCharCode(97 + c).repeat(T.layers),
        ).join(''),
      );
      expect(all.replace(/[a-z]/g, '')).toHaveLength(T.muddy);
      const more = (x.colors - T.colors) * T.movesPerColor;
      expect(p.moves).toBeGreaterThanOrEqual(T.moves[0]! + more);
      expect(p.moves).toBeLessThanOrEqual(T.moves[1]! + more);
      const pours = answerOf(p);
      expect(pours).toHaveLength(p.moves);

      const order = Array.from({ length: Math.min(4, x.colors) }, (_, i) => `h${i}`);
      let s = started(x.tier, order, { colors: x.colors });
      // This table, rather than the one that was dealt.
      s = {
        ...s,
        board,
        cans: s.cans.map((c, i) => (i < x.colors ? { ...c, water: p.cans[i]! } : c)),
      };
      const filter = s.cans.findIndex((c) => c.kind === 'filter');
      for (const [a, b] of pours) {
        expect(pourSize(s.cans, a, b)).toBeGreaterThan(0);
        s = pourOver(s, a, b);
      }
      expect(s.cans.every((c, i) => i >= x.colors || isDone(c, i))).toBe(true);
      // Tier III on: the filter's part of it, for every muddy layer.
      if (T.filter)
        expect(pours.filter(([, b]) => b === filter).length).toBeGreaterThanOrEqual(T.muddy);
    });
  });

  it('the bot sorts it in time, at every tier', () => {
    for (const { tier, colors } of ALL)
      for (let seed = 1; seed <= 6; seed++) {
        const order = Array.from({ length: Math.min(4, colors) }, (_, i) => `h${i}`);
        let s = newWaterFilter({ tier, colors }, order, seed);
        while (!s.over) {
          const can = waterFilterBot(s);
          if (can !== null) s = clickCan(s, can);
          if (s.done && !s.answer) expect(s.clock / s.sec).toBeGreaterThan(0.3);
          s = tick(s, 1 / 60);
        }
        expect(result(s).safe).toEqual(order);
      }
  });
});
