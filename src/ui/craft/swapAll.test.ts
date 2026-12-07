/**
 * Shift-drag a whole stack onto a recipe space (53-dec-7-fixes-games-and-dodge-weather.md,
 * section 4): it pays that space, then the same part's other spaces, as far
 * as the stack goes. The rest stays in the pack.
 */
import { describe, expect, it } from 'vitest';
import { craftRecipe, type PaidSlot, type ResourceId } from '../../engine';
import { hiker, trailGame } from '../../engine/test/fixtures';
import { swapAll } from './craftSwap';

/** Ellie and Mom on one tile; Ellie crafts food (Meat ×2 as the key part, then Wood ×2). */
function setup(
  ellie: Partial<Record<ResourceId, number>>,
  mom: Partial<Record<ResourceId, number>> = {},
) {
  const s = trailGame(['ellie', 'mom']);
  hiker(s, 'ellie').inventory.resources = { ...ellie };
  hiker(s, 'mom').inventory.resources = { ...mom };
  const e = hiker(s, 'ellie');
  return { s, e, recipe: craftRecipe(s, e, 'food')! };
}
const empty = (): (PaidSlot | null)[] => [null, null, null, null];
const kinds = (slots: readonly (PaidSlot | null)[] | null) =>
  slots?.map((x) => x && `${x.from}:${x.resource}`);

describe('Shift-drag a stack onto a workbench space', () => {
  it('fills the part’s other spaces from the same stack', () => {
    const { s, e, recipe } = setup({ wood: 3 });
    expect(kinds(swapAll(s, e, recipe, empty(), 2, 'ellie', 'wood'))).toEqual([
      null,
      null,
      'ellie:wood',
      'ellie:wood',
    ]);
  });

  it('as far as it goes: one Wood pays one space, the other stays open', () => {
    const { s, e, recipe } = setup({ wood: 1 }, { wood: 4 });
    expect(kinds(swapAll(s, e, recipe, empty(), 3, 'ellie', 'wood'))).toEqual([
      null,
      null,
      null,
      'ellie:wood',
    ]);
  });

  it('leaves spaces it already pays alone, and replaces someone else’s', () => {
    const { s, e, recipe } = setup({ wood: 2 }, { wood: 2 });
    const slots = empty();
    slots[3] = { from: 'mom', resource: 'wood' };
    expect(kinds(swapAll(s, e, recipe, slots, 2, 'ellie', 'wood'))).toEqual([
      null,
      null,
      'ellie:wood',
      'ellie:wood',
    ]);
  });

  it('a key part fills all its spaces, as a single drop already did', () => {
    const { s, e, recipe } = setup({ meat: 2 });
    expect(kinds(swapAll(s, e, recipe, empty(), 0, 'ellie', 'meat'))?.slice(0, 2)).toEqual([
      'ellie:meat',
      'ellie:meat',
    ]);
  });

  it('nothing when it doesn’t fit the space', () => {
    const { s, e, recipe } = setup({ wood: 3, meat: 2 });
    expect(swapAll(s, e, recipe, empty(), 0, 'ellie', 'wood')).toBeNull();
  });
});
