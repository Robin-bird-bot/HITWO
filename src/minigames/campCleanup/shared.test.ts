/** Camp Cleanup with a line per player (docs/design/88-minigames-online.md, section 2). */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import { TIERS, type Tier } from '../types';
import { campCleanupBot } from './bot';
import {
  CAMP_CLEANUP_RULES,
  cellsOf,
  hasEnough,
  newCampCleanup,
  quotaOf,
  result,
  teamBags,
  viewOf,
  viewWith,
  type CampCleanupState,
  type CampLine,
  type Segment,
} from './logic';

const C = BALANCE.minigames.campCleanup;
const SEATS = { ana: 0, bo: 0, cy: 1, di: 2 };
const ORDER = Object.keys(SEATS);
const game = (tier: Tier = 1, seats: Record<string, number> = SEATS, seed = 4) =>
  newCampCleanup({ tier, seats }, Object.keys(seats), seed);
const step = (s: CampCleanupState, sec: number) => {
  let out = s;
  for (let k = 0; k < Math.round(sec / CAMP_CLEANUP_RULES.sec); k++)
    out = CAMP_CLEANUP_RULES.step(out, CAMP_CLEANUP_RULES.sec);
  return out;
};
const withLine = (
  s: CampCleanupState,
  seat: number,
  line: Partial<CampLine>,
): CampCleanupState => ({
  ...s,
  lines: { ...s.lines, [seat]: { ...s.lines![seat]!, ...line } },
});
/** A hiker and their bags in a row, head at (x, y), heading right. */
const row = (owner: string, bags: number, x: number, y: number): Segment[] =>
  Array.from({ length: bags + 1 }, (_, k) => ({
    x: x - k,
    y,
    kind: k ? ('bag' as const) : ('hiker' as const),
    owner,
  }));

describe('Camp Cleanup together', () => {
  it('a line each of their own hikers, on rows of their own, on a bigger board', () => {
    const s = game();
    const t = C.tiers[1];
    expect((s.cols * s.rows) / (t.cols * t.rows) - 1).toBeCloseTo(
      BALANCE.online.minigames.biggerBoard,
      1,
    );
    expect(s.cols * s.cell!).toBeLessThanOrEqual(C.cols * C.cell);
    expect(s.rows * s.cell!).toBeLessThanOrEqual(C.rows * C.cell);
    const lines = Object.values(s.lines!);
    expect(lines.map((l) => l.snake.map((g) => g.owner))).toEqual([['ana', 'bo'], ['cy'], ['di']]);
    expect(new Set(lines.map((l) => l.snake[0]!.y)).size).toBe(3);
    // Still one piece of trash for each hiker, away from every head.
    expect(s.trash.map((x) => x.owner)).toEqual(ORDER);
    for (const x of s.trash)
      for (const l of lines)
        expect(
          Math.abs(x.x - l.snake[0]!.x) + Math.abs(x.y - l.snake[0]!.y),
        ).toBeGreaterThanOrEqual(C.trashAway);
  });

  it('every tier fits at a size that’s easy to see, with obstacles off the start rows', () => {
    for (const tier of TIERS)
      for (const n of [2, 3, 4])
        for (let seed = 0; seed < 6; seed++) {
          const seats = Object.fromEntries(['a', 'b', 'c', 'd'].map((id, k) => [id, k % n]));
          const s = game(tier, seats, seed);
          expect(s.cell).toBeGreaterThanOrEqual(10.5);
          const rows = Object.values(s.lines!).map((l) => l.snake[0]!.y);
          for (const c of s.obstacles.flatMap(cellsOf)) expect(rows).not.toContain(c.y);
          // Most of the tier's obstacles find a place.
          expect(s.obstacles.length).toBeGreaterThanOrEqual(
            Math.floor(C.tiers[tier].obstacles / 2),
          );
        }
  });

  it('only a player’s own turns steer their line; one with no hikers steers nobody’s', () => {
    const t = sharedTable(game(), CAMP_CLEANUP_RULES, [0, 5, 9, 3]);
    t.act(1, { turn: 'up' });
    t.act(3, { turn: 'down' });
    t.run(60);
    for (const sim of t.sims)
      expect([0, 1, 2].map((seat) => viewOf(sim.now(), seat).dir)).toEqual([
        'right',
        'up',
        'right',
      ]);
  });

  it('first come has the bag, whoever’s color it is, and it counts for them', () => {
    let s = withLine(game(), 0, { snake: row('ana', 0, 4, 2) });
    s = withLine(s, 1, { snake: row('cy', 0, 3, 2) });
    // The second player's piece, one step from the first player.
    s = { ...s, trash: [{ owner: 'cy', kind: 'can', x: 5, y: 2 }] };
    s = step(s, s.stepSec * 2.5);
    expect(teamBags(viewOf(s, 0), 'ana')).toBe(1);
    expect(teamBags(viewOf(s, 1), 'cy')).toBe(0);
    // Its owner has a new one out.
    expect(s.trash.map((x) => x.owner)).toEqual(['cy']);
  });

  it('lines pass through each other, but not themselves or a wall', () => {
    let s = withLine(game(), 0, { snake: row('ana', 4, 8, 5) });
    s = withLine(s, 1, {
      snake: row('cy', 3, 10, 5).map((g, k) => ({ ...g, x: 10, y: 5 - k })),
      dir: 'down',
    });
    s = withLine(s, 2, { snake: row('di', 3, s.cols - 1, 1) });
    s = step({ ...s, trash: [] }, s.stepSec * 3.5);
    expect(viewOf(s, 0).phase).toBe('run');
    expect(viewOf(s, 0).snake[0]!.x).toBeGreaterThan(10);
    expect(viewOf(s, 1).phase).toBe('run');
    expect(viewOf(s, 2).lastCrash).toBeDefined();
    expect(viewOf(s, 0).lastCrash).toBeUndefined();
  });

  it('a player’s hikers count together; the countdown waits for every player', () => {
    let s = game();
    const q = s.quota;
    expect(quotaOf(viewOf(s, 0), 'bo')).toBe(2 * q);
    s = { ...s, trash: [] };
    s = withLine(s, 0, { snake: [...row('ana', 2 * q, 12, 2)] });
    s = withLine(s, 1, { snake: row('cy', q, 12, 5) });
    s = step(s, 0.1);
    expect(s.countdown).toBeNull();
    expect(ORDER.map((id) => hasEnough(viewWith(s, id), id))).toEqual([true, true, true, false]);
    expect(Object.keys(result(s).pays!)).toEqual(['di']);
    s = step(withLine(s, 2, { snake: row('di', q, 12, 9) }), 0.1);
    expect(s.countdown).toBeGreaterThan(0);
  });

  it.each([1, 5] as const)('Tier %i: bots play it to the end, the same everywhere', (tier) => {
    const ends = playShared(
      game(tier),
      CAMP_CLEANUP_RULES,
      (s, seat, mem, rng) => {
        const d = campCleanupBot(viewOf(s, seat), mem, rng);
        return d ? { turn: d } : null;
      },
      { sec: 60 },
    );
    expect(ends[0]!.over).toBe(true);
    for (const e of ends) expect(e).toEqual(ends[0]);
    expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    const bags = ORDER.reduce((n, id) => n + teamBags(viewWith(ends[0]!, id), id), 0);
    expect(bags).toBeGreaterThan(0);
  });
});
