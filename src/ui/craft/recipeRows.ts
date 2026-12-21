/**
 * The recipe book's rows (35-ui-overhaul.md, section 6): each recipe's name,
 * its line, its parts, how the party pays them now, and whether it's open.
 */
import { dailyRule, NO_SHELTERS } from '../../engine/daily';
import { ITEMS } from '../../content';
import { RESOURCES } from '../../content/resources';
import {
  autoPay,
  basicKey,
  craftRecipe,
  craftTier,
  itemText,
  recipeSubs,
  stepRecipeKey,
  stepRecipesFor,
  swapRecipeKey,
  type GameState,
  type Hiker,
  type ItemTypeName,
  type Recipe,
} from '../../engine';
import type { RecipePart } from '../../engine/items/recipe';
import { NODE_NAME } from '../map/looks';
import { recipeOf } from '../scavenge/needed';

export const TAB_NAME: Record<ItemTypeName, string> = {
  tool: 'TOOLS',
  clothes: 'CLOTHES',
  food: 'FOOD',
  shelter: 'SHELTERS',
  trinket: 'TRINKETS',
};
/** The general recipes' tiers, I–IV (37-item-tiers.md, section 4: crafting never makes a V). */
export const TIERS = [1, 2, 3, 4] as const;
export const ROMAN = ['I', 'II', 'III', 'IV', 'V'];

/** A row's recipe: how it's paid now (null spaces: missing), and whether it can be made. */
export interface Row {
  key: string;
  name: string;
  sub: string;
  type: ItemTypeName;
  blueprint?: string;
  parts: Recipe;
  paid: readonly boolean[];
  /** locked: above the crafter's tier (every tier from I up to it is open). */
  state: 'open' | 'locked';
}

const resourceName = (id: string) => RESOURCES.find((r) => r.id === id)?.name ?? id;

/** "Metal, Stone or Flint". */
const orList = (ids: readonly string[]) => {
  const names = ids.map(resourceName);
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`
    : (names[0] ?? '');
};

/** What a swap recipe's stand-ins do to Quality, at the step's level (as its words say it). */
const swapQualityWords = (q: number) =>
  q < 0 ? `${-q} Quality lower` : q > 0 ? `${q} Quality higher` : 'loses no Quality';

/**
 * A swap recipe's line (Ellie's Garbage recipe, 53-dec-7, section 1.1):
 * "Food with Metal, Stone or Flint in place of Meat, Fish or Mushroom · 2 Quality lower".
 */
function swapSub(state: GameState, hiker: Hiker, type: ItemTypeName): string {
  const subs = recipeSubs(state, hiker, type);
  if (!subs) return '';
  const what = TAB_NAME[type].charAt(0) + TAB_NAME[type].slice(1).toLowerCase();
  return `${what} with ${orList(subs.with)} in place of ${orList(subs.for)} · ${swapQualityWords(subs.quality)}`;
}

export function partWords(part: RecipePart | undefined): string {
  if (!part) return '';
  if (part.ids) return part.ids.map(resourceName).join(' or ');
  if (part.nodes?.length) return `Any ${part.nodes.map((n) => NODE_NAME[n]).join(' or ')}`;
  return 'Any resource';
}

/** A recipe in words: "3 Grass, 1 Fur, 2 any". */
function recipeWords(parts: Recipe): string {
  return parts.map((p) => `${p.n} ${partWords(p)}`).join(', ');
}

export function rowFor(state: GameState, hiker: Hiker, key: string): Row | null {
  const row = rowOf(state, hiker, key);
  // A daily's No Shelters (74, section 4.5): every shelter recipe greyed.
  if (row?.type === 'shelter' && dailyRule(state, 'noShelters')) {
    return { ...row, state: 'locked', sub: NO_SHELTERS };
  }
  return row;
}

function rowOf(state: GameState, hiker: Hiker, key: string): Row | null {
  const r = recipeOf(state, hiker, key);
  if (!r) return null;
  const [kind, a, b] = key.split(':');
  // A recipe a step teaches (Dec 5, Truffle Food): open whatever the crafter's tier.
  const taught = kind === 'step' ? stepRecipesFor(state, hiker).find((x) => x.id === a) : undefined;
  if (taught) {
    const parts = taught.recipe;
    return {
      key,
      name: r.name,
      // A step recipe for one item adds no Quality (Mindy's First Aid): no "+0 Quality".
      sub: `${recipeWords(parts)} · Tier ${ROMAN[taught.tier - 1]} ${TAB_NAME[taught.type].toLowerCase()}${taught.quality ? `, +${taught.quality} Quality` : ''}`,
      type: taught.type,
      parts,
      paid: autoPay(state, hiker, parts).map((x) => !!x),
      state: 'open',
    };
  }
  // A swap recipe (Ellie's Garbage recipe): learned, so it's open, at the crafter's tier.
  if (kind === 'swap') {
    const type = a as ItemTypeName;
    return {
      key,
      name: r.name,
      sub: swapSub(state, hiker, type),
      type,
      parts: r.parts,
      paid: autoPay(state, hiker, r.parts).map((x) => !!x),
      state: 'open',
    };
  }
  const type = (kind === 'bp' ? ITEMS[a ?? '']?.type : a) as ItemTypeName;
  const tier = craftTier(state, hiker, type);
  const own = kind === 'basic' ? Number(b) : (ITEMS[a ?? '']?.tier ?? 1);
  // A starred blueprint this hiker doesn't know can't be made (yet).
  const known = kind !== 'bp' || (hiker.blueprints ?? []).includes(a ?? '');
  // Trinkets' one recipe is open whatever the crafter's tier.
  const rowState: Row['state'] =
    kind === 'basic'
      ? type !== 'trinket' && own > tier
        ? 'locked'
        : 'open'
      : !known || own > tier
        ? 'locked'
        : 'open';
  const parts =
    kind === 'basic' && rowState === 'open'
      ? (craftRecipe(state, hiker, type, undefined, own) ?? r.parts)
      : r.parts;
  const paid = autoPay(state, hiker, parts).map((s) => !!s);
  const def = kind === 'bp' ? ITEMS[a ?? ''] : undefined;
  return {
    key,
    name: r.name,
    sub: !known
      ? `${hiker.name} doesn’t know this blueprint yet`
      : rowState === 'locked'
        ? `Unlocks at crafter Tier ${ROMAN[own - 1]}`
        : def
          ? itemText(def)
          : recipeWords(parts),
    type,
    ...(def ? { blueprint: def.id } : {}),
    parts,
    paid,
    state: rowState,
  };
}

/**
 * A type's left page: its basic recipes, Tier I to IV (trinkets' one), then
 * the recipes the hiker's steps teach (Truffle Food), then a swap recipe
 * they've learned (Ellie's Garbage recipe, 53-dec-7, section 1.1).
 */
export function typePage(state: GameState, hiker: Hiker, tab: ItemTypeName): Row[] {
  return [
    ...(tab === 'trinket' ? [1] : TIERS).flatMap(
      (t) => rowFor(state, hiker, basicKey(tab, t)) ?? [],
    ),
    ...stepRecipesFor(state, hiker)
      .filter((x) => x.type === tab)
      .flatMap((x) => rowFor(state, hiker, stepRecipeKey(x.id)) ?? []),
    ...(tab === 'trinket'
      ? []
      : [rowFor(state, hiker, swapRecipeKey(tab))].flatMap((r) => r ?? [])),
  ];
}
