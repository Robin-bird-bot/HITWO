/**
 * The station's shelf (43-phase-12f.md, section 3): every good on sale as one
 * list, the tabs that filter it (with their counts), and how each paper tag
 * hangs.
 *
 * - Goods are their icons on a plank, each with a paper tag: its kind, its
 *   name, its Quality pips (or "bundle", "learn it") and its price. An
 *   item's tag has its tier in the corner, gold with ↑ above the biome's.
 * - Items come first (the station special with them), then resources, then
 *   blueprints, as the prototype lays them out.
 * - Mystery goods (Rocco's) show only "?" until bought.
 */
import { ASSETS } from '../../config/assets';
import { ITEMS } from '../../content';
import type { StationVisit } from '../../engine';
import { SLOT_NAME, TYPE_LOOK } from '../items/itemLook';
import { SPECIAL_LOOK, bundleName } from './stationLook';

export type ShelfTab = 'all' | 'items' | 'resources' | 'blueprints';
export const SHELF_TABS: readonly ShelfTab[] = ['all', 'items', 'resources', 'blueprints'];
export const TAB_NAME: Record<ShelfTab, string> = {
  all: 'ALL',
  items: 'ITEMS',
  resources: 'RESOURCES',
  blueprints: 'BLUEPRINTS',
};

const NUMERAL = ['', 'I', 'II', 'III', 'IV', 'V'];

export interface Good {
  /** The offer's id ('special' for the station special). */
  id: string;
  kind: 'item' | 'special' | 'blueprint' | 'bundle';
  tab: Exclude<ShelfTab, 'all'>;
  /** The tag's first line: "CLOTHES · FEET", "TRINKET", "RESOURCES", "BLUEPRINT". */
  label: string;
  name: string;
  /** Quality 1–5 as pips; none for resources and blueprints. */
  quality?: number;
  /** Under the name instead of pips. */
  note?: 'bundle' | 'learn it';
  /** The icon, or none for a mystery good ("?") and the special (its own icon). */
  art?: string;
  /** Resources: how many ("×3" on the icon). */
  count?: number;
  /** The item it is, or teaches (for the full card on hover). */
  itemId?: string;
  price: number;
  sold: boolean;
  hidden: boolean;
  /**
   * An item's tier, for the tag's corner: TIER {n}, or a gold TIER {n} ↑
   * when it's above the biome's (51-past-hikes-pop-up-shops-and-trail-signs.md, section 5).
   */
  tier?: number;
  above?: boolean;
}

/** The corner's words: "TIER II", or "TIER III ↑" above the biome's tier. */
export const tierCorner = (tier: number, above = false): string =>
  `TIER ${NUMERAL[tier] ?? tier}${above ? ' ↑' : ''}`;

/** The gold corner's tooltip. */
export const ABOVE_TIP = 'Above this biome’s tier.';

/** The tag's kind line for an item. */
function kindOf(itemId: string): string {
  const def = ITEMS[itemId];
  if (!def) return 'ITEM';
  const type = TYPE_LOOK[def.type].label.toUpperCase();
  const slot = def.type === 'clothes' && 'slot' in def ? def.slot : undefined;
  return slot ? `${type} · ${SLOT_NAME[slot].toUpperCase()}` : type;
}

/** The trimmed art (44-phase-12g.md, section 9.1), so every good fills its box alike. */
const itemArt = (itemId: string) => ASSETS.itemTrim(ITEMS[itemId]?.art ?? '');

/**
 * Every good at this visit, in shelf order. `biomeTier` is the biome's main
 * tier: items over it get the gold corner.
 */
export function shelfGoods(
  station: Pick<StationVisit, 'items' | 'blueprints' | 'bundles' | 'special'>,
  biomeTier = Infinity,
): Good[] {
  const goods: Good[] = [];
  for (const o of station.items) {
    const hidden = !!o.hidden;
    const def = ITEMS[o.item.itemId];
    const tier = def?.tier ?? 1;
    goods.push({
      id: o.id,
      kind: 'item',
      tab: 'items',
      // Face-down goods: the corner says the tier (it used to be on this line).
      label: hidden ? 'MYSTERY' : kindOf(o.item.itemId),
      name: hidden ? '???' : (def?.name ?? 'Item'),
      ...(hidden || !o.item.quality ? {} : { quality: o.item.quality }),
      ...(hidden ? {} : { art: itemArt(o.item.itemId), itemId: o.item.itemId }),
      price: o.price,
      sold: !!o.sold,
      hidden,
      tier,
      ...(tier > biomeTier ? { above: true } : {}),
    });
  }
  const special = station.special;
  if (special) {
    goods.push({
      id: 'special',
      kind: 'special',
      tab: 'items',
      label: 'STATION SPECIAL',
      name: SPECIAL_LOOK[special.special].title,
      price: special.price,
      sold: !!special.sold,
      hidden: false,
    });
  }
  for (const b of station.bundles) {
    const hidden = !!b.hidden;
    goods.push({
      id: b.id,
      kind: 'bundle',
      tab: 'resources',
      label: b.item ? kindOf(b.item.itemId) : 'RESOURCES',
      name: hidden ? '???' : bundleName(b),
      note: 'bundle',
      ...(hidden
        ? {}
        : b.item
          ? { art: itemArt(b.item.itemId), itemId: b.item.itemId }
          : { art: ASSETS.resourceTrim(b.resource ?? ''), count: b.count ?? 0 }),
      price: b.price,
      sold: !!b.sold,
      hidden,
    });
  }
  for (const b of station.blueprints) {
    const hidden = !!b.hidden;
    goods.push({
      id: b.id,
      kind: 'blueprint',
      tab: 'blueprints',
      label: 'BLUEPRINT',
      name: hidden ? '???' : (ITEMS[b.itemId]?.name ?? 'Blueprint'),
      note: 'learn it',
      ...(hidden ? {} : { art: itemArt(b.itemId), itemId: b.itemId }),
      price: b.price,
      sold: !!b.sold,
      hidden,
    });
  }
  return goods;
}

/** How many goods each tab shows. */
export function tabCounts(goods: readonly Good[]): Record<ShelfTab, number> {
  const counts: Record<ShelfTab, number> = {
    all: goods.length,
    items: 0,
    resources: 0,
    blueprints: 0,
  };
  for (const g of goods) counts[g.tab] += 1;
  return counts;
}

/** The goods a tab shows. */
export const goodsIn = (goods: readonly Good[], tab: ShelfTab): Good[] =>
  tab === 'all' ? [...goods] : goods.filter((g) => g.tab === tab);

/**
 * How each tag hangs, by its slot on the shelf (43-phase-12f.md, section 3's
 * table): tilt in degrees, then x and y offsets in px. It repeats after 12,
 * so a tag never changes as you look.
 */
export const TAG_TILT: readonly (readonly [number, number, number])[] = [
  [-3, -5, 2],
  [2.5, 4, 0],
  [-1.5, 2, 5],
  [4, -3, 1],
  [-4, 6, 3],
  [1.5, -6, 0],
  [3, 3, 4],
  [-2.5, -2, 1],
  [5, 6, 2],
  [-3.5, 4, 0],
  [2, -4, 5],
  [-1, 2, 2],
];

export function tagTilt(slot: number): { tilt: number; x: number; y: number } {
  const [tilt, x, y] = TAG_TILT[slot % TAG_TILT.length]!;
  return { tilt, x, y };
}

/** Quality as pips: ◆◆◆◇◇. */
export const pips = (quality: number): string =>
  '◆'.repeat(quality) + '◇'.repeat(Math.max(0, 5 - quality));

/**
 * How many goods are below the rows in view (44-phase-12g.md, section 9.2):
 * the shelf shows `rows` rows of `across` at a time and scrolls up and down;
 * `firstRow` is the top row in view.
 */
export function goodsBelow(count: number, across: number, rows: number, firstRow: number): number {
  return Math.max(0, count - (Math.max(0, firstRow) + rows) * across);
}
