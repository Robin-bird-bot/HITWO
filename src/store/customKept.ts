/**
 * What a kept Custom setup may switch off (56-custom-black-diamond-and-shop.md,
 * sections 3.1, 3.2 and 6): the Minigame Gallery's tiles with a card, and the
 * offered items. A preset or last setup is read against them, so a game or
 * item the game no longer has (one taken out since it was saved) is dropped
 * and never turns the caps off unseen. Pure.
 */
import { OFFERED_ITEMS } from '../content/items';
import type { CustomRules } from '../engine/custom';
import { GALLERY_TILES, type GalleryTile } from '../minigames/galleryTiles';

/**
 * The tiles a card uses (3.1): every Gallery tile with a card, challenges and
 * opportunities. A `game:` tile (a game no card plays, Dodge's own, the
 * Woods Monster's) can't come up on the trail, so it isn't listed.
 */
export const CUSTOM_GAME_TILES: readonly GalleryTile[] = GALLERY_TILES.filter(
  (t) => !!t.cardId && t.kind !== 'game',
);

const GAME_KEYS: ReadonlySet<string> = new Set(CUSTOM_GAME_TILES.map((t) => t.key));
const ITEM_IDS: ReadonlySet<string> = new Set(OFFERED_ITEMS.map((d) => d.id));

/** Rules with only the games and items the game still has switched off. */
export function keptRules(rules: CustomRules): CustomRules {
  const gamesOff = rules.gamesOff.filter((k) => GAME_KEYS.has(k));
  const itemsOff = rules.itemsOff.filter((id) => ITEM_IDS.has(id));
  return gamesOff.length === rules.gamesOff.length && itemsOff.length === rules.itemsOff.length
    ? rules
    : { ...rules, gamesOff, itemsOff };
}
