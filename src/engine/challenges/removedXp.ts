/**
 * Full XP when a challenge is removed or skipped
 * (59-injuries-slots-and-black-diamond.md, section 20): a challenge that goes
 * without being played gives the equivalent of the whole party beating it.
 * Every active hiker gains its pass XP (`passXpPerTier` × its tier) through
 * `gainXp`, so their XP bonuses apply.
 *
 * What counts (Claude's reading: the challenge doesn't get played): the Fire
 * Flower burning it away, SKIP IT, and Minigame Master. Stepping around one
 * without removing it (Trespasser, Pepper's Hidden) doesn't.
 */
import { BALANCE } from '../../config/balance';
import { CARDS } from '../../content/challenges';
import { pushEvent } from '../log';
import type { GameState, HikerId, RemovedHow, Tile } from '../types';
import { gainXp } from '../xp';
import { mysteryRoll, playable, spaceTier } from './pick';
import { triggers } from './reveal';

/** Every active hiker gains a challenge's pass XP at this tier; one line for the party. */
export function everyonePassXp(
  state: GameState,
  tier: number,
  how: RemovedHow,
  cause: string,
  hikerId?: HikerId,
): void {
  const xp = BALANCE.challenges.passXpPerTier * tier;
  if (xp <= 0) return;
  pushEvent(state, { kind: 'partyXp', how, xp, ...(hikerId ? { hikerId } : {}) });
  // Quiet: the party's line says it, unless a hiker's bonuses made it more.
  for (const h of state.hikers) {
    if (h.status === 'active') gainXp(state, h, xp, 'challenge', cause, { quiet: true });
  }
}

/**
 * The tier a Fire Flower burns away on this tile, before it's burned: the
 * card's, or the one the space would pick at (`spaceTier`) if no card was
 * picked yet. None when the tile holds no challenge (an opportunity, a
 * quiet tile, one already reached).
 */
export function burnedTier(state: GameState, tile: Tile): number | undefined {
  if (tile.visited || state.noChallenges || !triggers(state, tile.id)) return undefined;
  const card = tile.revealedCard;
  if (card) return CARDS[card.cardId]?.kind === 'challenge' ? card.tier : undefined;
  if (tile.opportunity || tile.special === 'opportunity') return undefined;
  if (tile.special === 'mystery') {
    const roll = mysteryRoll(state, tile);
    return roll.kind === 'challenge' ? roll.tier : undefined;
  }
  // As the card would be picked: above Tier III it's a Tier III card (the pass XP's tier).
  return playable(spaceTier(state, tile)).tier;
}
