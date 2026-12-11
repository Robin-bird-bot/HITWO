/**
 * The posters that have a file (49-tutorial-gallery-and-rewards.md, section
 * 8.1): `public/assets/posters/<card id>.webp` for a whole card, or
 * `<card id>--<version>.webp` for one version. The version key is the
 * version's `type`, `version` or `eagleVersion` setting in kebab case
 * (`toupeeEagle` → `toupee-eagle`). A test checks this list against the folder.
 */
import type { ChallengeDef } from '../engine/challenges/types';

export const POSTER_KEYS: readonly string[] = [
  'abandoned-ranger-station',
  'airlift',
  'ant-attack',
  'bear-attack',
  'bee-attack',
  'birdsong',
  'bobcat-attack',
  'broken-trail-signs',
  'cairn-stacker',
  'camp-cleanup',
  'campfire-sing-along',
  'citro-tub',
  'coastal-cliff',
  'cracked-pots',
  'crossing--critter',
  'crossing--river',
  'crossing--road',
  'crossroads',
  'dog-waste-zone',
  'eagle-attack--eagle',
  'eagle-attack--freeagle',
  'eagle-attack--toupee-eagle',
  'falling-rocks',
  'false-trail-signs',
  'firefly-catch',
  'floor-is-lava',
  'fly-block',
  'fly-swatter',
  'follow-the-ranger',
  'gun-bear-attack',
  'hiker-dice',
  'honey-beekout',
  'hot-springs',
  'incoming-bike',
  'line-off',
  'lost-trail',
  'mysterious-berries',
  'mysterious-pill',
  'nap-time',
  'pinecone-plinko',
  'raccoon-shuffle',
  'rafting',
  'resource-memory',
  'rock-climb',
  'rock-skipping',
  'rope-swing',
  'safari',
  'secret-tunnel',
  'size-up',
  'sleeping-bear',
  'snack-hunt',
  'snack-match',
  'snake-slots',
  'snow-leopard-attack',
  'snowgirl-attack',
  'spooky-ghost',
  'squirrel-attack',
  'squirrel-theft',
  'stay-on-the-trail--forest',
  'stay-on-the-trail--ridgeline',
  'stay-on-the-trail--riverbank',
  'stay-on-the-trail--switchbacks',
  'sword-bear-attack',
  'tangled-trails',
  'thin-ice',
  'torn-pack',
  'torn-postcards',
  'trail-blocked',
  'train',
  'whackoon',
  // Dec 11 (62-posters-covers-and-colors.md, section 1), in the spec's order.
  // Each is its card's own id: Rattlesnake is Sleeping Bear's game in its
  // rattlesnake look, Cliff Dive is Pile Dive's game in its coast look, and
  // Fossil Dig is Find the Object's; each is a card of its own, so its poster
  // needs no version key. Pile Dive keeps the id `pile-jump` (section 2).
  'rattlesnake',
  'berry-patch',
  'hailstorm',
  'corral',
  'pile-jump',
  'cliff-dive',
  'leaf-raker',
  'snagged-pack',
  'logjam',
  'fossil-dig',
];

const HAS_POSTER = new Set(POSTER_KEYS);

/** The settings a version is named by, in order. */
export const VERSION_SETTINGS = ['type', 'version', 'eagleVersion'] as const;

const kebab = (s: string): string => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();

type PosterCard = { readonly id: string; readonly minigame?: ChallengeDef['minigame'] };

/**
 * A version's poster key (`crossing--road`), whether or not it has a file. An
 * unknown version reads as the card's first, as its art does.
 */
export function versionKey(card: PosterCard, version?: number): string | undefined {
  const versions = card.minigame?.versions;
  const v = versions?.[version ?? 0] ?? versions?.[0];
  if (!v) return undefined;
  for (const id of VERSION_SETTINGS) {
    const value = v.settings[id];
    if (typeof value === 'string') return `${card.id}--${kebab(value)}`;
  }
  return undefined;
}

/** The poster key with a file for this card on a tile: its version's, else its own. */
export function posterKeyOf(card: PosterCard, version?: number): string | undefined {
  const own = versionKey(card, version);
  if (own && HAS_POSTER.has(own)) return own;
  return HAS_POSTER.has(card.id) ? card.id : undefined;
}

/** Does this key have a poster file? */
export const hasPoster = (key: string): boolean => HAS_POSTER.has(key);
