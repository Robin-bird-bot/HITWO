/**
 * Quality (docs/design/03-items.md; 37-item-tiers.md, section 5): every item
 * type has a Quality from 1 to 5 (shelters and trinkets since Phase 12c). A
 * value written (X a/b/c/d/e) is a at Quality 1 up to e at Quality 5, stored
 * as qualityScale([a,b,c,d,e]); a range "[lo–hi]" is read with rangeScale.
 */
import type { ItemDef, ItemType } from '../effects';

export type Quality = 1 | 2 | 3 | 4 | 5;
export const QUALITIES: readonly Quality[] = [1, 2, 3, 4, 5];

/** A value at each Quality, 1 to 5. */
export type QualityValues = readonly [number, number, number, number, number];

/** (X a/b/c/d/e) from 03-items.md. */
export function qualityScale(values: QualityValues): QualityValues {
  return values;
}

/**
 * A range "[lo–hi]" over Qualities 1–5 (37-item-tiers.md, section 5): Quality
 * 1 is the low end and 5 the high end, Quality 3 the middle rounded down, and
 * Qualities 2 and 4 halfway between, rounded toward the middle.
 * [2–4] = 2/3/3/3/4, [1–2] = 1/1/1/1/2, [1–4] = 1/2/2/3/4.
 */
export function rangeScale(lo: number, hi: number): QualityValues {
  const mid = Math.floor((lo + hi) / 2);
  const toward = (x: number) => (x < mid ? Math.ceil(x) : Math.floor(x));
  return [lo, toward((lo + mid) / 2), mid, toward((mid + hi) / 2), hi];
}

/** A value at a Quality: a fixed number, or the scale's entry (Quality 3 when there's none). */
export function valueAt(
  v: QualityValues | number | undefined,
  quality: Quality | undefined,
): number {
  if (v === undefined) return 0;
  if (typeof v === 'number') return v;
  return v[(quality ?? 3) - 1] ?? 0;
}

/** Item types with a Quality: every type but a Present (shelters and trinkets since Phase 12c). */
export const HAS_QUALITY: ReadonlySet<ItemType> = new Set([
  'tool',
  'food',
  'clothes',
  'shelter',
  'trinket',
]);
export const hasQuality = (def: ItemDef) => HAS_QUALITY.has(def.type);
