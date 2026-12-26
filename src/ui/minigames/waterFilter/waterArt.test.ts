/** Water Filter's table (98-new-games.md, section 4): every canteen fits, and a click finds it. */
import { describe, expect, it } from 'vitest';
import { newWaterFilter } from '../../../minigames/waterFilter/logic';
import { TIERS } from '../../../minigames/types';
import { apart, canAt, CREEKS, FOOT, frameOf, middleOf, pourAt } from './waterArt';

describe('Water Filter’s table', () => {
  it('holds the most canteens there can be, and a click on each finds it', () => {
    for (const tier of TIERS)
      for (const hikers of [1, 4])
        for (const colors of [0, 6])
          for (const extraSpares of [0, 1]) {
            const order = Array.from({ length: hikers }, (_, i) => `h${i}`);
            const s = newWaterFilter({ tier, colors, extraSpares }, order, 1);
            const f = frameOf(s);
            expect(f.w).toBeGreaterThanOrEqual(24);
            expect(s.cans.filter((c) => c.kind === 'creek').length).toBeLessThanOrEqual(
              CREEKS.length,
            );
            f.row.forEach((can) => {
              const x = middleOf(f, can);
              expect(x - f.w / 2).toBeGreaterThanOrEqual(2);
              expect(x + f.w / 2).toBeLessThanOrEqual(318);
              expect(canAt(f, x, FOOT - 20)).toBe(can);
              // One that's lifted, too.
              expect(canAt(f, x, FOOT - 100)).toBe(can);
            });
          }
  });

  it('finds none beside them, on the foot strip, or up in the trees', () => {
    const f = frameOf(newWaterFilter({ tier: 1 }, ['a'], 1));
    expect(canAt(f, 3, FOOT - 20)).toBeNull();
    expect(canAt(f, 160, 230)).toBeNull();
    expect(canAt(f, 160, 30)).toBeNull();
  });

  it('the water runs once it’s tipped, and all of it has by the time it’s back', () => {
    expect(pourAt(0, 0.6, false)).toEqual({ over: 0, ran: 0 });
    expect(pourAt(0.3, 0.6, false).over).toBe(1);
    expect(pourAt(0.6, 0.6, false)).toEqual({ over: 0, ran: 1 });
    // Reduced motion: it doesn't swing.
    expect(pourAt(0, 0.6, true).over).toBe(1);
  });

  it('two tags side by side go one above the other', () => {
    const [a, b, c] = apart([
      { x: 100, y: 80 },
      { x: 142, y: 80 },
      { x: 250, y: 80 },
    ]);
    expect([a!.y, b!.y, c!.y]).toEqual([80, 71, 80]);
  });
});
