/**
 * A Custom hike's minigames switched off (56-custom-black-diamond-and-shop.md,
 * sections 3.1 and 9.5). The window switches the Minigame Gallery's tiles: a
 * card's own (`bee-attack`), or one of its versions (`crossing--road`) when
 * the Gallery gives each version a tile, as `GALLERY_TILES` does
 * (src/minigames/galleryTiles.ts, `splitsByVersion`).
 *
 * - A card that's off never comes up on the trail (`cardFits`, `fitsTile`).
 * - For a card with version tiles, only the versions that are off are
 *   skipped: the tile decides the version, so a tile whose fitting versions
 *   are all off draws another card.
 */
import { versionKey } from '../../content/posters';
import type { GameState, Tile } from '../types';
import type { ChallengeDef, MinigameVersion } from './types';

type Card = { readonly id: string; readonly minigame?: ChallengeDef['minigame'] };

/** Does the Gallery give this card's versions a tile each (two or more, each named)? */
export function splitsByVersion(card: Card): boolean {
  const versions = card.minigame?.versions ?? [];
  if (versions.length < 2) return false;
  const keys = versions.map((_, i) => versionKey(card, i));
  return keys.every(Boolean) && new Set(keys).size === keys.length;
}

/** The Gallery tile a card's version plays as: the version's, or the card's own. */
export function tileKeyOf(card: Card, version?: number): string {
  return splitsByVersion(card) ? (versionKey(card, version ?? 0) ?? card.id) : card.id;
}

/**
 * A daily's One Game (74-stamps-daily-and-pass-and-play.md, section 4.4): is
 * this a card of the game every challenge tile holds? Its cards fit any
 * challenge tile's nodes and biome; the other games are off (`gamesOff`).
 */
export const isOneGame = (state: Pick<GameState, 'daily'>, card: Card): boolean =>
  !!state.daily?.oneGame && card.minigame?.game === state.daily.oneGame;

const offList = (state: Pick<GameState, 'custom'>): readonly string[] =>
  state.custom?.gamesOff ?? [];

/** Is this version of the card (or the card, without versions) switched off? */
export function versionOff(
  state: Pick<GameState, 'custom'>,
  card: Card,
  version?: number,
): boolean {
  const off = offList(state);
  return off.length > 0 && off.includes(tileKeyOf(card, version));
}

/** Is the whole card switched off: its own tile, or every version's? */
export function cardOff(state: Pick<GameState, 'custom'>, card: Card): boolean {
  const off = offList(state);
  if (!off.length || !card.minigame) return false;
  if (!splitsByVersion(card)) return off.includes(card.id);
  return (card.minigame.versions ?? []).every((_, i) => off.includes(tileKeyOf(card, i)));
}

/** Does a version fit this tile: its nodes, its tiers and the snow? */
export function versionFits(
  v: MinigameVersion,
  state: Pick<GameState, 'snowy'>,
  tile: Pick<Tile, 'nodes'>,
  tier: number,
): boolean {
  return (
    (!v.nodes || tile.nodes.some((n) => v.nodes!.includes(n.type as never))) &&
    (v.fromTier === undefined || tier >= v.fromTier) &&
    (v.upToTier === undefined || tier <= v.upToTier) &&
    (v.snow === undefined || v.snow === !!state.snowy)
  );
}

/**
 * Can this card play on this tile with the hike's minigames: a version that
 * fits the tile and is on (with none fitting, the first, as `pickVersion`
 * falls back to it)?
 */
export function playsHere(
  state: Pick<GameState, 'custom' | 'snowy'>,
  card: Card,
  tile: Pick<Tile, 'nodes'>,
  tier: number,
): boolean {
  if (!offList(state).length || !card.minigame) return true;
  if (!splitsByVersion(card)) return !versionOff(state, card);
  const versions = card.minigame.versions ?? [];
  const fitting = versions.flatMap((v, i) => (versionFits(v, state, tile, tier) ? [i] : []));
  return (fitting.length ? fitting : [0]).some((i) => !versionOff(state, card, i));
}
