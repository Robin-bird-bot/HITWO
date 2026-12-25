/**
 * The co-op games' cards (docs/design/89-co-op-games.md). They're only on pair
 * tiles (section 1), so they're in no list a pool or a pick draws from.
 *
 * One result for everyone in it: every hiker there passes, or none does. Crates,
 * XP and stamps go to each, at the tile's tier, as for any minigame challenge.
 *
 * The spec gives no punishments, so each has one from the short list
 * (24-challenges-reset.md, section 2). TODO(wyatt): pick them after playing.
 */
import type { ChallengeDef } from '../engine/challenges/types';

export const COOP_CARDS: readonly ChallengeDef[] = [];
