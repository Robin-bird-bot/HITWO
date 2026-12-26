/**
 * Pair tiles (docs/design/89-co-op-games.md, section 1), in online hikes only.
 * A pair tile holds a co-op game beside its own card:
 *
 * - **Placing:** about [1 in 3] of a section's challenge tiles get one, with
 *   the pool's own random numbers. Plain challenge tiles and Challenge spaces
 *   can; Choice and Extreme spaces never do. Each co-op game goes on one tile
 *   a section at most, and two pair tiles aren't joined by a trail line when
 *   another tile will do.
 * - **Landing:** when the hikers who land in one round belong to two players or
 *   more, they all play the co-op game. Otherwise the tile's own card opens, as
 *   ever.
 * - **Afterwards** the tile is done, whichever was played. A tile whose card
 *   waits, since nobody faced it, keeps both.
 */
import { BALANCE } from '../../config/balance';
import { CARDS } from '../../content/challenges';
import { PAIR_CARDS } from '../../content/coopCards';
import { isOnline, ownerOf } from '../coop';
import { shuffle } from '../rng';
import type { GameState, HikerId, RngState, Tile, TileId } from '../types';
import { cardOff } from './gamesOff';
import type { ChallengeDef } from './types';

/** Can this tile hold a co-op game: a plain challenge tile or a Challenge space, with a card. */
const canPair = (tile: Tile): boolean =>
  CARDS[tile.revealedCard?.cardId ?? '']?.kind === 'challenge' &&
  (tile.special === null || tile.special === 'challenge');

/** Gives some of the section's challenge tiles a co-op game (`placePool` calls it, last). */
export function placePairs(
  state: GameState,
  rng: RngState,
  /** The section's challenge tiles. */
  tiles: readonly Tile[],
  cards: readonly ChallengeDef[] = PAIR_CARDS,
): void {
  if (!isOnline(state) || !cards.length) return;
  const want = Math.round(tiles.length * BALANCE.coopGames.pairs.share);
  const left = shuffle(rng, tiles.filter(canPair));
  const paired = new Set<TileId>();
  const joinsPair = (tile: Tile) =>
    state.section.lines.some(
      (l) => (l.a === tile.id && paired.has(l.b)) || (l.b === tile.id && paired.has(l.a)),
    );
  for (const card of shuffle(rng, cards)) {
    if (paired.size >= want || !left.length) return;
    // One with a card of its own (TLC Needed) can be switched off, and isn't its own pair.
    if (cardOff(state, card)) continue;
    const fits = left.filter((t) => t.revealedCard?.cardId !== card.id);
    if (!fits.length) continue;
    const best = fits.find((t) => !joinsPair(t)) ?? fits[0]!;
    const [tile] = left.splice(left.indexOf(best), 1);
    tile!.together = { cardId: card.id };
    paired.add(tile!.id);
  }
}

/** The co-op game a tile still holds, for the map: one nobody has reached, or whose card waits. */
export function pairOn(tile: Tile): NonNullable<Tile['together']> | undefined {
  if (!tile.together || tile.quiet || (tile.visited && !tile.revealedCard?.waits)) return undefined;
  return tile.together;
}

/** The co-op card these hikers play here: only when they belong to two players or more. */
export function togetherCard(
  state: GameState,
  tile: Tile,
  hikerIds: readonly HikerId[],
): ChallengeDef | undefined {
  const card = tile.together && CARDS[tile.together.cardId];
  if (!isOnline(state) || card?.kind !== 'challenge') return undefined;
  return new Set(hikerIds.map((id) => ownerOf(state, id))).size >= 2 ? card : undefined;
}
