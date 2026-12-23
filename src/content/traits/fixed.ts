/**
 * Traits built into a hiker, always on and never a step
 * (85-holiday-hikers-skill-trails.md, section 6.1). Their hiker's trees list
 * them (`HikerTrees.fixed`), and a step can end one (`TrailStep.ends`).
 */
import type { TraitDef } from '../../engine/effects';
import { insideOf } from '../items/presents';

/** The Grinch keeps her items, but Black Presents, which she can't open, are to give. */
export const FIXED_TRAITS: readonly TraitDef[] = [
  {
    id: 'twoSizesTooSmall',
    name: 'Two Sizes Too Small',
    type: 'U',
    tier: null,
    text: 'The Grinch can’t give or trade items to other hikers, except Black Presents. She can still give resources.',
    kind: 'unique',
    owners: ['grinch'],
    icon: 'two-sizes-too-small',
    hooks: {
      keepsItems: (item, ctx) =>
        item.present && insideOf(item).color === 'black'
          ? undefined
          : `${ctx.self.name} won’t give items away (Two Sizes Too Small).`,
      opensPresent: ({ present }, ctx) =>
        present.color === 'black'
          ? { blocked: `${ctx.self.name} can’t open a Black Present.` }
          : undefined,
    },
  },
];
