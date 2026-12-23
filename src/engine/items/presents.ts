/**
 * Presents (85-holiday-hikers-skill-trails.md, section 2).
 *
 * - **Making one** is a craft with a recipe a step teaches (`presentRecipes`):
 *   Red takes resources of one node, Yellow 3 of the same (or pairs), Purple
 *   all different ones, and Green a Present and a few resources. The spaces
 *   are paid as a craft's: the maker's own resources first, then the others'
 *   on the tile. Its Quality is a craft's roll plus the step's bonus, lowered
 *   last to the step's limit (Yellow: always 5).
 * - **Opening one** deals cards like crafting's (Red, Purple, Green, and
 *   Yellow with Grammy's fourth step), or gives its item at once (Yellow,
 *   Black). Everything is at the Present's tier: any item a Present can hold,
 *   never another Present or an event-only item.
 */
import { BALANCE } from '../../config/balance';
import { ITEMS, offeredItems, type ItemsView } from '../../content/items';
import { GREEN_RESOURCES, insideOf, PRESENT_ID, PRESENT_LOOK } from '../../content/items/presents';
import { RESOURCES } from '../../content/resources';
import {
  craftModifiers,
  presentRecipesFor,
  type ItemDef,
  type ItemType,
  type PresentCost,
  type PresentRecipe,
} from '../effects';
import { pick, roll, shuffle, weightedPick } from '../rng';
import {
  PRESENT_TYPES,
  type GameState,
  type Hiker,
  type ItemInstance,
  type NodeType,
  type OpenPresent,
  type PaidSlot,
  type PendingCraft,
  type PresentColor,
  type PresentInside,
  type PresentKept,
  type PresentTier,
  type PresentType,
  type ResourceId,
} from '../types';
import { autoPay, craftPool, dealEntries } from './craft';
import { makeItem, rollQuality } from './make';
import { hasQuality, type Quality } from './quality';
import type { Recipe } from './recipe';

const ALL: readonly ResourceId[] = RESOURCES.map((r) => r.id);
const NODES: readonly NodeType[] = ['forest', 'river', 'wildlife', 'mountain'];
const nodeOfResource = (id: ResourceId) => RESOURCES.find((r) => r.id === id)?.node;

export const isPresent = (item: Pick<ItemInstance, 'itemId'> | undefined): boolean =>
  !!item && ITEMS[item.itemId]?.type === 'present';

/** A new Present, with this inside. */
export const makePresent = (
  state: GameState,
  inside: PresentInside,
  prefix = 'present',
): ItemInstance => ({ ...makeItem(state, PRESENT_ID, { prefix }), present: { ...inside } });

// ── Making ─────────────────────────────────────────────────────────────────

/** What the player picked for a Present: each kind reads its own. */
export interface PresentPicks {
  /** Red: which node's resources. */
  node?: NodeType;
  /** Yellow: which resource, one for each group of them. */
  resources?: readonly ResourceId[];
  /** Green: what it's full of, and the Present it's made from. */
  itemType?: PresentType;
  presentUid?: string;
}

/** The recipe this hiker's steps teach for a color and tier, or undefined. */
export const presentRecipe = (
  state: GameState,
  maker: Hiker,
  color: PresentColor,
  tier: PresentTier,
): PresentRecipe | undefined =>
  presentRecipesFor(state, maker).find(
    // A Green one is the tier of the Present it's made from.
    (r) => r.color === color && (r.tier === tier || r.tier === null),
  );

/** How much of each resource the maker and the others here have together. */
function poolTotals(state: GameState, maker: Hiker): Map<ResourceId, number> {
  const out = new Map<ResourceId, number>();
  for (const h of craftPool(state, maker)) {
    for (const [id, n] of Object.entries(h.inventory.resources)) {
      out.set(id, (out.get(id) ?? 0) + (n ?? 0));
    }
  }
  return out;
}

/** Resources there are `n` of here: the maker's own most first. */
export function sameResourceChoices(state: GameState, maker: Hiker, n: number): ResourceId[] {
  const totals = poolTotals(state, maker);
  const own = (id: ResourceId) => maker.inventory.resources[id] ?? 0;
  return ALL.filter((id) => (totals.get(id) ?? 0) >= n).sort(
    (a, b) =>
      Math.min(own(b), n) - Math.min(own(a), n) ||
      (totals.get(b) ?? 0) - (totals.get(a) ?? 0) ||
      ALL.indexOf(a) - ALL.indexOf(b),
  );
}

/** Nodes there are `n` resources of here: the maker's own most first. */
export function oneNodeChoices(state: GameState, maker: Hiker, n: number): NodeType[] {
  const totals = poolTotals(state, maker);
  const sum = (node: NodeType, have: (id: ResourceId) => number) =>
    ALL.filter((id) => nodeOfResource(id) === node).reduce((t, id) => t + have(id), 0);
  const all = (node: NodeType) => sum(node, (id) => totals.get(id) ?? 0);
  const own = (node: NodeType) => sum(node, (id) => maker.inventory.resources[id] ?? 0);
  return NODES.filter((node) => all(node) >= n).sort(
    (a, b) =>
      Math.min(own(b), n) - Math.min(own(a), n) ||
      all(b) - all(a) ||
      NODES.indexOf(a) - NODES.indexOf(b),
  );
}

/** Presents in the maker's bag a Green one can be made from: any but Black (Claude's call). */
export const greenSources = (maker: Hiker): ItemInstance[] =>
  maker.inventory.bag.filter((i) => isPresent(i) && insideOf(i).color !== 'black');

/** A Green Present's resources: how many, for this type. */
export const greenCost = (cost: Extract<PresentCost, { kind: 'green' }>, type: PresentType) =>
  Math.max(1, BALANCE.presents.green.cost[type] - cost.less);

/**
 * A recipe's spaces for these picks (the best ones when the player hasn't
 * picked), or undefined when there's nothing here to pick from.
 */
export function presentParts(
  state: GameState,
  maker: Hiker,
  recipe: PresentRecipe,
  picks: PresentPicks = {},
): { parts: Recipe; picks: PresentPicks } | undefined {
  const cost = recipe.cost;
  switch (cost.kind) {
    case 'oneNode': {
      const node = picks.node ?? oneNodeChoices(state, maker, cost.n)[0];
      return node ? { parts: [{ n: cost.n, nodes: [node] }], picks: { node } } : undefined;
    }
    case 'same': {
      // 3 of the same is one group; pairs are 2 of each of that many different ones.
      const best = sameResourceChoices(state, maker, cost.n);
      const resources: ResourceId[] = [];
      for (let g = 0; g < cost.groups; g++) {
        const wanted = picks.resources?.[g];
        const id =
          wanted && !resources.includes(wanted)
            ? wanted
            : best.find((r) => !resources.includes(r) && !picks.resources?.includes(r));
        if (id) resources.push(id);
      }
      if (resources.length < cost.groups) return undefined;
      return {
        parts: resources.map((id) => ({ n: cost.n, ids: [id] })),
        picks: { resources },
      };
    }
    case 'different':
      return { parts: [{ n: cost.n, any: true, different: true }], picks: {} };
    case 'green': {
      const partsFor = (t: PresentType): Recipe => [
        { n: greenCost(cost, t), ids: GREEN_RESOURCES[t], mix: true },
      ];
      // Not picked yet: the first type there's enough here for.
      const itemType =
        picks.itemType ??
        PRESENT_TYPES.find((t) => autoPay(state, maker, partsFor(t)).every(Boolean)) ??
        'food';
      const from = greenSources(maker);
      const source = from.find((i) => i.uid === picks.presentUid) ?? from[0];
      if (!source) return undefined;
      return {
        parts: partsFor(itemType),
        picks: { itemType, presentUid: source.uid },
      };
    }
  }
}

/** Why there's nothing to pick for this recipe. */
export function noPicksReason(maker: Hiker, recipe: PresentRecipe): string {
  const cost = recipe.cost;
  switch (cost.kind) {
    case 'oneNode':
      return `Needs ${cost.n} resources of one node here.`;
    case 'same':
      return cost.groups === 1
        ? `Needs ${cost.n} of the same resource here.`
        : `Needs ${cost.groups} pairs of resources here.`;
    case 'different':
      return `Needs ${cost.n} different resources here.`;
    case 'green':
      return `${maker.name} needs a Present to turn into a Green one.`;
  }
}

/** The spaces this pays with: as given, or filled by the game. */
export const presentSlots = (
  state: GameState,
  maker: Hiker,
  parts: Recipe,
  given?: readonly PaidSlot[],
): (PaidSlot | null)[] => (given ? [...given] : autoPay(state, maker, parts));

/**
 * What a new Present has inside: its Quality is a craft's roll (Luck-shifted,
 * with what helps any craft) plus the step's bonus, then the step's limit. A
 * Yellow's is always 5, and a Green's is its source's, less what it loses.
 */
export function rollPresent(
  state: GameState,
  maker: Hiker,
  recipe: PresentRecipe,
  tier: PresentTier,
  green?: { source: PresentInside; type: PresentType },
): PresentInside {
  const kept = recipe.kept ? { kept: structuredClone(recipe.kept) as PresentKept } : {};
  const base = { color: recipe.color, maker: maker.id, ...kept };
  if (green) {
    const quality = Math.max(1, green.source.quality - (recipe.drop ?? 0)) as Quality;
    return { ...base, tier: green.source.tier, quality, type: green.type };
  }
  if (recipe.fixedQuality) return { ...base, tier, quality: recipe.fixedQuality };
  const mods = craftModifiers(state, maker, { type: 'present', tileId: maker.tileId });
  const sum = (k: 'luck' | 'quality') => mods.reduce((n, m) => n + (m[k] ?? 0), 0);
  const rolled = Math.min(5, rollQuality(state.rng, sum('luck')) + sum('quality') + recipe.quality);
  const quality = Math.max(1, Math.min(rolled, recipe.limit)) as Quality;
  return { ...base, tier, quality };
}

// ── Opening ────────────────────────────────────────────────────────────────

const ANY_TYPE: readonly ItemType[] = ['food', 'clothes', 'tool', 'shelter', 'trinket'];

/** Items a Present can hold at a tier (of a type): never a Present, never event-only ones. */
export const presentPool = (tier: number, state?: ItemsView, type?: ItemType): ItemDef[] =>
  offeredItems(state).filter(
    (d) => d.tier === tier && !d.notFound && d.type !== 'present' && (!type || d.type === type),
  );

/** The types of these with anything at this tier (a hike can switch items off). */
const typesAt = <T extends ItemType>(state: GameState, types: readonly T[], tier: number): T[] =>
  types.filter((t) => presentPool(tier, state, t).length > 0);

const weighted = (d: ItemDef) => ({ item: d, weight: dealEntries(d) });

/** This item's Quality in a Present: its own fixed one, the Present's, or none. */
export const qualityInside = (def: ItemDef, quality: Quality): Quality | undefined =>
  !hasQuality(def) ? undefined : (def.fixedQuality ?? quality);

/** Whether an item from it is a tier higher, for this opener (Yellow Present, Levels 2 to 4). */
const higherTier = (state: GameState, opener: Hiker, inside: PresentInside): boolean => {
  const higher = inside.kept?.higher;
  return !!higher && opener.stats.morale >= higher.morale && higher.chance > 0
    ? roll(state.rng, higher.chance)
    : false;
};

const MAX_TIER = BALANCE.items.craft.maxTier;

/** The opener's extra items: one for each line their Morale reaches (Yellow Present II, III). */
export const extraItems = (opener: Hiker, inside: PresentInside): number =>
  (inside.kept?.extras ?? []).filter((morale) => opener.stats.morale >= morale).length;

/** Is this Present opened as a deal of cards? */
export const opensAsDeal = (inside: PresentInside): boolean =>
  inside.color === 'yellow' ? !!inside.kept?.grid : inside.color !== 'black';

/** The item (or items) a Yellow or Black Present gives at once, at its tier. */
export function rollGifts(
  state: GameState,
  opener: Hiker,
  inside: PresentInside,
): { itemId: string; quality?: Quality }[] {
  const n = 1 + extraItems(opener, inside);
  const out: { itemId: string; quality?: Quality }[] = [];
  for (let i = 0; i < n; i++) {
    const tier = Math.min(MAX_TIER, inside.tier + (higherTier(state, opener, inside) ? 1 : 0));
    let pool: ItemDef[] = [];
    for (let t = tier; t >= 1 && !pool.length; t--) pool = presentPool(t, state);
    if (!pool.length) break;
    const def = weightedPick(state.rng, pool.map(weighted));
    const quality = qualityInside(def, inside.quality);
    out.push({ itemId: def.id, ...(quality ? { quality } : {}) });
  }
  return out;
}

/** Each of the 9 cards' type: one for the grid, or by row, or each its own (Purple). */
function cardTypes(state: GameState, inside: PresentInside, cards: number): ItemType[] {
  const { rng } = state;
  if (inside.color === 'purple') {
    const types = typesAt(state, ANY_TYPE, inside.tier);
    return types.length ? Array.from({ length: cards }, () => pick(rng, types)) : [];
  }
  const types = typesAt(state, PRESENT_TYPES, inside.tier);
  if (inside.color === 'green') {
    const type = inside.type ?? 'food';
    return types.includes(type) ? Array.from({ length: cards }, () => type) : [];
  }
  if (!types.length) return [];
  // The rows: the middle one first, then the others when they're another type.
  const order = shuffle(rng, types);
  const type = (i: number) => order[i] ?? order[0]!;
  const rows = [type(0), type(0), type(0)];
  if (inside.kept?.grid === 'rows') {
    rows[0] = type(1);
    rows[2] = type(2);
  }
  if ((inside.kept?.rows ?? 0) >= 1) rows[2] = type(1);
  if ((inside.kept?.rows ?? 0) >= 2) rows[0] = type(2);
  return Array.from({ length: cards }, (_, i) => rows[Math.floor(i / 3)] ?? type(0));
}

/**
 * The Present's deal: 9 cards face down, at its tier and Quality. Different
 * items while there are enough, then repeats, as crafting's.
 */
export function dealPresent(
  state: GameState,
  opener: Hiker,
  inside: PresentInside,
): PendingCraft['options'] {
  const out: PendingCraft['options'] = [];
  for (const type of cardTypes(state, inside, BALANCE.items.craft.deal.cards)) {
    const tier = Math.min(MAX_TIER, inside.tier + (higherTier(state, opener, inside) ? 1 : 0));
    let all: ItemDef[] = [];
    for (let t = tier; t >= 1 && !all.length; t--) all = presentPool(t, state, type);
    if (!all.length) continue;
    const fresh = all.filter((d) => !out.some((o) => o.itemId === d.id));
    const def = weightedPick(state.rng, (fresh.length ? fresh : all).map(weighted));
    const quality = qualityInside(def, inside.quality);
    out.push({ itemId: def.id, ...(quality ? { quality } : {}) });
  }
  return out;
}

/**
 * The Quality of the nth card flipped (1 is the first). A Purple Present's
 * loses 1 with each flip after the first, but for the steady ones, and never
 * goes below 1; every other deal keeps the Present's.
 */
export function flipQuality(
  open: Pick<OpenPresent, 'color' | 'quality' | 'steady'>,
  nth: number,
): Quality {
  if (open.color !== 'purple') return open.quality;
  let lost = 0;
  for (let k = 2; k <= nth; k++) if (!open.steady?.includes(k)) lost++;
  return Math.max(1, open.quality - lost) as Quality;
}

/** "Red Present", for a reason or the log. */
export const colorName = (color: PresentColor): string => `${PRESENT_LOOK[color].name} Present`;
