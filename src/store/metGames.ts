/**
 * Which minigames a pass has met (48-hikers-games-and-gallery.md, section
 * 10.2): the pass store follows each open slot's open card through the game
 * store's hooks, and a minigame card that closes was played (a challenge, or
 * an opportunity's game). Pure, so it can be tested without a store.
 *
 * - A Choice space swapping to its other card isn't a play.
 * - SKIP IT closes the card too, so it counts: the party met the game on its
 *   pop-up (Claude's call).
 */
import { openMinigameCard } from '../engine/challenges/minigame';
import type { GameState, OpenChallenge } from '../engine';

/** The open card, as the pass store remembers it between changes. */
export interface OpenSeen {
  cardId: string;
  tileId: string;
  /** A Choice space's other card, until the party picks. */
  alternative?: string;
}

/** A game's open card, or null when none is open. */
export function openSeen(state: GameState | null): OpenSeen | null {
  const open = state?.challenge;
  if (!open) return null;
  return {
    cardId: open.cardId,
    tileId: open.tileId,
    ...(open.alternative ? { alternative: open.alternative.cardId } : {}),
  };
}

/**
 * The minigame played between two changes: the one whose open card closed
 * (or gave way to another tile's), or null. The same card staying open, or a
 * Choice space picking its other card, plays nothing.
 */
export function playedGame(before: OpenSeen | null, after: OpenSeen | null): string | null {
  if (!before) return null;
  if (
    after &&
    after.tileId === before.tileId &&
    (after.cardId === before.cardId || after.cardId === before.alternative)
  ) {
    return null;
  }
  const card = openMinigameCard({ cardId: before.cardId } as OpenChallenge);
  return card?.minigame?.game ?? null;
}
