/**
 * The Woods Monster (53-dec-7-fixes-games-and-dodge-weather.md, section 17):
 * a rare surprise. When hikers land on a tile whose challenge nobody has
 * seen, Dodge's boss may be waiting there instead.
 *
 * - **How rare:** `BALANCE.woodsMonster.chance`, by day or at night. The roll
 *   is the tile's own, from a stream of its own (the run's seed, the section
 *   and the tile), so a reload gives the same and no other roll moves.
 * - **At most once per biome** (`section.monsterMet`).
 * - **Never on** opportunities, Mystery spaces or extreme spaces, nor on a
 *   card the party has seen (`cardSeen`). Claude's calls: never on a Choice
 *   space (its two cards deal side by side) or a card whose punishment comes
 *   from its own game (`replaceable`).
 * - **When he comes:** his card opens one tier higher than the card's (at
 *   most Tier V), with that card's punishment worked out at his tier, and the
 *   open challenge keeps the card he replaced (`replaced`).
 *
 * The debug panel can make him take the next challenge he could
 * (`state.debugMonster`), whatever the odds.
 */
import { BALANCE } from '../../config/balance';
import { difficultyOf, WOODS_MONSTER_MAX } from '../../config/difficulty';
import { CARDS } from '../../content/challenges';
import { WOODS_MONSTER, WOODS_MONSTER_ID } from '../../content/minigameChallenges';
import { hashText, nextFloat, seedRng } from '../rng';
import type { GameState, OpenChallenge, SpecialSpace, Tile, TileId } from '../types';
import { TOP_TIER } from './pick';
import type { CardDef, ChallengeDef } from './types';

const WM = BALANCE.woodsMonster;

/** Spaces he never takes: the spec's three, and a Choice space (Claude's call). */
const NEVER_ON: readonly SpecialSpace[] = ['opportunity', 'mystery', 'extreme', 'choice'];

/** This tile's own roll, 0 to 1: the same every time for the run, the section and the tile. */
export function monsterRoll(state: Pick<GameState, 'seed' | 'sectionIndex'>, tileId: TileId) {
  return nextFloat(seedRng(hashText(`${state.seed}|${state.sectionIndex}|${tileId}|monster`)));
}

/** The chance he's there: more at night, times the level's (at most `WOODS_MONSTER_MAX`; 54, section 2). */
export const monsterChance = (state: Pick<GameState, 'phase' | 'difficulty'>): number =>
  Math.min(
    WOODS_MONSTER_MAX,
    (state.phase === 'night' ? WM.chance.night : WM.chance.day) *
      difficultyOf(state).woodsMonsterMultiplier,
  );

/** His tier: one higher than the card he replaced, at most Tier V. */
export const monsterTier = (tier: number): number => Math.min(TOP_TIER, tier + WM.tierUp);

/**
 * Has the party seen this tile's card? Revealed face up (an Overlook, a
 * scouting tool, the Infoboard, a passing challenge left face up), shown
 * among others by Binoculars, shown by Goggle Maps (every card in the biome),
 * or shown by a Trail Sign someone has stood on.
 */
export function cardSeen(state: GameState, tile: Tile): boolean {
  if (tile.revealedCard && !tile.revealedCard.hidden) return true;
  if (tile.guess?.length) return true;
  if (state.section.goggles) return true;
  return Object.values(state.section.tiles).some(
    (t) => t.special === 'trailSign' && !!t.visited && !!t.signTargets?.includes(tile.id),
  );
}

/**
 * Can he take this card's place? A challenge (not an opportunity or a
 * Trial), and not one whose punishment comes from its own game: what Squirrel
 * Theft stole, Fly Swatter's flies, Sketchy Bridge's breaker, Coastal Cliff's
 * edge. TODO(wyatt): Claude's call; those cards keep their own game.
 */
export function replaceable(card: CardDef): boolean {
  if (card.kind !== 'challenge' || card.id === WOODS_MONSTER_ID) return false;
  const game = card.minigame;
  return card.penalty.length > 0 && !game?.keepsPays && !game?.perFly && !game?.hurt && !game?.fall;
}

/**
 * Is the Woods Monster waiting on this tile, in place of its card? Ask
 * before the card leaves the tile (a card shown there counts as seen).
 */
export function monsterWaits(
  state: GameState,
  tile: Tile,
  card: CardDef,
  alternative?: string,
): boolean {
  if (!replaceable(card) || alternative) return false;
  if (tile.opportunity || (tile.special && NEVER_ON.includes(tile.special))) return false;
  if (cardSeen(state, tile)) return false;
  if (state.debugMonster) return true;
  if (state.section.monsterMet) return false;
  return monsterRoll(state, tile.id) < monsterChance(state);
}

/** He came: not again in this biome, and the debug panel's push is used up. */
export function meetMonster(state: GameState): void {
  state.section.monsterMet = true;
  delete state.debugMonster;
}

/**
 * His card on a tile: his own, with the punishment of the card he replaced,
 * its numbers and its "From" tier, so they work out at his tier just as they
 * would for that card.
 */
export function monsterCard(replaced: ChallengeDef): ChallengeDef {
  return {
    ...WOODS_MONSTER,
    tier: replaced.tier,
    penalty: replaced.penalty,
    penaltyText: replaced.penaltyText,
    ...(replaced.rolls ? { rolls: replaced.rolls } : {}),
    ...(replaced.includes ? { includes: replaced.includes } : {}),
    ...(replaced.backup ? { backup: true as const } : {}),
  };
}

/**
 * The open challenge's card. The Woods Monster's carries the punishment of
 * the card he replaced; any other is its own.
 */
export function openCardOf(open: Pick<OpenChallenge, 'cardId' | 'replaced'>): CardDef | undefined {
  const card = CARDS[open.cardId];
  if (!card || !open.replaced || card.id !== WOODS_MONSTER_ID) return card;
  const was = CARDS[open.replaced.cardId];
  return was && was.kind === 'challenge' ? monsterCard(was) : card;
}
