/**
 * The Minigame Gallery's tiles (50-gallery-mode-fixes-and-new-looks.md,
 * section 1.2): a tile for every card, and for every version of a card that
 * plays differently, named like the card or version. Pure.
 *
 * - **Versions that play differently** are the ones named by a setting
 *   (`type`, `version` or `eagleVersion`: the same settings that name a
 *   version's poster): Eagle Attack!'s three, the Crossings, the four trails
 *   and Trail Blocked!'s four blocks. Versions that only change the art
 *   (Bear Attack!) or change with the tier (Lost Trail's fog) stay one tile;
 *   the tier picks the version as it would on the trail.
 * - **A game no card uses** keeps one tile, under its game name.
 * - **Families:** Dodge, Crossing, the trails and Trail Blocked! get a small
 *   header in the grid.
 * - **Unlocking:** a tile is open once its card (or version) has been seen on
 *   the pass (`record.seenCards`, the Art wall's keys). A card seen before its
 *   version was known (a scout's look) opens all its versions. A pass from
 *   before `seenCards` opens every tile of a game it has met (`metGames`), as
 *   long as none of that game's tiles were seen. Dev mode opens everything.
 * - **Dodge** (52-gallery-dodge-biome-games-and-muffin.md, section 1.3): one
 *   tile, Dodge, plays the creature picked on its page; its versions (every
 *   card's, and the Woods Monster's) are the Dodge chip's tiles. Dodge and
 *   the Woods Monster open once any Dodge card is open; the Woods Monster
 *   also once he's been met (his card, `woods-monster`, seen; 53-dec-7,
 *   section 17). His card is only for the trail: he keeps his one tile.
 */
import { CARDS } from '../content/challenges';
import { WOODS_MONSTER_ID } from '../content/minigameChallenges';
import { versionKey } from '../content/posters';
import type { ChallengeDef } from '../engine/challenges/types';
import { COOP_GAMES, MINIGAMES_BY_CATEGORY } from './catalog';
import { VERSIONS as TRAIL_BLOCK_VERSIONS } from './trailBlocks/logic';
import type { MinigameCategory, MinigameInfo, MinigameSettings, Tier } from './types';

export type TileFamily = 'dodge' | 'crossing' | 'trails' | 'trailBlocked';

/** The families' headers, in the grid's order (`gallery:mg:sections`). */
export const TILE_FAMILIES: readonly { id: TileFamily; label: string }[] = [
  { id: 'dodge', label: 'DODGE' },
  { id: 'crossing', label: 'CROSSING' },
  { id: 'trails', label: 'TRAILS' },
  { id: 'trailBlocked', label: 'TRAIL BLOCKED' },
];

/** Which game's tiles make a family. */
const FAMILY_OF_GAME: Readonly<Record<string, TileFamily>> = {
  dodge: 'dodge',
  crossing: 'crossing',
  trails: 'trails',
  trailBlocks: 'trailBlocked',
};

export interface GalleryTile {
  /** The card's poster key (`bee-attack`, `crossing--road`), or `game:<id>` for a game no card uses. */
  key: string;
  /** The minigame it plays (catalog id). */
  game: string;
  info: MinigameInfo;
  name: string;
  /** The card, when a card uses the game. */
  cardId?: string;
  /** The card's version this tile plays (a version tile). */
  version?: number;
  kind: 'challenge' | 'opportunity' | 'game';
  family?: TileFamily;
  category: MinigameCategory;
  /** What the tile sets on top of the game's defaults: the card's settings and its version's. */
  settings: Readonly<Record<string, string | number>>;
}

/** Every playable game, by type in the chips' order. */
const READY: readonly MinigameInfo[] = MINIGAMES_BY_CATEGORY.flatMap((c) =>
  c.games.filter((m) => m.status === 'ready'),
);

/**
 * Challenges, then opportunities, that play a minigame. The Woods Monster's
 * card isn't one: his tile is Dodge's own (`WOODS_MONSTER_KEY`).
 */
const MINIGAME_CARDS: readonly ChallengeDef[] = Object.values(CARDS).filter(
  (c): c is ChallengeDef => c.kind !== 'trial' && !!c.minigame && c.id !== WOODS_MONSTER_ID,
);

/** The card's versions each get a tile: two or more, each named by its own setting. */
function splitsByVersion(card: ChallengeDef): boolean {
  const versions = card.minigame?.versions ?? [];
  if (versions.length < 2) return false;
  const keys = versions.map((_, i) => versionKey(card, i));
  return keys.every(Boolean) && new Set(keys).size === keys.length;
}

/** A version tile's name: the version's own, Trail Blocked's block, or the card's. */
function versionName(card: ChallengeDef, version: number): string {
  const v = card.minigame?.versions?.[version];
  if (v?.name) return v.name;
  const block = TRAIL_BLOCK_VERSIONS.find((b) => b.id === v?.settings.version);
  return block?.name ?? card.name;
}

function cardTiles(card: ChallengeDef, info: MinigameInfo): GalleryTile[] {
  const mg = card.minigame!;
  const base = {
    game: info.id,
    info,
    cardId: card.id,
    kind: card.kind === 'opportunity' ? ('opportunity' as const) : ('challenge' as const),
    category: info.category,
    ...(FAMILY_OF_GAME[info.id] ? { family: FAMILY_OF_GAME[info.id] } : {}),
  };
  if (!splitsByVersion(card)) {
    return [{ ...base, key: card.id, name: card.name, settings: { ...(mg.settings ?? {}) } }];
  }
  return (mg.versions ?? []).map((v, i) => ({
    ...base,
    key: versionKey(card, i)!,
    name: versionName(card, i),
    version: i,
    settings: { ...(mg.settings ?? {}), ...v.settings },
  }));
}

/** Dodge's one tile in Movement (52, section 1.3): it plays the creature picked on its page. */
export const DODGE_KEY = 'game:dodge';
/** The Woods Monster's tile in the Dodge chip: Dodge's boss (his card is only for the trail). */
export const WOODS_MONSTER_KEY = 'game:dodge--monster';

/** Dodge's tiles: the one tile, then each card's, then the Woods Monster's. */
function dodgeTiles(info: MinigameInfo, cards: readonly ChallengeDef[]): GalleryTile[] {
  const base = { game: info.id, info, kind: 'game' as const, category: info.category };
  return [
    { ...base, key: DODGE_KEY, name: 'Dodge', settings: {} },
    ...cards.flatMap((c) => cardTiles(c, info)),
    {
      ...base,
      key: WOODS_MONSTER_KEY,
      name: 'Woods Monster',
      family: 'dodge',
      settings: { animal: 'monster' },
    },
  ];
}

/** Every tile, in the chips' order: each game's cards (and their versions), or the game alone. */
export const GALLERY_TILES: readonly GalleryTile[] = READY.flatMap((info) => {
  const cards = MINIGAME_CARDS.filter((c) => c.minigame!.game === info.id);
  if (info.id === 'dodge') return dodgeTiles(info, cards);
  if (cards.length) return cards.flatMap((c) => cardTiles(c, info));
  return [
    {
      key: `game:${info.id}`,
      game: info.id,
      info,
      name: info.name,
      kind: 'game' as const,
      category: info.category,
      settings: {},
      ...(FAMILY_OF_GAME[info.id] ? { family: FAMILY_OF_GAME[info.id] } : {}),
    },
  ];
});

/**
 * The co-op games' tiles (88-minigames-online.md, section 8), in a list of
 * their own: they're played only with friends, there's nothing to unlock, and
 * Custom's list, the DEV code and the unlock counts leave them out.
 */
export const COOP_TILES: readonly GalleryTile[] = COOP_GAMES.filter(
  (m) => m.status === 'ready',
).flatMap((info) =>
  MINIGAME_CARDS.filter((c) => c.minigame!.game === info.id).flatMap((c) => cardTiles(c, info)),
);

export const TILE_BY_KEY: ReadonlyMap<string, GalleryTile> = new Map(
  [...GALLERY_TILES, ...COOP_TILES].map((t) => [t.key, t]),
);

/** The keys DEV adds to `seenCards`: every card tile's. */
export const CARD_TILE_KEYS: readonly string[] = GALLERY_TILES.filter((t) => t.cardId).map(
  (t) => t.key,
);

/** Does this version play at this tier? A version tied to nodes can; else the first that fits. */
function playsAt(card: ChallengeDef, index: number, tier: number): boolean {
  const versions = card.minigame?.versions ?? [];
  const fits = (i: number) => {
    const v = versions[i]!;
    return (v.fromTier ?? 1) <= tier && tier <= (v.upToTier ?? 5);
  };
  if (!fits(index)) return false;
  if (versions[index]!.nodes) return true;
  return !versions.slice(0, index).some((v, i) => !v.nodes && fits(i));
}

/**
 * The card's version a tile plays at a tier: a version tile's own; for a card
 * that's one tile, the version the tier plays on the trail (Lost Trail's fog
 * from Tier III, the Armored Bear from Tier IV); none for a game's tile.
 */
export function tileVersion(tile: GalleryTile, tier: Tier): number | undefined {
  if (tile.version !== undefined) return tile.version;
  const card = tile.cardId ? (CARDS[tile.cardId] as ChallengeDef | undefined) : undefined;
  const versions = card?.minigame?.versions ?? [];
  const i = versions.findIndex((_, k) => playsAt(card!, k, tier));
  return i >= 0 ? i : undefined;
}

/** What the tier's version sets, for a card that's one tile (Lost Trail's `fog`). */
export function tierSettings(
  tile: GalleryTile,
  tier: Tier,
): Readonly<Record<string, string | number>> {
  if (tile.version !== undefined || !tile.cardId) return {};
  const card = CARDS[tile.cardId] as ChallengeDef | undefined;
  const v = tileVersion(tile, tier);
  return v === undefined ? {} : (card?.minigame?.versions?.[v]?.settings ?? {});
}

/**
 * A tile's settings at a tier: the game's defaults, the tile's own (its
 * card's and version's), what dev mode remembered for the tile, and what the
 * tier's version sets.
 */
export function tileSettings(
  tile: GalleryTile,
  tier: Tier,
  defaults: MinigameSettings,
  remembered?: MinigameSettings,
): MinigameSettings {
  return {
    ...defaults,
    ...tile.settings,
    ...(remembered ?? {}),
    ...tierSettings(tile, tier),
    tier,
  };
}

export interface TileRecord {
  seenCards: readonly string[];
  metGames: readonly string[];
}

/** Is this tile open on the pass (section 1.2)? */
export function tileOpen(tile: GalleryTile, record: TileRecord, dev: boolean): boolean {
  if (dev) return true;
  // The Woods Monster: once the pass has met him on the trail (53-dec-7, section 17).
  if (tile.key === WOODS_MONSTER_KEY && record.seenCards.includes(WOODS_MONSTER_ID)) return true;
  // Dodge and the Woods Monster: once any Dodge card is open (52, section 1.3).
  if (tile.key === DODGE_KEY || tile.key === WOODS_MONSTER_KEY) {
    return GALLERY_TILES.some(
      (t) => t.family === 'dodge' && !!t.cardId && tileOpen(t, record, dev),
    );
  }
  const seen = new Set(record.seenCards);
  if (seen.has(tile.key)) return true;
  // The card was seen before its version was known: every version of it.
  if (tile.cardId && tile.version !== undefined && seen.has(tile.cardId)) {
    const siblings = GALLERY_TILES.filter((t) => t.cardId === tile.cardId);
    if (!siblings.some((t) => seen.has(t.key))) return true;
  }
  // A pass from before seenCards: the games it met open all their tiles.
  if (!record.metGames.includes(tile.game)) return false;
  return !GALLERY_TILES.some(
    (t) => t.game === tile.game && (seen.has(t.key) || (!!t.cardId && seen.has(t.cardId))),
  );
}

/** A creature on Dodge's page (52, section 1.3): its portrait head and the tile it plays. */
export interface DodgeCreature {
  id: string;
  name: string;
  /** Its head in Dodge's portraits (`PORTRAITS`). */
  head: string;
  /** The Dodge chip's tile it plays: its card's (or version's), or the Woods Monster's. */
  tileKey: string;
}

/** The CREATURE picker's chips, in the spec's order. */
export const DODGE_CREATURES: readonly DodgeCreature[] = [
  { id: 'bees', name: 'Bees', head: 'bees', tileKey: 'bee-attack' },
  { id: 'squirrels', name: 'Squirrels', head: 'squirrels', tileKey: 'squirrel-attack' },
  { id: 'ants', name: 'Ants', head: 'ants', tileKey: 'ant-attack' },
  { id: 'bobcat', name: 'Bobcat', head: 'bobcat', tileKey: 'bobcat-attack' },
  { id: 'bear', name: 'Bear', head: 'bear', tileKey: 'bear-attack' },
  { id: 'swordBear', name: 'Sword Bear', head: 'swordBear', tileKey: 'sword-bear-attack' },
  { id: 'gunBear', name: 'Gun Bear', head: 'gunBear', tileKey: 'gun-bear-attack' },
  { id: 'snowLeopard', name: 'Snow Leopard', head: 'snowLeopard', tileKey: 'snow-leopard-attack' },
  { id: 'snowgirl', name: 'Snowgirl', head: 'snowgirl', tileKey: 'snowgirl-attack' },
  { id: 'stampede', name: 'Stampede', head: 'herd', tileKey: 'stampede' },
  { id: 'eagle', name: 'Eagle', head: 'eagle', tileKey: 'eagle-attack--eagle' },
  {
    id: 'toupeeEagle',
    name: 'Toupee Eagle',
    head: 'toupeeEagle',
    tileKey: 'eagle-attack--toupee-eagle',
  },
  { id: 'freeagle', name: 'Freeagle', head: 'freeagle', tileKey: 'eagle-attack--freeagle' },
  { id: 'monster', name: 'Woods Monster', head: 'monster', tileKey: WOODS_MONSTER_KEY },
];

/** The tile a creature plays. */
export const creatureTile = (c: DodgeCreature): GalleryTile => TILE_BY_KEY.get(c.tileKey)!;

/** The creature picked when nothing's been picked yet: Bees, or the first one open. */
export function firstCreature(record: TileRecord, dev: boolean): DodgeCreature {
  return DODGE_CREATURES.find((c) => tileOpen(creatureTile(c), record, dev)) ?? DODGE_CREATURES[0]!;
}
