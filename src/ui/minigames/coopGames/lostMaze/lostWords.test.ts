import { describe, expect, it } from 'vitest';
import { newLost } from '../../../../minigames/coopGames/lostMaze/logic';
import { onScene, VIEW } from './lostScene';
import { notYet } from './lostWords';

const NAMES = ['WYATT', 'MOM', 'BO'];

describe('Lost in the Maze’s screen (97-co-op-changes.md, section 9)', () => {
  it('says who still needs what', () => {
    const s = newLost(3, 2, 7);
    const has = (...by: (number | null)[]) => ({
      ...s,
      finds: s.finds.map((f, i) => ({ ...f, by: by[i] ?? null })),
    });
    const name = (i: number) => NAMES[i]!;
    expect(notYet(has(0, 0, 1), name)).toBe('NOT YET · MOM STILL NEEDS 1');
    expect(notYet(has(0), name)).toBe('NOT YET · STILL TO FIND: WYATT 1, MOM 2');
  });

  it('a holler comes from the right place on each screen', () => {
    const s = newLost(2, 2, 7);
    const m = { ...s.map, fountain: { x: 8, y: 8 } };
    // Straight up from the middle: right of it a quarter turned, and below it a half.
    const from = { x: 8, y: 2 };
    const middle = onScene({ map: m }, m.fountain, 0);
    const [as, quarter, half, three] = ([0, 1, 2, 3] as const).map((t) =>
      onScene({ map: m }, from, t),
    );
    expect([as!.x, as!.y < middle.y]).toEqual([middle.x, true]);
    expect([quarter!.x > middle.x, quarter!.y]).toEqual([true, middle.y]);
    expect([half!.x, half!.y > middle.y]).toEqual([middle.x, true]);
    expect([three!.x < middle.x, three!.y]).toEqual([true, middle.y]);
    expect(middle.x).toBe(VIEW.w / 2);
  });
});
