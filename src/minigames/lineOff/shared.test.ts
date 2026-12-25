/** Line-Off with a line per player (docs/design/88-minigames-online.md, section 2). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import { TIERS } from '../types';
import { lineOffBot } from './bot';
import {
  boardOf,
  LINE_OFF_RULES,
  newLineOff,
  passed,
  result,
  viewOf,
  type Cell,
  type LineOffState,
} from './logic';

const LO = BALANCE.minigames.lineOff;
const ONLINE = BALANCE.online.minigames;
const SEATS = { ana: 0, bo: 0, cy: 1, di: 2 };
const game = (tier: 1 | 2 | 3 | 4 | 5 = 2, seats: Record<string, number> = SEATS, seed = 4) =>
  newLineOff({ tier, seats }, Object.keys(seats), seed);
const step = (s: LineOffState, n: number) => {
  let out = s;
  for (let k = 0; k < n; k++) out = LINE_OFF_RULES.step(out, LINE_OFF_RULES.sec);
  return out;
};
/** A player's line put somewhere, head first. */
const put = (
  s: LineOffState,
  seat: number,
  cells: Cell[],
  dir: 'left' | 'right' | 'up' | 'down',
): LineOffState => ({
  ...s,
  players: {
    ...s.players,
    [seat]: { ...s.players![seat]!, line: { ...s.players![seat]!.line, cells, dir } },
  },
});

describe('Line-Off together', () => {
  it('a line each of their own hikers, all as long as the ants’, on a bigger board', () => {
    const s = game();
    const { cols, rows, cell } = boardOf(s);
    const more = (cols * rows) / (LO.cols * LO.rows) - 1;
    expect(more).toBeCloseTo(ONLINE.biggerBoard, 1);
    expect(cols * cell).toBeLessThanOrEqual(LO.cols * LO.cell);
    expect(rows * cell).toBeLessThanOrEqual(LO.rows * LO.cell);
    const lines = Object.values(s.players!);
    expect(lines.map((p) => p.order)).toEqual([['ana', 'bo'], ['cy'], ['di']]);
    for (const p of lines) expect(p.line.cells).toHaveLength(s.ants.cells.length);
    expect(new Set(lines.map((p) => p.line.cells[0]![1])).size).toBe(3);
    expect(s.food).toHaveLength(LO.food + 2 * ONLINE.lineOff.moreFood);
  });

  it('no rock or stick is in the way of where anyone starts, and they still fit', () => {
    for (const tier of TIERS)
      for (const n of [2, 3, 4])
        for (let seed = 0; seed < 12; seed++) {
          const seats = Object.fromEntries(['a', 'b', 'c', 'd'].map((id, k) => [id, k % n]));
          const s = game(tier, seats, seed);
          const rows = Object.values(s.players!).map((p) => p.line.cells[0]![1]);
          const cells = s.obstacles.flatMap((o) => o.cells);
          for (const c of cells) expect(rows).not.toContain(c[1]);
          expect(s.obstacles).toHaveLength(2 * LO.tiers[tier].obstacles);
        }
  });

  it('only a player’s own turns steer their line; one with no hikers steers nobody’s', () => {
    const t = sharedTable(game(), LINE_OFF_RULES, [0, 5, 9, 3]);
    t.act(1, { turn: 'up' });
    t.act(3, { turn: 'down' });
    t.run(60);
    for (const sim of t.sims) {
      const at = (seat: number) => viewOf(sim.now(), seat).party.dir;
      expect([at(0), at(1), at(2)]).toEqual(['right', 'up', 'right']);
    }
  });

  it('first come has the food, on their own line', () => {
    let s = put(
      game(),
      0,
      [
        [10, 6],
        [9, 6],
        [8, 6],
        [7, 6],
      ],
      'right',
    );
    s = put(
      s,
      1,
      [
        [13, 6],
        [14, 6],
        [15, 6],
        [16, 6],
      ],
      'left',
    );
    // One step from the first player, two from the second.
    s = step({ ...s, food: [[11, 6]], sugar: [], nextSugar: 99 }, 24);
    expect(viewOf(s, 0).party.eaten).toBe(1);
    expect(viewOf(s, 1).party.eaten).toBe(0);
    expect(s.food).toHaveLength(1);
    expect(s.events.find((e) => e.kind === 'eat')).toMatchObject({ who: 'party', seat: 0 });
  });

  it('another player’s line is as solid as the ants’', () => {
    let s = put(
      game(),
      0,
      [
        [10, 6],
        [9, 6],
        [8, 6],
        [7, 6],
        [6, 6],
        [5, 6],
      ],
      'right',
    );
    s = put(
      s,
      1,
      [
        [11, 8],
        [11, 7],
        [11, 6],
        [11, 5],
        [11, 4],
        [11, 3],
      ],
      'down',
    );
    s = step({ ...s, food: [], sugar: [], nextSugar: 99 }, 24);
    expect(s.events.map((e) => [e.kind, e.seat])).toEqual([['crash', 0]]);
    expect(viewOf(s, 0).party.cells).toHaveLength(6 - LO.crash.lose);
    expect(viewOf(s, 1).party.cells).toHaveLength(6);
  });

  it('each player passes with a line longer than the ants’', () => {
    const s0 = game();
    let s = put(s0, 1, [...s0.players![1]!.line.cells, [1, 1], [1, 2], [1, 3]], 'right');
    s = step({ ...s, left: LINE_OFF_RULES.sec / 2 }, 1);
    expect(s.over).toBe(true);
    expect(['ana', 'bo', 'cy', 'di'].map((id) => passed(s, id))).toEqual([
      false,
      false,
      true,
      false,
    ]);
    expect(Object.keys(result(s).pays!)).toEqual(['ana', 'bo', 'di']);
  });

  it.each([2, 5] as const)('Tier %i: bots play it to the end, the same everywhere', (tier) => {
    const ends = playShared(
      game(tier),
      LINE_OFF_RULES,
      (s, seat, mem, rng, time) => {
        const d = lineOffBot(viewOf(s, seat), mem, rng, time);
        return d ? { turn: d } : null;
      },
      { sec: 65 },
    );
    expect(ends[0]!.over).toBe(true);
    for (const e of ends) expect(e).toEqual(ends[0]);
    expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    for (const p of Object.values(ends[0]!.players!)) expect(p.line.eaten).toBeGreaterThan(0);
  });
});
