/**
 * Presents (85-holiday-hikers-skill-trails.md, section 2). Only the holiday
 * hikers' steps make them, so the Present is kept out of TABLE_ITEMS and every
 * random pool: scavenging, shops, Rocco, bundles, Mystery Items, night events,
 * challenge and Wonder rewards, and starting resources.
 *
 * Each has a color (how it's made, its wrapping and how it opens), a tier and
 * a Quality, set when it's made. What its maker's steps put in it is kept on
 * it, so it works whoever opens it.
 */
import { BALANCE } from '../../config/balance';
import type { ItemDef } from '../../engine/effects';
import type {
  ItemInstance,
  PresentColor,
  PresentInside,
  PresentType,
  ResourceId,
} from '../../engine/types';
import { item } from './build';

export const PRESENT_ID = 'present';

export const PRESENT: ItemDef = item({
  id: PRESENT_ID,
  name: 'Present',
  type: 'present',
  // Its real tier is its own (`present.tier`); 1 so nothing reads a missing tier.
  tier: 1,
  text: `Open: your action and ${BALANCE.presents.openEnergy} Energy.`,
  notCrafted: true,
  notFound: true,
  // The art is the Present's own wrapping (presentArt).
  art: null,
});

/**
 * Each color's name, wrapping (public/assets/items/presents/) and its color on
 * screen. Midnight and Berry stay in the folder, unused.
 */
export const PRESENT_LOOK: Readonly<
  Record<PresentColor, { name: string; file: string; color: string }>
> = {
  red: { name: 'Red', file: 'present-1-candy-cane', color: '#D8453C' },
  yellow: { name: 'Yellow', file: 'present-yellow', color: '#E9B44C' },
  purple: { name: 'Purple', file: 'present-3-lilac', color: '#A98BD8' },
  green: { name: 'Green', file: 'present-2-holly', color: '#5F9E63' },
  black: { name: 'Black', file: 'present-black', color: '#6E7480' },
};

/** What a Red or Green Present can be full of, as its card and window say it. */
export const PRESENT_TYPE_NAME: Readonly<Record<PresentType, string>> = {
  food: 'Food',
  clothes: 'Clothes',
  tool: 'Tools',
  shelter: 'Shelter',
};

/** What a Green Present's resources can be, by what it's to be full of (section 4.3). */
export const GREEN_RESOURCES: Readonly<Record<PresentType, readonly ResourceId[]>> = {
  food: ['mushroom', 'meat', 'fish'],
  clothes: ['fur', 'moss'],
  tool: ['metal', 'wood'],
  shelter: ['stone', 'wood'],
};

/** A Present with nothing said about it (a test's, or a card in a list): a plain Red one. */
export const PLAIN_PRESENT: PresentInside = { color: 'red', tier: 1, quality: 3 };

/** What's inside this Present (a plain Red one's when it says nothing). */
export const insideOf = (item: Pick<ItemInstance, 'present'> | undefined): PresentInside =>
  item?.present ?? PLAIN_PRESENT;

/** A Present's art name (for ASSETS.itemArt): its color's wrapping. */
export const presentArt = (item: Pick<ItemInstance, 'present'> | undefined): string =>
  `presents/${PRESENT_LOOK[insideOf(item).color].file}`;

/** "Red Present", "Green Present". */
export const presentName = (inside: Pick<PresentInside, 'color'> | undefined): string =>
  inside ? `${PRESENT_LOOK[inside.color].name} Present` : 'Present';

const NUMERAL = ['', 'I', 'II', 'III', 'IV'];

/** One line on what's inside, for its card. */
export function presentLine(inside: PresentInside): string {
  const at = `Tier ${NUMERAL[inside.tier]}`;
  switch (inside.color) {
    case 'red':
      return `A ${at} grid of one type: Food, Clothes, Tools or Shelter.`;
    case 'green':
      return `A ${at} grid of ${PRESENT_TYPE_NAME[inside.type ?? 'food']}.`;
    case 'purple':
      return `A ${at} grid of random types. Each flip after the first is 1 Quality less.`;
    case 'yellow':
      return inside.kept?.grid
        ? `A ${at} grid of ${inside.kept.grid === 'rows' ? 'one type a row' : 'one type'}, all Quality 5.`
        : `1 random ${at} item of any type, at Quality 5.`;
    case 'black':
      return `1 random ${at} item of any type.`;
  }
}

/** What the maker's steps put in it, for its card: one short line each. */
export function presentExtras(inside: PresentInside): string[] {
  const kept = inside.kept;
  if (!kept) return [];
  const out: string[] = [];
  if (kept.rows === 1) out.push('The bottom row is another type.');
  if (kept.rows === 2) out.push('The top and bottom rows are other types.');
  if (kept.higher && kept.higher.chance > 0) {
    out.push(
      `${kept.higher.morale === 10 ? 'At 10 Morale' : `At ${kept.higher.morale} Morale or more`}: a ${Math.round(kept.higher.chance * 100)}% chance of a tier higher.`,
    );
  }
  for (const [morale, n] of moraleLines(kept.extras ?? [])) {
    out.push(`${morale === 10 ? 'At 10 Morale' : `At ${morale} Morale or more`}: ${n} more.`);
  }
  if (kept.steady?.length === 1) out.push('The 2nd flip keeps its Quality.');
  if (kept.steady && kept.steady.length > 1) out.push('The 2nd and 3rd flips keep their Quality.');
  if (kept.good) {
    const { n, unit } = kept.good;
    const word = unit === 'phases' ? 'phase' : 'day';
    out.push(`Opening it gives a random good condition for ${n} ${word}${n === 1 ? '' : 's'}.`);
  }
  return out;
}

/** Extra items by the Morale each needs: [10, 10] is 2 more at 10. */
function moraleLines(extras: readonly number[]): [number, number][] {
  const by = new Map<number, number>();
  for (const m of extras) by.set(m, (by.get(m) ?? 0) + 1);
  return [...by].sort((a, b) => a[0] - b[0]);
}
