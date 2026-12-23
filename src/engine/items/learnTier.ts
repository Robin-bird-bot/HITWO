/**
 * Learning the next tier by crafting (58-hikers-unlocks-and-crafters.md,
 * section 12.2): each hiker counts what they craft on this hike, by type and
 * tier (`hiker.crafted`). When they've crafted BALANCE.items.craft.learnAfter
 * items of a type at Tier N, they craft that type at Tier N+1 for the rest of
 * the hike, never above IV. Blueprint crafts count; trinkets are a type of
 * their own.
 *
 * Their crafting tier for a type is the highest of this, their traits and I;
 * the Workbench and a catalogue still add 1 on top (items/craft.ts). Traits'
 * Quality limits apply only to tiers the hiker has from traits
 * (`craftQualityLimit`).
 */
import { BALANCE } from '../../config/balance';
import { pushEvent } from '../log';
import type { GameState, Hiker, ItemTypeName } from '../types';

const C = BALANCE.items.craft;

/**
 * The types crafting teaches tiers for. A trinket's tier is rolled whoever
 * crafts it (44-phase-12g.md, section 7.3), so trinkets are counted (their own
 * type) but teach nothing. Claude's call (58, section 27). TODO(wyatt).
 */
export const TIER_TYPES: readonly ItemTypeName[] = ['tool', 'clothes', 'food', 'shelter'];

type Counted = Pick<Hiker, 'crafted'>;

/** How many items of this type this hiker crafted at this tier on this hike. */
export const craftedAt = (hiker: Counted, type: ItemTypeName, tier: number): number =>
  hiker.crafted?.[type]?.[tier] ?? 0;

/** The tier crafting has taught this hiker for this type (Tier I before any). */
export function learnedCraftTier(hiker: Counted, type: ItemTypeName): number {
  if (!TIER_TYPES.includes(type)) return C.startTier;
  let tier = C.startTier;
  for (const [t, n] of Object.entries(hiker.crafted?.[type] ?? {})) {
    if ((n ?? 0) >= C.learnAfter) tier = Math.max(tier, Number(t) + 1);
  }
  return Math.min(C.maxTier, tier);
}

/**
 * A hiker's own tier for a type, without traits, a Workbench or a catalogue:
 * what crafting taught them (or a tier the debug panel set), at least Tier I.
 */
export const ownTier = (hiker: Pick<Hiker, 'crafted' | 'craftTier'>, type: ItemTypeName): number =>
  Math.min(
    C.maxTier,
    Math.max(hiker.craftTier?.[type] ?? C.startTier, learnedCraftTier(hiker, type)),
  );

/**
 * Counts an item this hiker just crafted, and when it teaches them the next
 * tier, says so (the craft window's banner and the trail log).
 */
export function countCraftedTier(
  state: GameState,
  hiker: Hiker,
  type: ItemTypeName,
  tier: number,
): void {
  const before = learnedCraftTier(hiker, type);
  const counts = ((hiker.crafted ??= {})[type] ??= {});
  counts[tier] = (counts[tier] ?? 0) + 1;
  const after = learnedCraftTier(hiker, type);
  if (after <= before) return;
  pushEvent(state, {
    kind: 'craftTierLearned',
    hikerId: hiker.id,
    itemType: type,
    tier: after,
    crafted: counts[tier] ?? 0,
  });
}

/** Counts a Present this hiker made, under `present` (85, section 2.1): it teaches no tier. */
export function countCraftedPresent(hiker: Hiker, tier: number): void {
  const counts = ((hiker.crafted ??= {}).present ??= {});
  counts[tier] = (counts[tier] ?? 0) + 1;
}
