/** Helpers for writing items the way docs/design/03-items.md writes them. */
import { BALANCE, type ItemNumber } from '../../config/balance';
import { RESOURCES } from '../resources';
import type { ItemDef } from '../../engine/effects';
import { qualityScale, rangeScale, type QualityValues } from '../../engine/items/quality';
import { parseRecipe, recipeSize, type Recipe } from '../../engine/items/recipe';

/** (X a/b/c/d/e): a at Quality 1 up to e at Quality 5. */
export const q = (a: number, b: number, c: number, d: number, e: number): QualityValues =>
  qualityScale([a, b, c, d, e]);

const KNOWN = RESOURCES.map((r) => r.id);

/** Phase 12c's bracketed item numbers (BALANCE.itemNumbers). */
export const NUM = BALANCE.itemNumbers;

/** An item number at Qualities 1–5: a lone number, a range read the doc's way, or five values. */
export function qn(v: ItemNumber | undefined): QualityValues {
  if (v === undefined) return [0, 0, 0, 0, 0];
  if (typeof v === 'number') return [v, v, v, v, v];
  if (v.length === 2) return rangeScale(v[0], v[1]);
  return v;
}

/** A cost or a bad chance: the same range, but Quality 5 gets the low end (Claude's reading). */
export function qnCost(v: ItemNumber | undefined): QualityValues {
  const [a, b, c, d, e] = qn(v);
  return [e, d, c, b, a];
}

/** A range rolled fresh each bite or use ("[[1–4]]"): its low and high end. */
export function each(v: ItemNumber | undefined): { lo: number; hi: number } {
  if (v === undefined) return { lo: 0, hi: 0 };
  if (typeof v === 'number') return { lo: v, hi: v };
  return { lo: v[0], hi: v[v.length - 1] ?? v[0] };
}

/** "Stone 3, Clay 2, Metal 1, any 1", or "5 forest" for a resource pack. */
export const recipe = (text: string): Recipe => parseRecipe(text, KNOWN);

/** The art's file name from the item's name: "Piña Colada" → "pina-colada". */
export function artName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

type ItemInput = Omit<ItemDef, 'art' | 'recipe'> & { art?: string | null; recipe?: string };

/**
 * A tool's or clothing item's blueprint at its tier's size (37-item-tiers.md,
 * section 4): "any" resources are added or taken away to fit, so an item
 * whose tier changed costs what its tier costs.
 */
export function fitBlueprint(parts: Recipe, tier: number): Recipe {
  const size = BALANCE.items.craft.blueprintSize[Math.min(tier, 4)];
  if (!size) return parts;
  const diff = size - recipeSize(parts);
  if (!diff) return parts;
  const anyAt = parts.findIndex((p) => p.any);
  if (anyAt < 0) return diff > 0 ? [...parts, { n: diff, any: true }] : parts;
  const n = (parts[anyAt]?.n ?? 0) + diff;
  // Too few "any" to take away: it keeps what it has (a test catches it).
  if (n < 0) return parts;
  return n === 0
    ? parts.filter((_, i) => i !== anyAt)
    : parts.map((p, i) => (i === anyAt ? { ...p, n } : p));
}

/** An item: its art defaults to its name, and its recipe is read from the doc's wording. */
export function item({ recipe: r, art, ...def }: ItemInput): ItemDef {
  const parts = r ? recipe(r) : undefined;
  // The Resource Pack keeps "5 of its node" (37-item-tiers.md, section 4).
  const sized =
    parts && (def.type === 'tool' || def.type === 'clothes') && !def.rollsNode
      ? fitBlueprint(parts, def.tier)
      : parts;
  return {
    ...def,
    art: art === undefined ? artName(def.name) : art,
    ...(sized ? { recipe: sized } : {}),
  };
}
