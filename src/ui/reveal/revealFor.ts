/**
 * What the card reveal shows (47-opportunities-and-new-challenges.md,
 * section 3.1): the open challenge's card (or a Split Path's two), whether it
 * was face up before, and the challenges Minigame Master passed as they
 * opened (the reveal still plays for them). The Woods Monster's shows the
 * card he's about to take, just as it would have been dealt
 * (84-woods-monster-entrance-gift-and-song.md, section 2.1).
 */
import type { MusicScene } from '../../audio/music';
import { CARDS } from '../../content';
import type { GameState, HikerId, OpenChallenge, TileId } from '../../engine';
import { minigameSettings, nameFor } from '../../engine/challenges/minigame';
import type { ChallengeDef } from '../../engine/challenges/types';
import { MINIGAME_BY_ID } from '../../minigames/catalog';
import type { RevealCard } from './CardReveal';
import { posterFor } from './posterPath';
import { extremeTag } from '../challenge/extremeTag';
import { tierOf } from './revealTimeline';

/**
 * Was this tile's open card face up on the map before anyone landed (scouted,
 * Game Sight, binoculars, a passing challenge left face up, a peek)? Then it
 * deals face up, with no "!" and no sting.
 */
export function revealedBefore(state: GameState, tileId: TileId): boolean {
  const open = state.challenge;
  if (open?.tileId === tileId) return !!open.faceUp;
  const opened = state.log.findLast((e) => e.kind === 'challengeOpened' && e.tileId === tileId);
  return opened?.kind === 'challengeOpened' && !!opened.faceUp;
}

/** One card as the reveal draws it, with the music it starts. */
export function revealCard(card: ChallengeDef, tier: number, version?: number): RevealCard {
  const kind = card.kind === 'opportunity' ? 'opportunity' : 'challenge';
  const game = card.minigame ? MINIGAME_BY_ID.get(card.minigame.game) : undefined;
  let music: MusicScene | undefined;
  if (card.minigame) {
    const s = minigameSettings(card, {
      tier: Math.min(3, tierOf(tier)) as 1 | 2 | 3,
      shownTier: tier,
      ...(version !== undefined ? { version } : {}),
    });
    music = {
      place: 'minigame',
      game: card.minigame.game,
      tier: tierOf(tier),
      ...(s.animal === 'monster' ? { boss: true } : {}),
    };
  } else if (kind === 'opportunity') music = { place: 'opportunity' };
  return {
    cardId: card.id,
    // The version's own name (Traffic Crossing…; 49, section 8.2).
    name: nameFor(card, version),
    kind,
    tier,
    poster: posterFor(card, version),
    ...(game ? { game: game.name } : {}),
    ...(music ? { music } : {}),
  };
}

/** The open challenge's card, or a Split Path's two. Trials don't reveal. */
export function revealCardsFor(open: OpenChallenge): RevealCard[] {
  if (open.replaced) {
    const { cardId, tier, version } = open.replaced;
    const card = CARDS[cardId];
    if (!card || card.kind === 'trial') return [];
    return [{ ...revealCard(card, tier, version), monster: open.gifts ? 'gift' : 'dodge' }];
  }
  const tier = open.shownTier ?? open.tier;
  const ids = [open.cardId, ...(open.alternative ? [open.alternative.cardId] : [])];
  return ids.flatMap((id) => {
    const card = CARDS[id];
    if (!card || card.kind === 'trial') return [];
    const shown = revealCard(card, tier, id === open.cardId ? open.version : undefined);
    // Hot Springs shows its soaks: "4 SOAKS" (47, section 7.8).
    const soaks = card.soaks && id === open.cardId ? open.soaks : undefined;
    // An extreme space's card says so, and by how much (49, section 7).
    const tag = id === open.cardId ? extremeTag(open) : undefined;
    return [
      {
        ...shown,
        ...(soaks !== undefined ? { badge: `${soaks} SOAKS` } : {}),
        ...(tag ? { tag } : {}),
      },
    ];
  });
}

/** Does this open challenge get a reveal? Not a Trial. */
export const revealsFor = (open: OpenChallenge): boolean => revealCardsFor(open).length > 0;

export interface PassedOpening {
  /** The `challengeOpened` event's id. */
  id: number;
  card: RevealCard;
  tileId: TileId;
  faceUp: boolean;
  hikerId?: HikerId;
}

/**
 * Minigame challenges that opened and were passed at once, since this event
 * id (Minigame Master): the reveal plays as usual for each, and the click
 * shows the result as today.
 */
export function passedAsOpened(state: GameState, sinceId: number): PassedOpening[] {
  const fresh = state.log.filter((e) => e.id >= sinceId);
  const out: PassedOpening[] = [];
  fresh.forEach((e, i) => {
    // Nothing passes the Woods Monster as he comes (84, section 3.1).
    if (e.kind !== 'challengeOpened' || e.replaced) return;
    const card = CARDS[e.cardId];
    if (!card || card.kind === 'trial' || !card.minigame) return;
    if (state.challenge?.tileId === e.tileId && state.challenge.cardId === e.cardId) return;
    const done = fresh
      .slice(i + 1)
      .find((x) => x.kind === 'challenge' && x.cardId === e.cardId && x.tileId === e.tileId);
    if (done?.kind !== 'challenge') return;
    const hikerId = done.results[0]?.hikerId;
    out.push({
      id: e.id,
      card: revealCard(card, e.tier ?? card.tier, e.version),
      tileId: e.tileId,
      faceUp: !!e.faceUp,
      ...(hikerId ? { hikerId } : {}),
    });
  });
  return out;
}
