/**
 * Ellie's Garbage recipe (53-dec-7-fixes-games-and-dodge-weather.md, section
 * 1.1): it works the same as her starting step as when learned later, the
 * recipe book shows it on her food page, and the stand-ins can be picked on
 * the trail's bench and at the station's workbench.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../config/balance';
import {
  craftRecipe,
  paymentReason,
  swapRecipe,
  swapRecipeKey,
  validateAction,
  type GameState,
  type ResourceId,
} from '../../engine';
import { learnStep } from '../../engine/trails';
import { hiker, run, trailGame } from '../../engine/test/fixtures';
import { recipeOf } from '../scavenge/needed';
import { keyEnough, swapInto, swapOptions } from './craftSwap';
import { typePage } from './RecipeBook';

const GB = BALANCE.trails.garbage;

/** Ellie with these resources, the Garbage recipe her starting step or learned later. */
function ellie(start: 'start' | 'later', resources: Partial<Record<ResourceId, number>>) {
  const s =
    start === 'start'
      ? trailGame(['ellie', 'mom'])
      : trailGame([['ellie', 'ellie-scavenger'], 'mom']);
  const e = hiker(s, 'ellie');
  if (start === 'later') learnStep(s, e, 'ellie-chef-t1');
  e.inventory.resources = { ...resources };
  return s;
}
const food = { type: 'craft', hikerId: 'ellie', itemType: 'food' } as const;

describe('the Garbage recipe as the starting step', () => {
  for (const start of ['start', 'later'] as const) {
    it(`crafts food with Metal in place of Meat (${start === 'start' ? 'picked at the start' : 'learned later'})`, () => {
      const s = ellie(start, { metal: 2, wood: 2 });
      expect(hiker(s, 'ellie').trails?.learned).toContain('ellie-chef-t1');
      expect(validateAction(s, food)).toBeNull();
      const after = run(s, food);
      expect(hiker(after, 'ellie').inventory.resources.metal ?? 0).toBe(0);
    });
  }

  it('without the step, Metal doesn’t make food', () => {
    const s = trailGame(['mom', 'ellie']);
    hiker(s, 'mom').inventory.resources = { metal: 2, wood: 2 };
    expect(validateAction(s, { ...food, hikerId: 'mom' })).not.toBeNull();
  });
});

describe('the recipe book shows it', () => {
  it('on Ellie’s food page, open, with the stand-ins and the Quality change', () => {
    const s = ellie('start', { metal: 2, wood: 2 });
    const rows = typePage(s, hiker(s, 'ellie'), 'food');
    const row = rows.find((r) => r.key === swapRecipeKey('food'));
    expect(row?.name).toBe('Ellie’s Garbage recipe');
    expect(row?.state).toBe('open');
    expect(row?.sub).toBe(
      `Food with Metal, Stone or Flint in place of Meat, Fish or Mushroom · ${-GB.quality[0]!} Quality lower`,
    );
    // Its key part takes only the stand-ins, and Ellie can pay it.
    expect(row?.parts[0]?.ids).toEqual(['metal', 'stone', 'flint']);
    expect(row?.paid.every(Boolean)).toBe(true);
  });

  it('not on other pages, and not for other hikers', () => {
    const s = ellie('start', {});
    expect(typePage(s, hiker(s, 'ellie'), 'tool').some((r) => r.key.startsWith('swap:'))).toBe(
      false,
    );
    expect(typePage(s, hiker(s, 'mom'), 'food').some((r) => r.key.startsWith('swap:'))).toBe(false);
  });

  it('can be starred like any recipe', () => {
    const s = ellie('start', {});
    expect(recipeOf(s, hiker(s, 'ellie'), swapRecipeKey('food'))?.name).toBe(
      'Ellie’s Garbage recipe',
    );
  });

  it('the swap recipe crafts as the basic one: the stand-ins fit it', () => {
    const s = ellie('start', { metal: 1, stone: 1, wood: 2 });
    const e = hiker(s, 'ellie');
    const swap = swapRecipe(s, e, 'food')!;
    const basic = craftRecipe(s, e, 'food')!;
    expect(swap.map((p) => p.n)).toEqual(basic.map((p) => p.n));
    const slots = [
      { from: 'ellie', resource: 'metal' },
      { from: 'ellie', resource: 'stone' },
      { from: 'ellie', resource: 'wood' },
      { from: 'ellie', resource: 'wood' },
    ] as const;
    expect(paymentReason(s, e, basic, slots)).toBeUndefined();
  });
});

describe('the station’s Swap list offers the stand-ins', () => {
  /** Ellie at a workbench-like pool: her own pack. */
  const setup = (): { s: GameState; recipe: ReturnType<typeof craftRecipe> } => {
    const s = ellie('start', { meat: 1, metal: 1, wood: 2 });
    return { s, recipe: craftRecipe(s, hiker(s, 'ellie'), 'food') };
  };

  it('Metal is offered for a key space, and one is enough', () => {
    const { s, recipe } = setup();
    const e = hiker(s, 'ellie');
    const slots = [null, null, null, null];
    const offered = swapOptions(s, e, recipe!, slots, 0).map((o) => o.resource);
    expect(offered).toContain('metal');
    expect(keyEnough(s, e, recipe!, 0, 'metal')).toBe(true);
    // Only 1 Meat: not enough for the whole key part on its own.
    expect(keyEnough(s, e, recipe!, 0, 'meat')).toBe(false);
  });

  it('a stand-in goes in its one space, mixing with the Meat', () => {
    const { s, recipe } = setup();
    const e = hiker(s, 'ellie');
    const withMeat = [
      { from: 'ellie', resource: 'meat' as ResourceId },
      null,
      { from: 'ellie', resource: 'wood' as ResourceId },
      { from: 'ellie', resource: 'wood' as ResourceId },
    ];
    const next = swapInto(s, e, recipe!, withMeat, 1, 'ellie', 'metal');
    expect(next?.map((x) => x?.resource)).toEqual(['meat', 'metal', 'wood', 'wood']);
    expect(paymentReason(s, e, recipe!, next as never)).toBeUndefined();
  });
});
