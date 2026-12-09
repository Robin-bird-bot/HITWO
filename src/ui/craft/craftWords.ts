/**
 * Words for recipes and payments, shared by the Craft window and the station's
 * Workbench.
 */
import { BALANCE } from '../../config/balance';
import { RESOURCES } from '../../content/resources';
import {
  baseCraftTier,
  craftedAt,
  TIER_TYPES,
  type GameState,
  type Hiker,
  type ItemTypeName,
  type PaidSlot,
  type Recipe,
  type RecipePart,
  type ResourceId,
} from '../../engine';
import { NODE_NAME } from '../map/looks';
import { ROMAN, TAB_NAME } from './recipeRows';

export const resName = (id: ResourceId) => RESOURCES.find((r) => r.id === id)?.name ?? id;

/** "Metal or Wood 2, Mountain or Forest 3", "Metal 2, Wood 2, any 2". */
export function recipeWords(recipe: Recipe): string {
  return recipe
    .map((p) =>
      p.ids
        ? `${p.ids.map(resName).join(' or ')} ${p.n}`
        : p.any
          ? `any ${p.n}`
          : `${(p.nodes ?? []).map((n) => NODE_NAME[n]).join(' or ')} ${p.n}`,
    )
    .join(', ');
}

/** "2 METAL OR WOOD", "3 MOUNTAIN · FOREST", "2 ANY". */
export function partLabel(part: RecipePart): string {
  if (part.ids) return `${part.n} ${part.ids.map(resName).join(' or ')}`.toUpperCase();
  if (part.any) return `${part.n} ANY`;
  return `${part.n} ${(part.nodes ?? []).map((n) => NODE_NAME[n]).join(' · ')}`.toUpperCase();
}

/** "Ash pays 2 Wood, 1 Moss · Birch adds 2 Stone". */
export function payWords(state: GameState, slots: readonly (PaidSlot | null)[]): string {
  const by = new Map<string, Map<ResourceId, number>>();
  for (const s of slots) {
    if (!s) continue;
    const mine = by.get(s.from) ?? new Map<ResourceId, number>();
    mine.set(s.resource, (mine.get(s.resource) ?? 0) + 1);
    by.set(s.from, mine);
  }
  return [...by.entries()]
    .map(([id, res], i) => {
      const who = state.hikers.find((h) => h.id === id)?.name ?? 'Someone';
      const what = [...res.entries()].map(([r, n]) => `${n} ${resName(r)}`).join(', ');
      return `${who} ${i === 0 ? 'pays' : 'adds'} ${what}`;
    })
    .join(' · ');
}

// ── Learning the next tier by crafting (58-game-text.md, "Learning to craft a tier") ──

/** A type as the words name it: tools, clothes, food, shelters. */
export const typeWords = (type: ItemTypeName): string => TAB_NAME[type].toLowerCase();

/**
 * The craft tab's count toward the next tier: `TOOLS · 3 OF 5 TO TIER II`, or
 * `TOOLS · TIER IV` at the top. Counted at the hiker's own tier (what crafting
 * taught them, or their traits'), without the Workbench or a catalogue. None
 * for trinkets (their tier is rolled).
 */
export function tierProgressWords(
  state: GameState,
  hiker: Hiker,
  type: ItemTypeName,
): string | undefined {
  if (!TIER_TYPES.includes(type)) return undefined;
  const C = BALANCE.items.craft;
  const tier = baseCraftTier(hiker, type, state);
  if (tier >= C.maxTier) return `${TAB_NAME[type]} · TIER ${ROMAN[C.maxTier - 1]}`;
  const n = Math.min(craftedAt(hiker, type, tier), C.learnAfter);
  return `${TAB_NAME[type]} · ${n} OF ${C.learnAfter} TO TIER ${ROMAN[tier]}`;
}

/** The banner: "Ash learned to craft Tier II tools!" */
export const tierLearnedBanner = (name: string, type: ItemTypeName, tier: number): string =>
  `${name} learned to craft Tier ${ROMAN[tier - 1]} ${typeWords(type)}!`;

/** The trail log: "Ash has crafted 5 Tier I tools, and can now craft them at Tier II." */
export const tierLearnedLog = (
  name: string,
  type: ItemTypeName,
  tier: number,
  crafted: number,
): string =>
  `${name} has crafted ${crafted} Tier ${ROMAN[tier - 2]} ${typeWords(type)}, and can now craft them at Tier ${ROMAN[tier - 1]}.`;

/**
 * The banner after a craft that taught the next tier, from the log since
 * `from` (58, section 12.2): "Ash learned to craft Tier II tools!"
 */
export function learnedSince(state: GameState, from: number, hikerId: string): string | undefined {
  const e = state.log.find(
    (e) => e.id >= from && e.kind === 'craftTierLearned' && e.hikerId === hikerId,
  );
  if (e?.kind !== 'craftTierLearned') return undefined;
  const name = state.hikers.find((h) => h.id === hikerId)?.name ?? 'Someone';
  return tierLearnedBanner(name, e.itemType, e.tier);
}
