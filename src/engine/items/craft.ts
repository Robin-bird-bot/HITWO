/**
 * Crafting rules (37-item-tiers.md, sections 3 and 4; 03-items.md before it):
 * - Every hiker crafts only Tier I (BALANCE.items.craft.startTier); a
 *   station's Workbench adds 1 tier, and Skill Trail steps unlock higher
 *   tiers, some with a Quality limit (applied last, after every bonus).
 * - A general recipe is the type's key part (2 or 3 of the same key
 *   resource), accents from Tier II up, and a broad part (any mix). Trinkets
 *   take different random resources, a new set after every trinket. It deals
 *   9 cards face down; the crafter flips 3 (more with bonuses) and keeps 1.
 * - A known blueprint's recipe makes exactly that item, up to the crafter's
 *   tier for its type (the Weather App at any tier).
 * - The spaces are paid from the crafter's own resources first, then from the
 *   other active hikers on the tile.
 */
import { BALANCE } from '../../config/balance';
import { ITEMS, craftableItems, isOfferedOn } from '../../content/items';
import type { ItemDef } from '../effects';
import { TRINKET_RESOURCES, generalRecipe } from '../../content/items/basicRecipes';
import { RESOURCES } from '../../content/resources';
import {
  blueprintDrops,
  craftModifiers,
  craftQualityLimit,
  craftTierBonus,
  recipeSubs,
  stepRecipesFor,
  traitCraftTier,
  type CraftModifier,
} from '../effects';
import type { Recipe, RecipePart } from './recipe';
import { hikersOnTile } from '../map';
import { int, pick, roll, seedRng, shuffle, weightedPick } from '../rng';
import type {
  GameState,
  Hiker,
  ItemId,
  ItemTypeName,
  PaidSlot,
  ResourceId,
  RngState,
} from '../types';
import { hasQuality, type Quality } from './quality';
import { rollQuality } from './make';
import { customHelper } from '../custom';
import { ownTier } from './learnTier';

const C = BALANCE.items.craft;
/** Keeps the first trinket set apart from the hike's own random numbers. */
const TRINKET_SEED = 7121;
const ALL_RESOURCES: readonly ResourceId[] = RESOURCES.map((r) => r.id);

export const CRAFT_TYPES: readonly ItemTypeName[] = [
  'tool',
  'clothes',
  'food',
  'shelter',
  'trinket',
];

/**
 * The tier a hiker crafts this type at: their own, or higher with a trait
 * (Artisan, Master). `withTraits`: as if a plush's traits were on (they're
 * off at Very low Stuffing).
 */
export function ownCraftTier(
  hiker: Hiker,
  type: ItemTypeName,
  state?: GameState,
  withTraits = false,
): number {
  const base = baseCraftTier(hiker, type, state, withTraits);
  // A catalogue carried: one tier higher (42-phase-12e.md, section 12), never above IV.
  const bonus = state ? craftTierBonus(state, hiker, type) : 0;
  return Math.min(C.maxTier, base + bonus);
}

/**
 * The tier without a catalogue or a Workbench: the highest of what crafting
 * taught them (58, section 12.2), a step's, and Tier I.
 */
export function baseCraftTier(
  hiker: Hiker,
  type: ItemTypeName,
  state?: GameState,
  withTraits = false,
): number {
  const own = ownTier(hiker, type);
  const trait = state ? traitCraftTier(state, hiker, type, withTraits) : 0;
  return Math.min(C.maxTier, Math.max(own, trait));
}

/** At a ranger station, a checked-in hiker crafting at its Workbench. */
export const atWorkbench = (state: GameState, hiker: Hiker): boolean =>
  !!state.station && hiker.status === 'checkedIn';

/**
 * The tier a hiker crafts this type at right now: their own, or one higher at
 * a station's Workbench (Wyatt, Nov 13). Their own tier doesn't change.
 */
export function craftTier(
  state: GameState,
  hiker: Hiker,
  type: ItemTypeName,
  withTraits = false,
): number {
  const bonus = atWorkbench(state, hiker) ? BALANCE.station.workbenchTiers : 0;
  return Math.min(C.maxTier, ownCraftTier(hiker, type, state, withTraits) + bonus);
}

/**
 * A blueprint the hiker can craft from now: one they know, or one of the
 * station's free temporary blueprints while they're at its Workbench.
 */
export const canUseBlueprint = (state: GameState, hiker: Hiker, itemId: ItemId): boolean =>
  // A switched-off item's blueprint can't be crafted (Phase 10.6), even if it's known;
  // nor one a Custom hike switched off (56, section 9.6).
  isOfferedOn(state, ITEMS[itemId]) &&
  (knowsBlueprint(hiker, itemId) ||
    (atWorkbench(state, hiker) && !!state.station?.tempBlueprints.includes(itemId)));

export const knowsBlueprint = (hiker: Hiker, itemId: ItemId) =>
  (hiker.blueprints ?? []).includes(itemId);

/** A fresh trinket recipe: its different resources, in a random order. */
export function rollTrinketRecipe(rng: RngState): ResourceId[] {
  return shuffle(rng, ALL_RESOURCES).slice(0, TRINKET_RESOURCES);
}

/** The general recipe for a type at a tier (37-item-tiers.md, section 4). */
export function basicRecipe(state: GameState, type: ItemTypeName, tier: number): Recipe {
  // Until the first trinket is made, the trinket set comes from the hike's seed.
  const ids =
    type === 'trinket'
      ? (state.trinketRecipe ?? rollTrinketRecipe(seedRng(state.seed + TRINKET_SEED)))
      : [];
  return generalRecipe(type, Math.min(tier, C.maxTier), ids);
}

/**
 * The recipe a craft pays: a blueprint's own, or the type's basic one at a
 * tier: any from I up to the crafter's (44-phase-12g.md, section 7.1), the
 * crafter's when none is given. Trinkets have one recipe (section 7.3).
 */
export function craftRecipe(
  state: GameState,
  hiker: Hiker,
  type: ItemTypeName,
  blueprint?: ItemId,
  tier?: number,
  /** Dec 5: a recipe a step teaches (Truffle Food), by its id. */
  stepRecipe?: string,
): Recipe | undefined {
  if (stepRecipe) {
    const own = stepRecipesFor(state, hiker).find((r) => r.id === stepRecipe);
    return own?.type === type ? own.recipe : undefined;
  }
  const own = blueprint ? ITEMS[blueprint]?.recipe : undefined;
  // Follows the Instructions II and III (58, section 4): a blueprint's last spaces go.
  const recipe = blueprint
    ? own && dropLastSpaces(own, blueprintDrops(state, hiker, blueprint))
    : basicRecipe(state, type, type === 'trinket' ? 1 : (tier ?? craftTier(state, hiker, type)));
  return recipe && withSubs(recipe, recipeSubs(state, hiker, type));
}

/** A recipe without its last `n` spaces, never below 1 space (Follows the Instructions II). */
export function dropLastSpaces(recipe: Recipe, n: number): Recipe {
  const total = recipe.reduce((sum, p) => sum + p.n, 0);
  let left = Math.min(n, total - 1);
  if (left <= 0) return recipe;
  const out = recipe.map((p) => ({ ...p }));
  for (let i = out.length - 1; i >= 0 && left > 0; i--) {
    const part = out[i]!;
    const take = Math.min(left, part.n);
    part.n -= take;
    left -= take;
  }
  return out.filter((p) => p.n > 0);
}

/** A part naming one of the swappable resources also takes what can stand in for it. */
function withSubs(recipe: Recipe, subs: ReturnType<typeof recipeSubs>): Recipe {
  if (!subs) return recipe;
  return recipe.map((part) =>
    part.ids?.some((id) => subs.for.includes(id)) ? { ...part, subs: subs.with } : part,
  );
}

/** How many resources stood in for others in a paid recipe (Garbage Connoisseur). */
export function swapsIn(recipe: Recipe, slots: readonly (PaidSlot | null)[]): number {
  const parts = spaceParts(recipe);
  return slots.filter((slot, k) => {
    const part = recipe[parts[k] ?? 0];
    return !!slot && !!part?.subs?.includes(slot.resource) && !part.ids?.includes(slot.resource);
  }).length;
}

const nodeOf = (id: ResourceId) => RESOURCES.find((r) => r.id === id)?.node;

/** The node a resource comes from (none for one without a node). */
export const resourceNode = (id: ResourceId) => nodeOf(id);

/** Whether a resource can go in a part of a recipe. */
export function fitsPart(part: RecipePart, id: ResourceId): boolean {
  if (part.subs?.includes(id)) return true;
  if (part.ids) return part.ids.includes(id);
  if (part.any) return true;
  const node = nodeOf(id);
  return !!node && (part.nodes ?? []).includes(node);
}

/** Which part each space belongs to, in order: [0, 0, 1, 1, 1]. */
export const spaceParts = (recipe: Recipe): number[] =>
  recipe.flatMap((part, i) => Array.from({ length: part.n }, () => i));

/** The hikers whose resources a craft can use: the crafter first, then the others here. */
export function craftPool(state: GameState, crafter: Hiker): Hiker[] {
  // At a station, every pack is shared: everyone checked in.
  const here = atWorkbench(state, crafter)
    ? state.hikers.filter((h) => h.status === 'checkedIn')
    : hikersOnTile(state, crafter.tileId).filter((h) => h.status === 'active');
  return [crafter, ...here.filter((h) => h.id !== crafter.id)];
}

/**
 * Fills the spaces from the pool: the crafter's own first, then the others.
 * A key part (several resources named) takes the same one throughout: the
 * crafter's own if they have enough, else whichever the tile has most of.
 * Parts that name resources are filled before broad ones, so a broad part
 * never takes what a key part needs. A space nothing fits is left null.
 */
export function autoPay(state: GameState, crafter: Hiker, recipe: Recipe): (PaidSlot | null)[] {
  const pool = craftPool(state, crafter).map((h) => ({
    id: h.id,
    left: { ...h.inventory.resources } as Partial<Record<ResourceId, number>>,
  }));
  const total = (id: ResourceId) => pool.reduce((n, h) => n + (h.left[id] ?? 0), 0);
  const own = (id: ResourceId) => pool[0]?.left[id] ?? 0;
  const keep = keepRank(state);
  // Spare resources go first, then ones a starred recipe needs, then starred ones;
  // inside each, the crafter's own first, then the others here (35-ui-overhaul.md, section 6).
  const take = (ok: (id: ResourceId) => boolean): PaidSlot | null => {
    for (const level of [0, 1, 2]) {
      for (const h of pool) {
        const ids = (Object.keys(h.left) as ResourceId[])
          .filter((id) => ok(id) && (h.left[id] ?? 0) > 0 && keep(id) === level)
          .sort((a, b) => (h.left[b] ?? 0) - (h.left[a] ?? 0) || a.localeCompare(b));
        const id = ids[0];
        if (id) {
          h.left[id] = (h.left[id] ?? 0) - 1;
          return { from: h.id, resource: id };
        }
      }
    }
    return null;
  };

  const filled: (PaidSlot | null)[][] = recipe.map(() => []);
  const order = recipe.map((part, i) => ({ part, i })).sort((a, b) => rank(a.part) - rank(b.part));
  for (const { part, i } of order) {
    if (part.ids && part.mix) {
      // Accents: any mix of the ones named.
      filled[i] = Array.from({ length: part.n }, () => take((id) => fitsPart(part, id)));
    } else if (part.sameNode) {
      // All from one node (a Resource Pack): the node with the most to give.
      const nodeTotal = (node: string) =>
        ALL_RESOURCES.filter((id) => nodeOf(id) === node).reduce((n, id) => n + total(id), 0);
      const node = [...(part.nodes ?? [])].sort((a, b) => nodeTotal(b) - nodeTotal(a))[0];
      filled[i] = Array.from({ length: part.n }, () => take((id) => nodeOf(id) === node));
    } else if (part.ids) {
      const enough = part.ids.filter((id) => total(id) >= part.n);
      const best = [...(enough.length ? enough : part.ids)].sort(
        (a, b) =>
          keep(a) - keep(b) ||
          Math.min(own(b), part.n) - Math.min(own(a), part.n) ||
          total(b) - total(a),
      )[0];
      // Stand-ins (Garbage Connoisseur) only fill what the named resource can't.
      filled[i] = Array.from(
        { length: part.n },
        () =>
          take((id) => id === best) ?? (part.subs ? take((id) => !!part.subs?.includes(id)) : null),
      );
    } else {
      // A Purple Present's are all different (85, section 3.3).
      const got = new Set<ResourceId>();
      filled[i] = Array.from({ length: part.n }, () => {
        const slot = take((id) => fitsPart(part, id) && !(part.different && got.has(id)));
        if (slot) got.add(slot.resource);
        return slot;
      });
    }
  }
  return filled.flat();
}

/**
 * A starred recipe's key (35-ui-overhaul.md, section 6): `bp:<item>` for a
 * blueprint, `basic:<type>:<tier>` for a type's basic recipe at a tier.
 */
export const blueprintKey = (itemId: ItemId): string => `bp:${itemId}`;
export const basicKey = (type: ItemTypeName, tier: number): string => `basic:${type}:${tier}`;
/** Dec 5: a recipe a step teaches (Truffle Food). */
export const stepRecipeKey = (id: string): string => `step:${id}`;

/** A swap recipe's key in the recipe book and on the bench (Ellie's Garbage recipe). */
export const swapRecipeKey = (type: ItemTypeName): string => `swap:${type}`;

/**
 * A swap recipe (Ellie's Garbage recipe, 53-dec-7, section 1.1): the type's
 * basic recipe at the crafter's tier, with only the stand-ins in the part
 * they swap into. The recipe book shows it as learned, and picking it fills
 * the bench with them. It crafts as the basic recipe (the stand-ins fit it).
 */
export function swapRecipe(
  state: GameState,
  hiker: Hiker,
  type: ItemTypeName,
  tier?: number,
): Recipe | undefined {
  if (type === 'trinket') return undefined;
  const subs = recipeSubs(state, hiker, type);
  const recipe = subs && craftRecipe(state, hiker, type, undefined, tier);
  if (!recipe?.some((part) => part.subs?.length)) return undefined;
  return recipe.map((part) => (part.subs?.length ? { ...part, ids: [...part.subs] } : part));
}

/** The recipe a star key names, or undefined. */
export function starredRecipe(state: GameState, key: string): Recipe | undefined {
  const [kind, a, b] = key.split(':');
  if (kind === 'bp' && a) return ITEMS[a]?.recipe;
  const tier = Number(b);
  if (kind === 'basic' && a && (CRAFT_TYPES as readonly string[]).includes(a) && tier >= 1) {
    return basicRecipe(state, a as ItemTypeName, tier);
  }
  return undefined;
}

/**
 * How much the party wants to keep a resource, for auto-fill: 0 spare, 1 a
 * starred recipe names it, 2 it's starred itself. Stars are favorites: they
 * only change which resources auto-fill reaches for first.
 */
function keepRank(state: GameState): (id: ResourceId) => number {
  const starred = new Set(state.starred?.resources ?? []);
  const named = new Set<string>();
  for (const key of state.starred?.recipes ?? []) {
    for (const part of starredRecipe(state, key) ?? []) {
      for (const id of part.ids ?? []) named.add(id);
    }
  }
  return (id) => (starred.has(id) ? 2 : named.has(id) ? 1 : 0);
}

/** Named resources first, then node groups, then "any". */
const rank = (p: RecipePart) => (p.ids ? 0 : p.any ? 2 : 1);

/** Why these spaces don't pay this recipe, if they don't. */
export function paymentReason(
  state: GameState,
  crafter: Hiker,
  recipe: Recipe,
  slots: readonly (PaidSlot | null)[],
): string | undefined {
  const parts = spaceParts(recipe);
  if (slots.length !== parts.length) return 'Every space needs a resource.';
  const missing = slots.filter((s) => !s).length;
  if (missing) return `Needs ${missing} more resource${missing === 1 ? '' : 's'} on this tile.`;
  const pool = craftPool(state, crafter);
  const used = new Map<string, number>();
  for (const [k, slot] of slots.entries()) {
    if (!slot) continue;
    const part = recipe[parts[k] ?? 0];
    if (!part || !fitsPart(part, slot.resource)) return 'That resource doesn’t fit that space.';
    const giver = pool.find((h) => h.id === slot.from);
    if (!giver) return 'Only hikers on this tile can chip in.';
    const key = `${slot.from}:${slot.resource}`;
    used.set(key, (used.get(key) ?? 0) + 1);
    if ((used.get(key) ?? 0) > (giver.inventory.resources[slot.resource] ?? 0)) {
      return `${giver.name} doesn’t have that many.`;
    }
  }
  for (const [i, part] of recipe.entries()) {
    // A Resource Pack's 5 come from one node.
    if (part.sameNode) {
      const nodes = new Set(
        slots.filter((s, k) => parts[k] === i && !!s).map((s) => nodeOf(s!.resource)),
      );
      if (nodes.size > 1) return 'They all have to come from the same node.';
    }
    if (part.different) {
      const paid = slots.filter((s, k) => parts[k] === i && !!s).map((s) => s!.resource);
      if (new Set(paid).size < paid.length) return 'They all have to be different.';
    }
  }
  // A key part is 2 (or more) of the same resource (Wyatt, Nov 13). Stand-ins can mix in.
  for (const [i, part] of recipe.entries()) {
    if (!part.ids || part.ids.length < 2 || part.mix) continue;
    const kinds = new Set(
      slots
        .filter((s, k) => parts[k] === i && !!s && !part.subs?.includes(s.resource))
        .map((s) => s?.resource),
    );
    if (kinds.size > 1) return 'The key resource has to be all the same one.';
  }
  return undefined;
}

/** Takes what the spaces name from each hiker. */
export function spend(state: GameState, slots: readonly PaidSlot[]): void {
  for (const s of slots) {
    const h = state.hikers.find((x) => x.id === s.from);
    if (!h) continue;
    const left = (h.inventory.resources[s.resource] ?? 0) - 1;
    if (left > 0) h.inventory.resources[s.resource] = left;
    else delete h.inventory.resources[s.resource];
  }
}

/** Everything that changes this craft, added up. */
export interface CraftSetup {
  luck: number;
  /** Flips in a general recipe's 3×3 deal: 3, plus 1 for each card a bonus would draw. */
  flips: number;
  quality: number;
  durability: number;
  /** The crafter's Quality limit for each item tier (Skill Trail steps); 5 when none. */
  limit: (tier: number) => number;
  mods: CraftModifier[];
  /** Chaotic Crafter: a card's chance to be another type, and what it gains then. */
  otherType?: { chance: number; quality: number; tiers: number };
  /** A card's chance to be a tier higher (Artist III raises it; 44-phase-12g.md, section 13). */
  higher?: number;
  /** Wine Expert: food cards turning into drinks (or, switched off, drinks into food). */
  swap?: NonNullable<CraftModifier['swap']>;
  /** Every card dealt comes this many tiers higher, never above IV (Magic Hammer). */
  tiers?: number;
  /** How much likelier some items are in the deal (Seen Some Things), all multiplied. */
  weights?: Partial<Record<ItemId, number>>;
  /** Some items' own Quality bonus, before the limit (Seen Some Things), all added. */
  itemQuality?: Partial<Record<ItemId, number>>;
  /** A higher card's chance to be two tiers higher, never above IV (Software Engineer III). */
  twoUp?: number;
  /** The chance one card turned over is swapped for one a tier higher (Software Engineer II). */
  swapUp?: number;
  /** Art Gallery: each card's chance to start face up, and what Quality it gains then. */
  faceUp?: NonNullable<CraftModifier['faceUp']>;
  /** Up to Interpretation: cards that turn into another type. */
  change?: NonNullable<CraftModifier['change']>;
}

/** `blueprint`: the craft makes this blueprint (Follows the Instructions; 58, section 4). */
export function craftSetup(
  state: GameState,
  hiker: Hiker,
  type: ItemTypeName,
  blueprint?: ItemId,
): CraftSetup {
  const mods = craftModifiers(state, hiker, {
    type,
    tileId: hiker.tileId,
    ...(blueprint ? { blueprint } : {}),
  });
  const sum = (k: 'luck' | 'cards' | 'quality' | 'durability' | 'tiers' | 'higherPlus') =>
    mods.reduce((n, m) => n + (m[k] ?? 0), 0);
  const tiers = sum('tiers');
  const best = (k: 'twoUp' | 'swapUp') => Math.max(0, ...mods.map((m) => m[k] ?? 0));
  const D = C.deal;
  return {
    luck: sum('luck'),
    // Anything that "draws another card" gives 1 more flip instead (37, section 4).
    // The station's Workbench gives more on top (50, section 5), up to the 9 cards.
    flips: Math.max(
      1,
      Math.min(
        D.maxFlips,
        D.flips + sum('cards') + (atWorkbench(state, hiker) ? BALANCE.station.workbenchFlips : 0),
      ),
    ),
    quality: sum('quality'),
    durability: sum('durability'),
    limit: (tier) => {
      const limit = craftQualityLimit(state, hiker, type, tier);
      // The catalogue's extra tier is made at Quality 2 or less (Claude's call).
      const base = baseCraftTier(hiker, type, state);
      const caught = craftTierBonus(state, hiker, type) > 0 && tier === base + 1;
      return caught ? Math.min(limit, BALANCE.items.catalogue.quality) : limit;
    },
    mods,
    ...(tiers > 0 ? { tiers } : {}),
    ...otherTypeOf(mods),
    ...higherOf(mods, sum('higherPlus')),
    ...swapOf(mods),
    ...perItemOf(mods),
    ...(best('twoUp') > 0 ? { twoUp: best('twoUp') } : {}),
    ...(best('swapUp') > 0 ? { swapUp: best('swapUp') } : {}),
    ...bestOf(mods, 'faceUp', (m) => m.chance),
    ...bestOf(mods, 'change', (m) => m.count),
  };
}

/** The modifier with the most of something (Art Gallery's chance, Up to Interpretation's cards). */
function bestOf<K extends 'faceUp' | 'change'>(
  mods: readonly CraftModifier[],
  key: K,
  size: (m: NonNullable<CraftModifier[K]>) => number,
): Partial<Pick<CraftSetup, K>> {
  const all = mods.flatMap((m) => (m[key] ? [m[key]!] : []));
  if (!all.length) return {};
  const best = all.reduce((a, b) => (size(b) > size(a) ? b : a));
  return { [key]: best } as Partial<Pick<CraftSetup, K>>;
}

/** The per-item weights (multiplied) and Quality (added) among the modifiers (Seen Some Things). */
function perItemOf(mods: readonly CraftModifier[]): Pick<CraftSetup, 'weights' | 'itemQuality'> {
  const weights: Partial<Record<ItemId, number>> = {};
  const itemQuality: Partial<Record<ItemId, number>> = {};
  for (const m of mods) {
    for (const [id, w] of Object.entries(m.weights ?? {}))
      weights[id] = (weights[id] ?? 1) * (w ?? 1);
    for (const [id, q] of Object.entries(m.itemQuality ?? {})) {
      itemQuality[id] = (itemQuality[id] ?? 0) + (q ?? 0);
    }
  }
  return {
    ...(Object.keys(weights).length ? { weights } : {}),
    ...(Object.keys(itemQuality).length ? { itemQuality } : {}),
  };
}

/**
 * The best chance of a card a tier higher among the modifiers (Artist III),
 * if any, with the points that add to it (Strong Starter II; 58, section 1)
 * on top of the best or the usual chance.
 */
function higherOf(mods: readonly CraftModifier[], plus: number): Pick<CraftSetup, 'higher'> {
  const best = Math.max(0, ...mods.map((m) => m.higher ?? 0));
  if (plus > 0) return { higher: Math.min(1, Math.max(C.higher, best) + plus) };
  return best > 0 ? { higher: best } : {};
}

/** The best Wine Expert swap among the modifiers, if any. */
function swapOf(mods: readonly CraftModifier[]): Pick<CraftSetup, 'swap'> {
  const best = mods
    .flatMap((m) => (m.swap ? [m.swap] : []))
    .sort((a, b) => b.chance - a.chance || b.quality - a.quality || b.tiers - a.tiers)[0];
  return best ? { swap: best } : {};
}

/** The best Chaotic Crafter among the modifiers, if any. */
function otherTypeOf(mods: readonly CraftModifier[]): Pick<CraftSetup, 'otherType'> {
  const best = mods
    .flatMap((m) => (m.otherType ? [m.otherType] : []))
    .sort((a, b) => b.chance - a.chance || b.quality - a.quality || b.tiers - a.tiers)[0];
  return best ? { otherType: best } : {};
}

/**
 * A crafted item's Quality: the Luck-shifted roll, plus any bonus, up to 5;
 * then lowered to the crafter's Quality limit for its tier, if any (applied
 * last, so a bonus never lifts it over: 37, section 3).
 */
export function craftQuality(
  rng: RngState,
  itemId: ItemId,
  setup: CraftSetup,
): Quality | undefined {
  const def = ITEMS[itemId];
  if (!def || !hasQuality(def)) return undefined;
  if (def.fixedQuality) return def.fixedQuality;
  const own = setup.itemQuality?.[itemId] ?? 0;
  const rolled = Math.min(5, rollQuality(rng, setup.luck) + setup.quality + own);
  return Math.max(1, Math.min(rolled, setup.limit(def.tier))) as Quality;
}

/** How many entries an item has in a deal or find (a Resource Pack has 2). */
export const dealEntries = (def: { rollsNode?: { entries: number } }): number =>
  def.rollsNode?.entries ?? 1;

/**
 * A card in a deal. `raised`: a tier higher than it would have been (Magic
 * Hammer). `faceUp`: it started face up and needs no flip (Art Gallery).
 * `interpreted`: Up to Interpretation changed its type (its back says CHANGED).
 */
export type DealtCard = {
  itemId: ItemId;
  quality?: Quality;
  changed?: true;
  raised?: true;
  faceUp?: true;
  interpreted?: true;
};

/**
 * A general recipe's deal (37-item-tiers.md, section 4): 9 cards face down,
 * each an item of the crafter's tier, a tier higher now and then (never a V),
 * never "Not crafted" ones. Different items while there are enough, then
 * repeats. Each card's Quality is rolled now, so it shows when it's flipped.
 * A Magic Hammer raises every card a tier, never past IV (53-dec-7, section
 * 20); a card it raised is marked, so its Mana is spent only then.
 */
export function dealCraft(
  state: GameState,
  type: ItemTypeName,
  tier: number,
  setup: CraftSetup,
  cards: number = C.deal.cards,
): DealtCard[] {
  const out: DealtCard[] = [];
  const up = setup.tiers ?? 0;
  // Custom's Better Crafting Luck (56-custom-black-diamond-and-shop.md, section 9.7).
  const luck = customHelper(state, 'betterCraftingLuck')
    ? BALANCE.custom.effects.betterCrafting
    : undefined;
  for (let i = 0; i < cards; i++) {
    // A trinket card rolls its own tier (44-phase-12g.md, section 7.3).
    const higher = Math.max(C.higher, setup.higher ?? 0, luck?.higher ?? 0);
    // Software Engineer III (58, section 1): a higher card is now and then two higher.
    const rise = (): number => (setup.twoUp && roll(state.rng, setup.twoUp) ? 2 : 1);
    const plain =
      type === 'trinket'
        ? trinketTier(state.rng, luck?.trinketTierOdds)
        : Math.min(C.maxTier, roll(state.rng, higher) ? tier + rise() : tier);
    const want = Math.min(C.maxTier, plain + up);
    const dealt = dealtCard(state, type, want, setup, out);
    if (!dealt) break;
    // Raised: above what it would have been without the Hammer (Chaotic
    // Crafter's and Wine Expert's own tiers counted in both).
    const made = ITEMS[dealt.card.itemId]?.tier ?? 0;
    const raised = made > Math.min(C.maxTier, plain + dealt.extra);
    out.push(raised ? { ...dealt.card, raised: true } : dealt.card);
  }
  if (setup.change) interpret(state, type, tier, setup.change, out);
  if (setup.faceUp) turnFaceUp(state, setup.faceUp, setup, out);
  return out;
}

/**
 * Up to Interpretation (77-new-hikers-citro-tub-and-sounds.md, section 2.3):
 * this many random cards become an item of another type (never a trinket, nor
 * the deal's type) at the deal's tier plus IV's tiers (a trinket deal: the
 * card's own), never above IV, at the rolled Quality plus the change (never
 * below 1), or 5 with IV's Level 2. Their backs show their new type.
 * TODO(wyatt): 77 §13, the other types are never trinkets.
 */
function interpret(
  state: GameState,
  type: ItemTypeName,
  tier: number,
  change: NonNullable<CraftSetup['change']>,
  out: DealtCard[],
): void {
  const types = CRAFT_TYPES.filter((t) => t !== type && t !== 'trinket');
  if (!types.length || change.count <= 0) return;
  const which = shuffle(
    state.rng,
    out.map((_, i) => i),
  ).slice(0, change.count);
  for (const i of which) {
    const card = out[i];
    if (!card) continue;
    const at = type === 'trinket' ? (ITEMS[card.itemId]?.tier ?? 1) : tier;
    const to = pick(state.rng, types);
    let all: ItemDef[] = [];
    for (let t = Math.min(C.maxTier, at + change.tiers); t >= 1 && !all.length; t--) {
      all = craftableItems(to, t, state);
    }
    if (!all.length) continue;
    const itemId = pick(state.rng, all).id;
    const def = ITEMS[itemId];
    const rolled = def && hasQuality(def) && !def.fixedQuality ? rollQuality(state.rng, 0) : 0;
    const quality =
      !def || !hasQuality(def)
        ? undefined
        : def.fixedQuality
          ? def.fixedQuality
          : ((change.quality5 ? 5 : Math.max(1, Math.min(5, rolled + change.quality))) as Quality);
    out[i] = { itemId, ...(quality ? { quality } : {}), changed: true, interpreted: true };
  }
}

/**
 * Art Gallery (77, section 2.2): each card's chance to start face up, with
 * Art Gallery II's Quality on top: never above 5, nor above the crafter's
 * limit for its tier (a changed card's limit is 5, as Chaotic Crafter's).
 */
function turnFaceUp(
  state: GameState,
  faceUp: NonNullable<CraftSetup['faceUp']>,
  setup: CraftSetup,
  out: DealtCard[],
): void {
  for (const [i, card] of out.entries()) {
    if (!roll(state.rng, Math.min(1, faceUp.chance))) continue;
    const def = ITEMS[card.itemId];
    const limit = card.interpreted || !def ? 5 : setup.limit(def.tier);
    const quality =
      card.quality && faceUp.quality > 0 && !def?.fixedQuality
        ? (Math.max(card.quality, Math.min(5, limit, card.quality + faceUp.quality)) as Quality)
        : card.quality;
    out[i] = { ...card, ...(quality ? { quality } : {}), faceUp: true };
  }
}

/**
 * Software Engineer II (58, section 1): at the setup's chance, which of the
 * hiker's flips (0 for the first) turns over a random item a tier above the
 * deal's in place of its card, and that card. Nothing at Tier IV, or with
 * nothing a tier up. Rolled with the deal, so a reload turns over the same.
 */
export function rollSwapUp(
  state: GameState,
  type: ItemTypeName,
  tier: number,
  setup: CraftSetup,
  flips: number,
): { flip: number; card: DealtCard } | undefined {
  if (!setup.swapUp || type === 'trinket' || tier >= C.maxTier || flips < 1) return undefined;
  if (setup.swapUp < 1 && !roll(state.rng, setup.swapUp)) return undefined;
  const all = craftableItems(type, tier + 1, state);
  if (!all.length) return undefined;
  const itemId = pick(state.rng, all).id;
  const quality = craftQuality(state.rng, itemId, setup);
  const flip = int(state.rng, 0, flips - 1);
  return { flip, card: { itemId, ...(quality ? { quality } : {}), changed: true } };
}

/**
 * One card of a deal at this tier (falling back a tier when there's nothing
 * at it), and the tiers a Wine Expert or Chaotic Crafter swap added to it.
 */
function dealtCard(
  state: GameState,
  type: ItemTypeName,
  want: number,
  setup: CraftSetup,
  out: readonly DealtCard[],
): { card: DealtCard; extra: number } | undefined {
  let all: ItemDef[] = [];
  for (let t = want; t >= 1 && !all.length; t--) all = craftableItems(type, t, state);
  if (!all.length) return undefined;
  const fresh = all.filter((d) => !out.some((o) => o.itemId === d.id));
  const from = fresh.length ? fresh : all;
  const itemId = weightedPick(
    state.rng,
    from.map((d) => ({ item: d.id, weight: dealEntries(d) * (setup.weights?.[d.id] ?? 1) })),
  );
  const quality = craftQuality(state.rng, itemId, setup);
  // Wine Expert (44-phase-12g.md, section 13): a food card becomes a drink of
  // the same tier (switched off, a drink becomes food), with its bonus.
  const swap = setup.swap;
  const isDrink = !!ITEMS[itemId]?.drink;
  if (
    type === 'food' &&
    swap &&
    isDrink === (swap.from === 'drink') &&
    roll(state.rng, swap.chance)
  ) {
    const turned = swappedCard(state, want, swap, setup);
    if (turned) return { card: turned, extra: swap.tiers };
  }
  // Chaotic Crafter (42-phase-12e.md, section 20): a random item of another type.
  const other = setup.otherType;
  if (other && roll(state.rng, other.chance)) {
    const swapped = otherTypeCard(state, type, want, other, setup);
    if (swapped) return { card: swapped, extra: other.tiers };
  }
  return { card: { itemId, ...(quality ? { quality } : {}) }, extra: 0 };
}

/**
 * Wine Expert's card: food of the other kind (a drink, or switched off a
 * food) at this tier plus its tiers, with its Quality bonus; never above
 * Quality 5 or Tier IV.
 */
function swappedCard(
  state: GameState,
  tier: number,
  swap: NonNullable<CraftSetup['swap']>,
  setup: CraftSetup,
): { itemId: ItemId; quality?: Quality; changed: true } | undefined {
  const wantDrink = swap.from === 'food';
  let all: ItemDef[] = [];
  for (let t = Math.min(C.maxTier, tier + swap.tiers); t >= 1 && !all.length; t--) {
    all = craftableItems('food', t, state).filter((d) => !!d.drink === wantDrink);
  }
  if (!all.length) return undefined;
  const itemId = pick(state.rng, all).id;
  const rolled = craftQuality(state.rng, itemId, setup);
  const quality = rolled ? (Math.min(5, rolled + swap.quality) as Quality) : undefined;
  return { itemId, ...(quality ? { quality } : {}), changed: true };
}

/**
 * A trinket card's tier, I to IV, by BALANCE.items.craft.trinketTierOdds (or
 * Better Crafting Luck's odds).
 */
export function trinketTier(rng: RngState, odds: readonly number[] = C.trinketTierOdds): number {
  return weightedPick(
    rng,
    odds.map((weight, i) => ({ item: i + 1, weight })),
  );
}

/** A card of another type, at this tier plus Chaotic Crafter III's tiers (never above IV). */
function otherTypeCard(
  state: GameState,
  type: ItemTypeName,
  tier: number,
  other: NonNullable<CraftSetup['otherType']>,
  setup: CraftSetup,
): { itemId: ItemId; quality?: Quality; changed: true } | undefined {
  const types = CRAFT_TYPES.filter((t) => t !== type && t !== 'trinket');
  const to = pick(state.rng, types);
  let all: ItemDef[] = [];
  for (let t = Math.min(C.maxTier, tier + other.tiers); t >= 1 && !all.length; t--) {
    all = craftableItems(to, t, state);
  }
  if (!all.length) return undefined;
  const itemId = pick(state.rng, all).id;
  const rolled = craftQuality(state.rng, itemId, { ...setup, limit: () => 5 });
  const quality = rolled ? (Math.min(5, rolled + other.quality) as Quality) : undefined;
  return { itemId, ...(quality ? { quality } : {}), changed: true };
}
