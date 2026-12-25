/** Corral with everyone at once (docs/design/88-minigames-online.md, section 3): one elk, and a hiker out for each player. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import { playShared, sharedTable } from '../../test/sharedTable';
import { playing } from '../quick/turns';
import { packGame, unpackGame } from '../shared';
import { corralSeatBot } from './bot';
import {
  COLS,
  CORRAL_RULES as RULES,
  FENCE,
  newCorral,
  OPEN,
  result,
  ROWS,
  share,
  type CorralState,
  type Dir,
  type Roper,
} from './logic';

const CR = BALANCE.minigames.corral;
const ORDER = ['ana', 'bo', 'cy', 'di'];
const SEATS = { ana: 0, bo: 1, cy: 1, di: 2 };
const at = (x: number, y: number) => y * COLS + x;

/** A game with the elk standing still in a corner, out of everyone's way. */
const game = (tier: 1 | 5 = 1, seed = 4): CorralState => ({
  ...newCorral({ tier, seats: SEATS }, ORDER, seed),
  elk: { x: 60, y: 4, vx: 0, vy: 0 },
});
const put = (s: CorralState, seat: number, more: Partial<Roper>): CorralState => ({
  ...s,
  ropers: { ...s.ropers, [seat]: { ...s.ropers![seat]!, ...more } },
});
const hold = (s: CorralState, seat: number, d: Dir | null) => RULES.act(s, { hold: d }, seat);
/** Walks one player's hiker so many cells, or as far as they can go (the elk held still). */
function walk(s0: CorralState, seat: number, d: Dir, cells: number): CorralState {
  let s = hold(s0, seat, d);
  let left = cells;
  for (let k = 0; k < (cells + 2) * 9 && left > 0; k++) {
    const { x, y } = s.ropers![seat]!.hiker;
    s = RULES.step({ ...s, elk: { ...s0.elk, vx: 0, vy: 0 } }, RULES.sec);
    const now = s.ropers![seat]!.hiker;
    if (now.x !== x || now.y !== y) left -= 1;
  }
  return hold(s, seat, null);
}

describe('Corral together', () => {
  it('starts every player’s first hiker, apart along the bottom fence', () => {
    const s = game();
    expect(Object.values(s.ropers!).map((r) => r.turns.order)).toEqual([
      ['ana'],
      ['bo', 'cy'],
      ['di'],
    ]);
    const xs = Object.values(s.ropers!).map((r) => r.hiker.x);
    expect(xs[1]! - xs[0]!).toBe(BALANCE.online.minigames.corral.apart);
    expect(Object.values(s.ropers!).every((r) => r.hiker.y === ROWS - 1)).toBe(true);
  });

  it('only a player’s own press moves their hiker, and only the way still held is let go', () => {
    const t = sharedTable(game(), RULES, [0, 5, 9]);
    t.act(1, { hold: 0 });
    t.run(60);
    for (const s of t.sims) {
      expect(s.now().ropers![1]!.rope.length).toBeGreaterThan(2);
      expect(s.now().ropers![0]!.rope).toEqual([]);
    }
    const s = t.sims[0]!.now();
    expect(RULES.act(s, { drop: 1 }, 1)).toBe(s);
    expect(RULES.act(s, { drop: 0 }, 1).ropers![1]!.held).toBeNull();
    expect(RULES.act(s, { hold: 1 }, 3)).toBe(s);
  });

  it('the elk snaps only the rope it touches; that player’s next hiker takes over', () => {
    let s = walk(walk(game(), 0, 0, 6), 1, 0, 6);
    expect([s.ropers![0]!.rope.length, s.ropers![1]!.rope.length]).toEqual([6, 6]);
    s = { ...s, elk: { x: s.ropers![1]!.hiker.x, y: ROWS - 4, vx: 0, vy: 0 } };
    s = RULES.step(s, RULES.sec);
    expect(s.caught).toEqual(['bo']);
    expect(s.ropers![0]!.rope).toHaveLength(6);
    const next = s.ropers![1]!;
    expect(next).toMatchObject({ rope: [], held: null, grace: CR.grace });
    expect(playing(next.turns)).toBe(false);
    expect(next.turns.order[next.turns.at]).toBe('cy');
  });

  it('a fox catches whoever it reaches, runs on, and leaves the next hiker be at first', () => {
    let s = put(game(5), 1, { hiker: { x: 20, y: 0 } });
    const foxes = [{ x: 18, y: 0, dir: 1 as Dir, t: 0 }];
    s = { ...s, foxes };
    for (let k = 0; k < 60 && !s.caught.length; k++) s = RULES.step(s, RULES.sec);
    expect(s.caught).toEqual(['bo']);
    expect(s.foxes[0]!.x).toBeGreaterThan(17);
    // The next one can't be caught while they get ready, even with a fox beside them.
    const beside = { ...s.foxes[0]!, x: s.ropers![1]!.hiker.x - 1, y: s.ropers![1]!.hiker.y };
    s = { ...s, foxes: [beside] };
    s = RULES.step(s, RULES.sec);
    expect(s.caught).toEqual(['bo']);
  });

  it('nobody walks over another’s rope', () => {
    let s = put(game(), 1, { hiker: { x: 30, y: ROWS - 1 } });
    s = put(s, 0, { hiker: { x: 25, y: ROWS - 1 } });
    s = walk(s, 1, 0, 8);
    s = walk(walk(s, 0, 0, 3), 0, 1, 12);
    expect(s.ropers![0]!.hiker).toEqual({ x: 29, y: ROWS - 4 });
  });

  it('a rope that closes ropes off another’s rope in it, and their hiker moves to the fence', () => {
    let s = put(game(), 0, { hiker: { x: 20, y: ROWS - 1 } });
    s = put(s, 1, { hiker: { x: 10, y: ROWS - 1 } });
    s = walk(s, 1, 0, 5);
    s = walk(s, 0, 0, ROWS - 1);
    expect(s.ropers![0]!.rope).toEqual([]);
    expect(s.cells[at(5, 20)]).toBe(FENCE);
    expect(s.cells[at(30, 20)]).toBe(OPEN);
    const other = s.ropers![1]!;
    expect(other).toMatchObject({ rope: [], ropeFrom: null });
    // On the fence by the open meadow, with a moment to get ready; nobody's caught.
    expect(other.hiker.x).toBeGreaterThanOrEqual(19);
    expect(s.caught).toEqual([]);
    expect(other.grace).toBeGreaterThan(0);
    // They can walk on from there.
    const from = other.hiker;
    expect(walk(s, 1, 0, 2).ropers![1]!.hiker).not.toEqual(from);
  });

  it('ropes on the open side stay as they are', () => {
    let s = put(game(), 0, { hiker: { x: 10, y: ROWS - 1 } });
    s = put(s, 1, { hiker: { x: 30, y: ROWS - 1 } });
    s = walk(s, 1, 0, 5);
    s = walk(s, 0, 0, ROWS - 1);
    expect(share(s)).toBeGreaterThan(0.1);
    expect(s.ropers![1]!.rope).toHaveLength(5);
  });

  it('enough roped off: everyone not caught passes; everyone caught, everyone fails', () => {
    const s = { ...game(), caught: ['bo'], claimed: 9999 };
    const won = RULES.step(s, RULES.sec);
    expect(won).toMatchObject({ won: true, over: true });
    expect(result(won).safe).toEqual(['ana', 'cy', 'di']);
    let lost = game(5);
    for (let k = 0; k < 120 * 400 && !lost.over; k++) lost = RULES.step(lost, RULES.sec);
    expect(lost).toMatchObject({ won: false, over: true });
    expect(result(lost).safe).toEqual([]);
  });

  it('plays to the end the same on every device', () => {
    const start = newCorral({ tier: 3, seats: SEATS }, ORDER, 12);
    const ends = playShared(
      start,
      RULES,
      (s, seat, mem) => {
        const d = corralSeatBot(s, seat, mem);
        return d === s.ropers![seat]!.held ? null : { hold: d };
      },
      { sec: 200, every: 2 },
    );
    expect(ends[0]!.over).toBe(true);
    for (const e of ends) expect(packGame(e)).toBe(packGame(ends[0]));
    expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
  });
});
