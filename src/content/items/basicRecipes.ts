/**
 * The general recipes (37-item-tiers.md, section 4; Phase 12c): each type has
 * one key resource (2 or 3 of the same one, picked from a list: Wyatt, Nov 13)
 * plus a broad part (any mix from a wide group), and from Tier II up accent
 * resources too. Trinkets take 5 different resources picked at random, a new
 * set after every trinket, plus their accents. The numbers are in
 * BALANCE.items.craft.general.
 */
import { BALANCE } from '../../config/balance';
import type { ItemType } from '../../engine/effects';
import type { Recipe, RecipePart } from '../../engine/items/recipe';
import type { ResourceId } from '../../engine/types';

const G = BALANCE.items.craft.general;

/** Trinkets: this many different random resources. */
export const TRINKET_RESOURCES = G.trinket.different;

/** A tier's row of a table (Tier I is the first), clamped to the table. */
const rowOf = <T>(rows: readonly T[], tier: number): T | undefined =>
  rows[Math.max(0, Math.min(rows.length - 1, tier - 1))];

/**
 * A type's general recipe at a tier. A trinket's needs its random set
 * (`different`, at least TRINKET_RESOURCES of them).
 */
export function generalRecipe(
  type: Exclude<ItemType, 'present'>,
  tier: number,
  different: readonly ResourceId[] = [],
): Recipe {
  if (type === 'trinket') {
    const row = rowOf(G.trinket.tiers, tier);
    return [
      ...different.slice(0, TRINKET_RESOURCES).map((id): RecipePart => ({ n: 1, ids: [id] })),
      ...(row?.accents ?? []).map((a): RecipePart => ({ n: a.n, ids: a.ids, mix: true })),
    ];
  }
  const t = G[type];
  const row = rowOf(t.tiers, tier);
  if (!row) return [];
  return [
    { n: row.key, ids: t.key },
    ...row.accents.map((a): RecipePart => ({ n: a.n, ids: a.ids, mix: true })),
    { n: row.broad, ...(t.broad.any ? { any: true as const } : { nodes: t.broad.nodes ?? [] }) },
  ];
}
