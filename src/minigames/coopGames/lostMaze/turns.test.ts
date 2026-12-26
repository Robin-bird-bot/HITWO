import { describe, expect, it } from 'vitest';
import { STEP, type Way } from '../walk';
import { newLost } from './logic';
import { mazeWay, turnGarden, turnSpot, turnWay, unturnSpot, type Turn } from './turns';

const TURNS: Turn[] = [0, 1, 2, 3];
const WAYS: Way[] = [0, 1, 2, 3];

describe('everyone’s own way round (97-co-op-changes.md, section 9)', () => {
  it('player 1 sees it as it is, and nobody shares a view', () => {
    const second = new Set<number>();
    for (let seed = 1; seed < 40; seed++)
      for (const players of [2, 3, 4]) {
        const { turns } = newLost(3, players, seed);
        expect(turns).toHaveLength(players);
        expect(turns[0]).toBe(0);
        expect(new Set(turns).size).toBe(players);
        second.add(turns[1]!);
      }
    // Who gets which changes from game to game.
    expect([...second].sort()).toEqual([1, 2, 3]);
  });

  it('a quarter turn is clockwise, and turning back is where it was', () => {
    const m = { w: 13, h: 9 };
    expect(turnSpot(m, { x: 0, y: 0 }, 1)).toEqual({ x: 8, y: 0 });
    expect(turnSpot(m, { x: 0, y: 0 }, 2)).toEqual({ x: 12, y: 8 });
    expect(turnSpot(m, { x: 0, y: 0 }, 3)).toEqual({ x: 0, y: 12 });
    for (const turn of TURNS)
      expect(unturnSpot(m, turnSpot(m, { x: 3, y: 7 }, turn), turn)).toEqual({ x: 3, y: 7 });
  });

  it('walking is by the screen: up goes up it, whichever way it’s turned', () => {
    const { map } = newLost(3, 2, 5);
    const at = { x: 6, y: 9 };
    for (const turn of TURNS)
      for (const way of WAYS) {
        const [dx, dy] = STEP[mazeWay(way, turn)]!;
        const from = turnSpot(map, at, turn);
        const to = turnSpot(map, { x: at.x + dx, y: at.y + dy }, turn);
        expect([to.x - from.x, to.y - from.y]).toEqual([...STEP[way]!]);
        expect(turnWay(mazeWay(way, turn), turn)).toBe(way);
      }
  });

  it('the turned garden is the same garden: its paths, landmarks and gates', () => {
    const { map } = newLost(4, 4, 11);
    for (const turn of TURNS) {
      const t = turnGarden(map, turn);
      for (let y = 0; y < map.h; y++)
        for (let x = 0; x < map.w; x++) {
          const p = turnSpot(map, { x, y }, turn);
          expect(t.rows[p.y]![p.x]).toBe(map.rows[y]![x]);
        }
      expect(t.fountain).toEqual(turnSpot(map, map.fountain, turn));
      expect(t.marks.map((k) => k.kind)).toEqual(map.marks.map((k) => k.kind));
      expect(t.gates).toEqual(map.gates.map((p) => turnSpot(map, p, turn)));
    }
  });
});
