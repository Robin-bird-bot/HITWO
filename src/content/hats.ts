/**
 * Hats (55-medium-fixes-caps-and-the-shop.md, section 17; Wyatt's pictures in
 * public/assets/hats/, trimmed to their edges). Each sits in one of two
 * places, the head or the face, so a hiker can wear one of each. Prices and
 * fits are in `BALANCE.cosmetics.hats`.
 */
import { ROSTER_BY_ID } from './roster';

export type HatId = 'pirateHat' | 'sunglasses' | 'crown';
export type HatSlot = 'head' | 'face';

export interface Hat {
  id: HatId;
  name: string;
  slot: HatSlot;
  /** The file in public/assets/hats/, without `.png`. */
  file: string;
  /** The picture's height over its width. */
  aspect: number;
}

/** In the shop's order (shop-hats.png). */
export const HATS: readonly Hat[] = [
  { id: 'pirateHat', name: 'Pirate Hat', slot: 'head', file: 'pirate-hat', aspect: 562 / 600 },
  { id: 'sunglasses', name: 'Sunglasses', slot: 'face', file: 'sunglasses', aspect: 227 / 656 },
  { id: 'crown', name: 'Crown', slot: 'head', file: 'crown', aspect: 436 / 594 },
];

export const HAT_BY_ID: ReadonlyMap<string, Hat> = new Map(HATS.map((h) => [h.id, h]));

export const isHatId = (id: string): id is HatId => HAT_BY_ID.has(id);

/** A hat's cosmetic id, as `pass.cosmetics` keeps it: `hat:pirateHat`. */
export const hatCosmetic = (id: HatId): string => `hat:${id}`;

/** What a hiker has on: one hat on the head and one on the face, at most. */
export interface HatsWorn {
  head?: HatId;
  face?: HatId;
}

/**
 * Who can wear hats: every hiker except variants (anything with
 * `variantOf`, so the Holiday hikers too, who have their own looks).
 */
export function canWearHats(hikerId: string): boolean {
  const h = ROSTER_BY_ID.get(hikerId);
  return !!h && !h.variantOf;
}
