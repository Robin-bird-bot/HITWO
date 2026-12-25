/** Picture Puzzle with everyone moving pieces at once (docs/design/88-minigames-online.md, section 6). */
import { describe, expect, it } from 'vitest';
import { playShared, sharedTable } from '../../test/sharedTable';
import { holderOf } from '../hands';
import { packGame, unpackGame } from '../shared';
import type { Tier } from '../types';
import { picturePuzzleBot } from './bot';
import {
  BETWEEN_SEC,
  canGrab,
  carried,
  handOf,
  newPicturePuzzle,
  PICTURE_PUZZLE_RULES as RULES,
  pileNow,
  pieceAt,
  result,
  spotOf,
  tick,
  type PicturePuzzleState,
  type Spot,
} from './logic';

const SEATS = { ana: 0, bo: 1, cy: 2 };
const ORDER = ['ana', 'bo', 'cy'];
const game = (seed = 3, tier: Tier = 2) => newPicturePuzzle({ tier, seats: SEATS }, ORDER, seed);
const top = (s: PicturePuzzleState, pile: number) => pileNow(s, pile).at(-1)!;
const cell = (picture: number, c: number): Spot => ({ kind: 'cell', picture, cell: c });

describe('Picture Puzzle together', () => {
  it('a piece in each hand: the others see it move, and the pile shows its next one', () => {
    const t = sharedTable(game(), RULES, [0, 3, 6]);
    t.run(2);
    const s0 = t.sims[0]!.now();
    const [a, b, under] = [top(s0, 0), top(s0, 1), s0.piles[0]!.at(-2)!];
    t.act(0, { k: 'grab', id: a });
    t.act(1, { k: 'grab', id: b });
    t.act(0, { k: 'move', id: a, x: 80, y: 60 });
    t.run(14);
    for (const sim of t.sims) {
      const s = sim.now();
      expect(handOf(s, 0)).toEqual({ id: a, at: { x: 80, y: 60 } });
      // Picked up and not moved: it still lies on its pile.
      expect(handOf(s, 1)).toEqual({ id: b, at: null });
      expect([carried(s, a), carried(s, b)]).toEqual([true, false]);
      expect([top(s, 0), top(s, 1)]).toEqual([under, b]);
    }
    // Someone else takes the next one, and both go down.
    t.act(2, { k: 'grab', id: under });
    t.act(0, { k: 'put', id: a, to: cell(1, 5) });
    t.act(2, { k: 'put', id: under, to: cell(0, 2) });
    t.run(16);
    for (const sim of t.sims) {
      const s = sim.now();
      expect([pieceAt(s, cell(1, 5)), pieceAt(s, cell(0, 2))]).toEqual([a, under]);
      expect(s.piles[0]).toEqual(s0.piles[0]!.slice(0, -2));
      expect(s).toEqual(t.sims[0]!.now());
    }
  });

  it('two grab the same piece: the first has it, and the other’s hand stays empty', () => {
    const t = sharedTable(game(), RULES, [0, 8]);
    t.run(2);
    const id = top(t.sims[0]!.now(), 0);
    t.act(1, { k: 'grab', id });
    t.run(3);
    t.act(0, { k: 'grab', id });
    t.act(0, { k: 'move', id, x: 10, y: 10 });
    t.act(0, { k: 'put', id, to: cell(0, 0) });
    t.run(20);
    for (const sim of t.sims) {
      const s = sim.now();
      expect(holderOf(s.online!.hands, id)).toBe(1);
      expect(handOf(s, 0)).toBeNull();
      expect(pieceAt(s, cell(0, 0))).toBeNull();
    }
  });

  it('a held piece’s cell is kept for it, and letting go puts it back', () => {
    let s = game();
    const [a, b] = [top(s, 0), top(s, 1)];
    s = RULES.act(s, { k: 'grab', id: a }, 0);
    s = RULES.act(s, { k: 'put', id: a, to: cell(0, 7) }, 0);
    s = RULES.act(s, { k: 'grab', id: a }, 1);
    s = RULES.act(s, { k: 'move', id: a, x: 200, y: 100 }, 1);
    expect(canGrab(s, a, 0)).toBe(false);
    s = RULES.act(s, { k: 'grab', id: b }, 0);
    s = RULES.act(s, { k: 'put', id: b, to: cell(0, 7) }, 0);
    expect(spotOf(s, b)).toEqual({ kind: 'pile', pile: 1 });
    expect(handOf(s, 0)).toBeNull();
    s = RULES.act(s, { k: 'put', id: a, to: null }, 1);
    expect(spotOf(s, a)).toEqual(cell(0, 7));
    // Now the two swap, as on one device.
    s = RULES.act(s, { k: 'grab', id: b }, 0);
    s = RULES.act(s, { k: 'put', id: b, to: cell(0, 7) }, 0);
    expect(pieceAt(s, cell(0, 7))).toBe(b);
    expect(top(s, 1)).toBe(a);
  });

  it('someone looking on can’t take one, and picking another up lets go of the first', () => {
    const s = game();
    const [a, b] = [top(s, 0), top(s, 1)];
    expect(RULES.act(s, { k: 'grab', id: a }, 3)).toBe(s);
    // Not the top of its pile.
    expect(RULES.act(s, { k: 'grab', id: s.piles[0]![0]! }, 0)).toBe(s);
    const two = RULES.act(RULES.act(s, { k: 'grab', id: a }, 0), { k: 'grab', id: b }, 0);
    expect(two.online!.hands).toEqual({ 0: { id: b, at: null } });
  });

  it('a turn shows on every device, and one in someone else’s hand doesn’t turn', () => {
    const t = sharedTable(game(3, 5), RULES, [0, 3, 6]);
    t.run(2);
    const s0 = t.sims[0]!.now();
    const [a, b] = [top(s0, 0), top(s0, 1)];
    t.act(0, { k: 'grab', id: a });
    t.act(0, { k: 'move', id: a, x: 80, y: 60 });
    t.run(14);
    t.act(0, { k: 'turn', id: a });
    // Bo turns one where it lies, then tries the one Ana holds.
    t.act(1, { k: 'turn', id: b });
    t.act(1, { k: 'turn', id: a });
    t.run(16);
    for (const sim of t.sims) {
      const s = sim.now();
      expect([s.turned[a], s.turned[b]]).toEqual([
        (s0.turned[a]! + 1) % 4,
        (s0.turned[b]! + 1) % 4,
      ]);
      expect(handOf(s, 0)?.id).toBe(a);
      expect(s).toEqual(t.sims[0]!.now());
    }
  });

  it('one turned upright in hand over its own cell counts when it’s let go', () => {
    let s = game(3, 5);
    const id = top(s, 0);
    const own = cell(s.pieces[id]!.picture, s.pieces[id]!.cell);
    s = { ...s, turned: s.turned.map((q, k) => (k === id ? 3 : q)) };
    s = RULES.act(RULES.act(s, { k: 'grab', id }, 0), { k: 'put', id, to: own }, 0);
    const { timeLeft } = s;
    s = RULES.act(s, { k: 'grab', id }, 1);
    s = RULES.act(s, { k: 'move', id, x: 100, y: 60 }, 1);
    s = RULES.act(s, { k: 'turn', id }, 1);
    expect([s.turned[id], s.timeLeft]).toEqual([0, timeLeft]);
    s = RULES.act(s, { k: 'put', id, to: null }, 1);
    expect(s.timeLeft).toBe(timeLeft + s.rightSpotSec);
  });

  it('the time running out empties every hand, and the next pair comes by itself', () => {
    let s = game();
    s = RULES.act(s, { k: 'grab', id: top(s, 0) }, 2);
    s = RULES.step({ ...s, timeLeft: 0.01 }, 0.02);
    expect(s.phase).toBe('between');
    expect(s.online!.hands).toEqual({});
    s = RULES.step(s, BETWEEN_SEC - 0.1);
    expect(s.phase).toBe('between');
    s = RULES.step(s, 0.2);
    expect([s.phase, s.round]).toEqual(['play', 1]);
    s = RULES.step({ ...s, timeLeft: 0.01 }, 0.02);
    s = RULES.step(s, BETWEEN_SEC + 0.1);
    expect(RULES.over(s)).toBe(true);
    expect(RULES.step(s, 1)).toBe(s);
    expect(result(s).safe).toEqual([]);
  });

  it('one device has none of it', () => {
    const s = newPicturePuzzle({ tier: 2 }, ORDER, 3);
    expect('online' in s).toBe(false);
    expect('online' in tick(s, 1)).toBe(false);
    // The same pieces and pictures as online.
    expect({ ...game(), online: undefined }).toEqual({ ...s, online: undefined });
  });

  it('ends the same on three devices, and can be sent', () => {
    for (const tier of [1, 3, 5] as const) {
      const ends = playShared(game(tier, tier), RULES, picturePuzzleBot, { sec: 400, seed: tier });
      expect(RULES.over(ends[0]!)).toBe(true);
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[2]).toEqual(ends[0]);
      expect(result(ends[0]!).safe.length).toBeGreaterThan(0);
      expect(unpackGame(packGame(ends[0]))).toEqual(ends[0]);
    }
  });
});
