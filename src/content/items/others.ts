/**
 * Items that aren't in 03-items.md's tables yet: the ones "still to place",
 * and the Tier III stand-ins for the Wonder and Snake Slots rewards. They do
 * nothing, and scavenging and crafting never give them.
 */
import type { ItemDef } from '../../engine/effects';
import { item } from './build';

/** An item from "Still to place" (03-items.md), inert until Wyatt places it. */
const toPlace = (
  id: string,
  name: string,
  type: ItemDef['type'],
  text: string,
  slot?: ItemDef['slot'],
): ItemDef =>
  item({
    id,
    name,
    type,
    tier: 1,
    text,
    ...(slot ? { slot } : {}),
    art: null,
    notCrafted: true,
    notFound: true,
    placeholder: true,
  });

export const TO_PLACE: readonly ItemDef[] = [
  toPlace(
    'metalDetector',
    'Metal Detector',
    'clothes',
    'More Item find cards when scavenging.',
    'gear',
  ),
  toPlace(
    'carrierPack',
    'Carrier Pack',
    'clothes',
    'Carrying a passed-out hiker costs no extra Appetite.',
    'gear',
  ),
  toPlace(
    'leash',
    'Leash',
    'clothes',
    'Move All costs 1 less Appetite when it includes a Human.',
    'gear',
  ),
  toPlace('magnifyingGlass', 'Magnifying Glass', 'tool', 'More Choice cards when scavenging.'),
  toPlace('phone', 'Phone', 'tool', 'Several uses: Uber Eats (a food), Call, Maps (reveal tiles).'),
];

/**
 * The Tier V placeholders (37-item-tiers.md, section 8; they were the old
 * Tier III stand-ins). Tier V comes only by chance: an Alpine find one tier
 * up, or a big wish-list Present. None are designed yet, so they do nothing.
 */
export const TIER_3_STAND_INS: readonly ItemDef[] = [
  toPlace('tier3Tool', 'Tier V Tool', 'tool', 'Not designed yet.'),
  toPlace('tier3Clothes', 'Tier V Clothes', 'clothes', 'Not designed yet.', 'body'),
  toPlace('tier3Trinket', 'Lucky Charm', 'trinket', 'Not designed yet.'),
].map((d): ItemDef => {
  // Found (Tier V finds) but never crafted or sold.
  const rest: ItemDef = { ...d, tier: 5, notSold: true };
  delete rest.notFound;
  return rest;
});
