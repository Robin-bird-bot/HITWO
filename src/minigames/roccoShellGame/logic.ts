/**
 * Rocco's Shell Game (docs/design/48-hikers-games-and-gallery.md, section
 * 6.10): Raccoon Shuffle, giving. An opportunity.
 *
 * - Exactly Raccoon Shuffle's game: its tiers, cards and shuffle (far
 *   swaps, fake-outs, two pairs at once, the take-away and night).
 * - The raccoons' cards are **prizes** the hiker wins: resources on the
 *   prize ladder, or Energy, Appetite or Morale. One big, one medium, the
 *   rest small. Follow the one you want.
 * - An empty bin wins nothing. From Tier III Rocco hauls off a prize bin at
 *   the end (never the last one).
 * - No double or nothing. Everyone takes part and keeps what they win.
 *
 * The state and the rules are Raccoon Shuffle's (`giving`); this adds the
 * game's start and its result. Pure and seeded.
 */
import { addPrize, winsResult, type Prize } from '../prizes/prizes';
import { newRaccoonShuffle, type Card, type RaccoonShuffleState } from '../raccoonShuffle/logic';
import type { MinigameResult, Tier, Win } from '../types';

export type ShellGameState = RaccoonShuffleState;

export interface ShellGameOptions {
  tier: Tier;
  /** The place's resources (the prizes come from them). */
  pool: readonly string[];
  /** Plush hikers (no Appetite: an Appetite prize is Morale). */
  plush?: readonly string[];
  night?: 'auto' | 'on' | 'off';
}

export function newShellGame(
  options: ShellGameOptions,
  order: readonly string[],
  seed: number,
): ShellGameState {
  return newRaccoonShuffle(
    {
      tier: options.tier,
      night: options.night ?? 'auto',
      packs: {},
      plush: options.plush ?? [],
      prizes: { pool: options.pool },
    },
    order,
    seed,
  );
}

/** What a prize card gives: its resource ×n, or its stat. */
export const cardPrize = (card: Card): Prize =>
  card.kind === 'resource'
    ? { kind: 'resources', ids: Array.from({ length: card.count }, () => card.id) }
    : { kind: 'stat', stat: card.stat, n: card.amount };

/** Each hiker's winnings: the card in the bin they picked (nothing for an empty bin). */
export function winsOf(s: ShellGameState): Record<string, Win> {
  return Object.fromEntries(
    s.turns.order.map((id) => {
      const card = s.record[id]?.card;
      return [id, card ? addPrize({}, cardPrize(card)) : {}];
    }),
  );
}

/** Everyone passes, with what they won. */
export const result = (s: ShellGameState): MinigameResult => winsResult(s.turns.order, winsOf(s));
