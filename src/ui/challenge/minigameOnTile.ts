/**
 * A minigame challenge on a tile (docs/design/25-challenges-on-the-map.md,
 * section 3.1): what the challenge pop-up shows for the open challenge, the
 * hikers who play it (with their real packs), and the action the result
 * becomes.
 *
 * - **Banner:** the challenge's name and tier; on the right, the hikers on
 *   the tile.
 * - **Poster:** Wyatt's painted poster when there is one, otherwise its art
 *   for now (the challenge picture, cropped to 2:3 by the frame).
 * - **IF YOU FAIL:** the punishment, with its numbers rolled.
 */
import { voiceOf } from '../../content/roster';
import { asset } from '../../config/assets';
import {
  CHALLENGE_OPTIONS,
  POSTERS,
  type MinigameChallenge,
} from '../../content/minigameChallenges';
import {
  applyAction,
  challengeHikers,
  validateAction,
  type Action,
  type GameState,
  type MinigameOutcome,
  type OpenChallenge,
  type PrepSpend,
} from '../../engine';
import { freePrepareSlots } from '../../engine/effects';
import {
  minigameSettings,
  openMinigameCard,
  prepPack,
  versionOf,
} from '../../engine/challenges/minigame';
import { MINIGAME_BY_ID } from '../../minigames/catalog';
import type { Spent } from '../../minigames/prepare';
import type { MinigameHiker, MinigameResult, Tier } from '../../minigames/types';
import { minigameHiker } from '../../minigames/hikers';
import { cardText } from './cardText';
import { changesBetween, type Change } from '../../engine/changes';

/** "Alpha Dog: Pearl sits this one out." for each hiker on the tile who does (42, section 15). */
export function sitOutLine(state: GameState, open: OpenChallenge): string | undefined {
  const lines = (open.sitOut ?? []).map((s) => {
    const name = state.hikers.find((h) => h.id === s.hikerId)?.name ?? s.hikerId;
    return `${s.source}: ${name} sits this one out.`;
  });
  return lines.length ? lines.join(' ') : undefined;
}

/** The open challenge as the pop-up shows it, or undefined if it isn't a minigame. */
export function popupFor(state: GameState, open: OpenChallenge): MinigameChallenge | undefined {
  const card = openMinigameCard(open);
  if (!card?.minigame) return undefined;
  const game = MINIGAME_BY_ID.get(card.minigame.game);
  const tier = Math.max(1, Math.min(5, open.shownTier ?? open.tier)) as Tier;
  const art = versionOf(card, open.version)?.artFile ?? card.artFile ?? card.id;
  const poster = POSTERS[card.id] ?? (card.art ? asset(`challenges/${art}.jpg`) : undefined);
  const here = challengeHikers(state, open);
  // Rule Changer II: the first Prepare slots filled cost nothing.
  const free = freePrepareSlots(state, here);
  const fail = cardText(card, card.penaltyText, { rolls: open.rolls, at: tier }).replace(
    /^If (failed|caught):\s*/i,
    '',
  );
  return {
    id: card.id,
    name: card.name,
    tier,
    who: here.map((h) => h.name).join(', '),
    flavor: card.descriptionPlaceholder ? '' : card.description,
    ...(sitOutLine(state, open) ? { note: sitOutLine(state, open) } : {}),
    ...(poster ? { poster } : {}),
    minigame: card.minigame.game,
    settings: minigameSettings(card, open),
    game: { name: game?.name ?? card.name, line: game?.description ?? '' },
    ...(CHALLENGE_OPTIONS[card.id] ? { options: CHALLENGE_OPTIONS[card.id] } : {}),
    ifHit: [
      {
        who: 'each',
        // Fly Swatter's bites cost every hiker, pass or fail (47, section 1.3).
        label: card.minigame.perFly ? 'Each hiker:' : 'Each hiker who fails:',
        value: fail.charAt(0).toUpperCase() + fail.slice(1),
      },
    ],
    ...(free ? { free } : {}),
  };
}

/** The hikers on the tile as the game draws them, with their real packs for Prepare. */
export function minigameHikersFor(state: GameState, open: OpenChallenge): MinigameHiker[] {
  return challengeHikers(state, open).map((h) => {
    const pack = prepPack(h);
    const look = minigameHiker(h.characterId ?? h.id, h.color);
    const voice = voiceOf(h);
    return {
      id: h.id,
      name: h.name,
      color: look.color,
      art: look.art,
      pack: pack.resources,
      items: pack.items,
      ...(voice ? { voice } : {}),
      ...(h.family === 'plush' ? { plush: true as const } : {}),
    };
  });
}

/** What Prepare spent, as the engine takes it. */
export const spendsOf = (spent: readonly Spent[]): PrepSpend[] =>
  spent.map((s) => ({
    hiker: s.hiker,
    kind: s.thing.kind === 'item' ? 'item' : 'resource',
    id: s.thing.id,
    count: s.count,
  }));

/** How the game went, as the engine takes it (SKIP IT: everyone passes). */
export function outcomeOf(result: MinigameResult, skipped: boolean): MinigameOutcome {
  if (skipped) return { passed: [], skipped: true };
  return {
    passed: [...result.safe],
    ...(result.pays ? { pays: result.pays } : {}),
    ...(result.order ? { order: [...result.order] } : {}),
  };
}

/**
 * Exactly what will happen to each hiker when this resolves
 * (47-opportunities-and-new-challenges.md, section 1.1): the engine is pure
 * and seeded, so applying the action to a copy now gives the same result as
 * applying it for real on Continue. Every change shows: stats, resources,
 * items and their uses, conditions with their length, injuries, going back,
 * XP, and the shortfall penalty with its cause.
 */
export function changesOf(state: GameState, action: Action): Record<string, Change[]> {
  if (validateAction(state, action)) return {};
  const after = applyAction(state, action);
  return changesBetween(
    state,
    after,
    state.hikers.map((h) => h.id),
  );
}
