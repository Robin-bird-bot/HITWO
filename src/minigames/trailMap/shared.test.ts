/** Trail Map drawn in turns by everyone (docs/design/88-minigames-online.md, section 6). */
import { describe, expect, it } from 'vitest';
import { playShared, sharedTable } from '../../test/sharedTable';
import { packGame, unpackGame } from '../shared';
import type { Tier } from '../types';
import { trailMapBot } from './bot';
import {
  canTurn,
  lighting,
  newTrailMap,
  result,
  solved,
  trailOrder,
  TRAIL_MAP_RULES as RULES,
  turn,
  upNow,
  type Tile,
  type TrailMapState,
} from './logic';

/** Ana and Cy are player 1's, Bo is player 2's. */
const SEATS = { ana: 0, cy: 0, bo: 1 };
const ORDER = ['ana', 'cy', 'bo'];
const game = (seed = 3, tier: Tier = 2) => newTrailMap({ tier, seats: SEATS }, ORDER, seed);
const free = (s: TrailMapState) => s.tiles.findIndex((t) => !t.locked);
/** Turns every tile of these cells right, as whoever's up. */
function solve(s0: TrailMapState, cells: readonly number[]): TrailMapState {
  let s = s0;
  for (const cell of cells) {
    for (let k = 0; k < 3 && !s.over && !solved(s.tiles[cell]!); k++)
      s = RULES.act(s, { cell, dir: 1 }, s.online!.seats[upNow(s)!]!);
  }
  return s;
}

describe('Trail Map together', () => {
  it('only the player of the hiker who’s up turns tiles, and everyone sees them turn', () => {
    const t = sharedTable(game(), RULES, [0, 1, 2]);
    t.run(1);
    const s0 = t.sims[0]!.now();
    const cell = free(s0);
    expect(upNow(s0)).toBe('ana');
    expect([0, 1, 2].map((seat) => canTurn(s0, seat))).toEqual([true, false, false]);
    t.act(1, { cell, dir: 1 });
    t.run(4);
    expect(t.sims[1]!.now().tiles[cell]).toEqual(s0.tiles[cell]);
    t.act(0, { cell, dir: -1 });
    t.run(4);
    for (const sim of t.sims) {
      expect(sim.now().tiles[cell]!.turn).toBe((s0.tiles[cell]!.turn + 3) % 4);
      expect(sim.now()).toEqual(t.sims[0]!.now());
    }
  });

  it('turns go round the players, each until every trail so far is connected', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let s = game(seed);
      expect(s.online!.turns).toEqual(['ana', 'bo', 'cy']);
      const asMade = (t: Tile): Tile => (solved(t) ? t : asMade({ ...t, turn: (t.turn + 1) % 4 }));
      const right = { ...s, tiles: s.tiles.map(asMade) };
      let last = 0;
      for (const id of s.online!.turns) {
        if (s.over) break;
        s = solve(s, trailOrder(right, id));
        if (s.over) break;
        const { connected } = lighting(s);
        // Everyone before the one who's up is connected, and the turn never goes back.
        for (const done of s.online!.turns.slice(0, s.online!.up))
          expect(connected.has(done)).toBe(true);
        expect(s.online!.up).toBeGreaterThanOrEqual(last);
        last = s.online!.up;
      }
      // The last one has the rest of it (the signs).
      s = solve(
        s,
        s.tiles.map((_, k) => k),
      );
      expect(s.over).toBe(true);
      expect(result(s).safe).toEqual(ORDER);
    }
  });

  it('the clock is everyone’s, and running out fails them all', () => {
    let s = game();
    expect(s.online!.timeLeft).toBe(s.timeSec);
    s = RULES.step(s, 1);
    expect(s.online!.timeLeft).toBe(s.timeSec! - 1);
    s = RULES.step(s, 1000);
    expect(s.over).toBe(true);
    expect(result(s).safe).toEqual([]);
    expect(RULES.step(s, 1)).toBe(s);
    const off = newTrailMap({ tier: 1, time: 'off', seats: SEATS }, ORDER, 3);
    expect(RULES.step(off, 1000)).toBe(off);
  });

  it('one device has no turns, and the same board', () => {
    const s = newTrailMap({ tier: 2 }, ORDER, 3);
    expect('online' in s).toBe(false);
    expect(s.tiles).toEqual(game().tiles);
    const cell = free(s);
    expect(canTurn(s, 0)).toBe(true);
    expect(RULES.act(s, { cell, dir: 1 }, 0)).toEqual(turn(s, cell, 1));
  });

  it('ends the same on three devices, and can be sent', () => {
    for (const tier of [1, 3, 5] as const) {
      const start = newTrailMap(
        { tier, seats: { ana: 0, bo: 1, cy: 2 } },
        ['ana', 'bo', 'cy'],
        tier,
      );
      const ends = playShared(start, RULES, trailMapBot, {
        trips: [0, 1, 1],
        every: 1,
        sec: 300,
        seed: tier,
      });
      expect(ends[0]!.over).toBe(true);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(result(ends[0]!).safe).toHaveLength(3);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });
});
