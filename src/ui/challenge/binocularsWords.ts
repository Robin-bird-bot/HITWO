/** Binoculars' window words (42-phase-12e.md, section 5). */
import { CARDS } from '../../content/challenges';
import type { GameState, TileId } from '../../engine';
import { MINIGAME_BY_ID } from '../../minigames/catalog';
import { cardText } from './cardText';

const KIND_WORD: Readonly<Record<string, string>> = {
  move: 'Movement',
  puzzle: 'Puzzle',
  memory: 'Memory',
  search: 'Search',
  reaction: 'Reaction',
  rhythm: 'Rhythm',
  luck: 'Luck',
};

/** "Balance · If failed: lose 2 Energy": its kind, then what failing costs. */
export function guessLine(cardId: string, tier: number): string {
  const card = CARDS[cardId];
  if (!card) return '';
  const game = 'minigame' in card ? card.minigame : undefined;
  const info = game ? MINIGAME_BY_ID.get(game.game) : undefined;
  // The game's name ("Dodge"), or its kind when the card shares it ("Puzzle").
  const kind = !game
    ? 'Cost card'
    : info && info.name !== card.name
      ? info.name
      : (KIND_WORD[info?.category ?? ''] ?? 'Minigame');
  const fail = card.penaltyText ? cardText(card, card.penaltyText, { at: tier }) : '';
  return fail ? `${kind} · ${fail}` : kind;
}

/** The tier the tile's challenge shows (I to V). */
export function guessTier(state: GameState, tileId: TileId): number {
  const t = state.section.tiles[tileId]?.revealedCard;
  return t ? (t.shownTier ?? t.tier) : 1;
}
