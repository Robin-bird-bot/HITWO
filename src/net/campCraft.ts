/**
 * Cooking and making at the Trailhead (87-online-co-op.md, section 2.3): a
 * player's pouch, the recipes their pass has seen in the Gallery, and paying
 * one from the pouch. It's all for the lobby: nothing here goes into the
 * hike. Pure.
 */
import { BALANCE } from '../config/balance';
import { ART_ITEMS } from '../content/artGallery';
import { RESOURCES } from '../content/resources';
import type { ItemDef } from '../engine/effects';
import type { Recipe, RecipePart } from '../engine/items/recipe';
import type { Quality } from '../engine/items/quality';
import type { NodeType, ResourceId } from '../engine/types';

const T = BALANCE.online.trailhead;

/** Something made here: the item and its Quality. */
export interface Made {
  id: string;
  q: Quality;
}

export interface Pouch {
  finds: Readonly<Partial<Record<ResourceId, number>>>;
  made: readonly Made[];
}

export const emptyPouch = (): Pouch => ({ finds: {}, made: [] });

/** The camp kitchen makes food; the workbench, these. */
export const BENCH_TYPES = ['tool', 'clothes', 'shelter'] as const;
export type CampType = 'food' | (typeof BENCH_TYPES)[number];

/** Finds go in up to [9] of each: the pouch after, and how many fit. */
export function putFind(pouch: Pouch, res: ResourceId, n: number): { pouch: Pouch; got: number } {
  const have = pouch.finds[res] ?? 0;
  const got = Math.max(0, Math.min(n, T.pouchMax - have));
  return got
    ? { pouch: { ...pouch, finds: { ...pouch.finds, [res]: have + got } }, got }
    : { pouch, got };
}

export interface CampRecipes {
  /** The items of the type the pass has seen, by tier, then name. */
  seen: readonly ItemDef[];
  /** How many more there are to find. */
  hidden: number;
}

/** The recipes of a type the pass has seen (`record.seenItems`; everything where debug shows it all). */
export function recipesFor(type: CampType, seenItems: readonly string[], all = false): CampRecipes {
  const items = ART_ITEMS.filter((d) => d.type === type && !!d.recipe?.length);
  const has = new Set(seenItems);
  const seen = all ? items : items.filter((d) => has.has(d.id));
  return { seen, hidden: items.length - seen.length };
}

const NODE_OF = new Map(RESOURCES.map((r) => [r.id, r.node]));
const IDS = RESOURCES.map((r) => r.id);

/** How many of each kind are left to pay with. */
type Finds = ReadonlyMap<ResourceId, number>;
export type Payment = Partial<Record<ResourceId, number>>;

/** Which resources can go into a part. */
function poolOf(part: RecipePart): readonly ResourceId[] {
  if (part.ids) return part.ids;
  if (part.nodes) return IDS.filter((id) => part.nodes!.includes(NODE_OF.get(id)!));
  return IDS;
}

/** Named parts pay first, then those that want a node, then ANY. */
const rank = (p: RecipePart): number => (p.ids ? 0 : p.nodes ? 1 : 2);

/** The kinds a part takes from, most of it in the pouch first, or null when it's short. */
function pickFrom(part: RecipePart, left: Finds): ResourceId[] | null {
  const has = (id: ResourceId) => left.get(id) ?? 0;
  const most = (ids: readonly ResourceId[]) => [...ids].sort((a, b) => has(b) - has(a));
  const sum = (ids: readonly ResourceId[]) => ids.reduce((n, id) => n + has(id), 0);
  const pool = poolOf(part);
  if (part.sameNode) {
    // One kind: the node there's most of.
    const byNode = new Map<NodeType, ResourceId[]>();
    for (const id of pool) {
      const node = NODE_OF.get(id)!;
      byNode.set(node, [...(byNode.get(node) ?? []), id]);
    }
    const best = [...byNode.values()].sort((a, b) => sum(b) - sum(a))[0] ?? [];
    return sum(best) >= part.n ? most(best) : null;
  }
  if (part.ids && !part.mix) {
    // "Metal or Wood": all one of them.
    const [id] = most(pool);
    return id && has(id) >= part.n ? [id] : null;
  }
  return sum(pool) >= part.n ? most(pool) : null;
}

/** What a recipe takes from the pouch, or null when it's short. */
export function payFor(finds: Pouch['finds'], recipe: Recipe): Payment | null {
  const left = new Map(IDS.map((id) => [id, finds[id] ?? 0]));
  const take: Payment = {};
  const spend = (id: ResourceId, n: number) => {
    left.set(id, (left.get(id) ?? 0) - n);
    take[id] = (take[id] ?? 0) + n;
  };
  for (const part of [...recipe].sort((a, b) => rank(a) - rank(b))) {
    if (part.any && !part.different) {
      // One at a time, always from what's left most of.
      for (let i = 0; i < part.n; i++) {
        const [id] = pickFrom({ n: 1, any: true }, left) ?? [];
        if (!id) return null;
        spend(id, 1);
      }
      continue;
    }
    const from = pickFrom(part, left);
    if (!from) return null;
    let need = part.n;
    for (const id of from) {
      const n = Math.min(need, left.get(id) ?? 0, part.different ? 1 : need);
      if (n > 0) spend(id, n);
      need -= n;
      if (!need) break;
    }
    if (need) return null;
  }
  return take;
}

/** An item's Quality here: its own fixed one, or the one picked. */
export const qualityFor = (def: ItemDef, picked: Quality): Quality => def.fixedQuality ?? picked;

/** Making it: the pouch after, or null when it's short. */
export function make(pouch: Pouch, def: ItemDef, picked: Quality): Pouch | null {
  const take = def.recipe ? payFor(pouch.finds, def.recipe) : null;
  if (!take) return null;
  const finds = { ...pouch.finds };
  for (const [id, n] of Object.entries(take) as [ResourceId, number][]) {
    finds[id] = (finds[id] ?? 0) - n;
  }
  return { finds, made: [...pouch.made, { id: def.id, q: qualityFor(def, picked) }] };
}

/** Eaten or given away: out of the pouch. */
export const without = (pouch: Pouch, at: number): Pouch => ({
  ...pouch,
  made: pouch.made.filter((_, i) => i !== at),
});

export const withMade = (pouch: Pouch, made: Made): Pouch => ({
  ...pouch,
  made: [...pouch.made, made],
});
