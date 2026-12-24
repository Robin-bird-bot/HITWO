/**
 * A minigame challenge on a tile (docs/design/25-challenges-on-the-map.md,
 * section 3.1): what the challenge pop-up shows for the open challenge, the
 * hikers who play it (with their real packs), and the action the result
 * becomes.
 *
 * - **Banner:** the challenge's name and tier; on the right, the hikers on
 *   the tile.
 * - **Poster:** Wyatt's painted poster when there is one, otherwise its art
 *   for now (the challenge picture, cropped to 2:3 by the frame), otherwise
 *   the placeholder poster (47, section 10).
 * - **IF YOU FAIL:** the punishment, with its numbers rolled.
 */
import { voiceOf } from '../../content/roster';
import {
  CHALLENGE_OPTIONS,
  WOODS_MONSTER_LINE,
  type MinigameChallenge,
} from '../../content/minigameChallenges';
import {
  applyAction,
  challengeHikers,
  validateAction,
  type Action,
  type BiomeId,
  type GameState,
  type MinigameOutcome,
  type OpenChallenge,
  type PrepSpend,
} from '../../engine';
import { dodgeSpeeds, freePrepareSlots } from '../../engine/effects';
import {
  minigameSettings,
  nameFor,
  openMinigameCard,
  prepPack,
} from '../../engine/challenges/minigame';
import { monsterClock } from '../../engine/challenges/woodsMonster';
import { MINIGAME_BY_ID } from '../../minigames/catalog';
import type { Spent } from '../../minigames/prepare';
import type { MinigameHiker, MinigameResult, Tier } from '../../minigames/types';
import { minigameHiker } from '../../minigames/hikers';
import type { CoopTeams, Side } from '../../minigames/coop';
import { isOnline, ownerOf, playerAt, playerUp } from '../../engine/coop';
import { playerColor } from '../../content/playerColors';
import { cardText } from './cardText';
import { extremeTag } from './extremeTag';
import { BALANCE } from '../../config/balance';
import { RESOURCES } from '../../content/resources';
import { posterFor } from '../reveal/posterPath';
import { changesBetween, type Change } from '../../engine/changes';

/** "Alpha Dog: Pearl sits this one out." for each hiker on the tile who does (42, section 15). */
export function sitOutLine(state: GameState, open: OpenChallenge): string | undefined {
  const lines = (open.sitOut ?? []).map((s) => {
    if (s.line) return s.line;
    const name = state.hikers.find((h) => h.id === s.hikerId)?.name ?? s.hikerId;
    return `${s.source}: ${name} sits this one out.`;
  });
  return lines.length ? lines.join(' ') : undefined;
}

/**
 * How long the Woods Monster's Dodge lasts (s): Dodge's length at his tier,
 * times what the biome's Abundance makes it (84-woods-monster-entrance-gift-and-song.md,
 * section 3.2).
 */
export const monsterSecs = (state: Pick<GameState, 'abundance'>, tier: Tier): number =>
  Math.round(BALANCE.minigames.dodge.tiers[tier].lengthSec * monsterClock(state.abundance));

/** The open challenge as the pop-up shows it, or undefined if it isn't a minigame. */
export function popupFor(state: GameState, open: OpenChallenge): MinigameChallenge | undefined {
  const card = openMinigameCard(open);
  if (!card?.minigame) return undefined;
  const game = MINIGAME_BY_ID.get(card.minigame.game);
  const tier = Math.max(1, Math.min(5, open.shownTier ?? open.tier)) as Tier;
  // Its poster, its old art, or its own poster path (the placeholder until Wyatt's file is there).
  const poster = posterFor(card, open.version);
  const here = challengeHikers(state, open);
  // Rule Changer II: the first Prepare slots filled cost nothing (Speed Racer III: in Dodge).
  const free = freePrepareSlots(state, here, card.minigame.game);
  // Speed Racer (Dec 5): who moves faster in Dodge, "hikerId:share,…".
  const faster =
    card.minigame.game === 'dodge'
      ? Object.entries(dodgeSpeeds(state, here))
          .map(([id, n]) => `${id}:${n}`)
          .join(',')
      : '';
  // "If failed: lose 2 Energy." reads "Each hiker who fails: Lose 2 Energy."; a card's own
  // "If your mitten isn't found: …" becomes the label itself.
  const penalty = cardText(card, card.penaltyText, { rolls: open.rolls, at: tier });
  // The Woods Monster (53-dec-7, section 17) takes the punishment of the card
  // he replaced, but not its game's words ("If your mitten isn't found:").
  const monster = !!open.replaced;
  const own = monster ? undefined : /^If (?!failed:|caught:)[^:]+:/i.exec(penalty)?.[0];
  const fail = penalty.replace(monster ? /^[^:]+:\s*/ : /^If [^:]+:\s*/i, '');
  const note = [monster ? WOODS_MONSTER_LINE : undefined, sitOutLine(state, open)]
    .filter(Boolean)
    .join(' ');
  const opportunity = card.kind === 'opportunity';
  return {
    id: card.id,
    // The version's own name (Traffic Crossing…; 49, section 8.2).
    name: nameFor(card, open.version),
    ...(opportunity ? { kind: 'opportunity' as const } : {}),
    tier,
    who: here.map((h) => h.name).join(', '),
    flavor: card.descriptionPlaceholder ? '' : card.description,
    ...(note ? { note } : {}),
    ...(extremeTag(open) ? { tag: extremeTag(open) } : {}),
    ...(poster ? { poster } : {}),
    minigame: card.minigame.game,
    settings: {
      ...minigameSettings(card, open),
      // Dodge's floor by biome (47, section 9.2).
      ...(card.minigame.game === 'dodge' && floorFor(state.section.biome)
        ? { floor: floorFor(state.section.biome)! }
        : {}),
      // And the day's weather on top of it (53, section 9).
      ...(card.minigame.game === 'dodge' ? { weather: state.weather.today } : {}),
      // Its walls on fire in the Nightmare Lands (56, section 10.3).
      ...(card.minigame.game === 'dodge' && wallsFor(state.section.biome) === 'fire'
        ? { walls: 'fire' }
        : {}),
      // An opportunity's resource prizes come from this biome's resources (47, section 5.4).
      ...(opportunity ? { resources: biomeResourceIds(state).join(',') } : {}),
      ...(faster ? { faster } : {}),
      // How long the Woods Monster stays: the less Abundance, the longer (84, section 3.2).
      ...(monster ? { length: monsterSecs(state, tier) } : {}),
      // Who plays, as the Gallery passes it, so the pop-up's numbers that
      // grow with the party (Leaf Raker's clock) are this party's.
      hikers: here.map((h) => h.id),
    },
    game: { name: game?.name ?? card.name, line: game?.description ?? '' },
    ...(CHALLENGE_OPTIONS[card.id] ? { options: CHALLENGE_OPTIONS[card.id] } : {}),
    ifHit: opportunity
      ? [{ who: 'each', label: 'Each hiker keeps:', value: 'what they win' }]
      : [
          {
            who: 'each',
            // Fly Swatter's bites cost every hiker, pass or fail (47, section 1.3).
            label: card.minigame.perFly ? 'Each hiker:' : (own ?? 'Each hiker who fails:'),
            value: fail.charAt(0).toUpperCase() + fail.slice(1),
          },
        ],
    ...(free ? { free } : {}),
  };
}

/**
 * Dodge's floor in a biome: ice in the Alpine and Glacier Fields, hot in the
 * Lava Lands (47, section 9.2), sand in the Painted Hills and the High Desert
 * (52, section 2).
 */
export function floorFor(biome: string): 'ice' | 'hot' | 'sand' | undefined {
  if (biome === 'alpine' || biome === 'glacierFields') return 'ice';
  if (biome === 'lavaLands') return 'hot';
  if (biome === 'paintedHills' || biome === 'highDesert') return 'sand';
  return undefined;
}

/**
 * Dodge's walls in a biome (56-custom-black-diamond-and-shop.md, section
 * 10.3): on fire in the Nightmare Lands (any area, Custom hikes and the
 * Woods Monster's Dodge too), from the biome's effects.
 */
export function wallsFor(biome: string): 'normal' | 'fire' {
  return BALANCE.biomes.effects[biome as BiomeId]?.dodgeWalls ?? 'normal';
}

/** The biome's resources (those it gives at all), for an opportunity's prizes. */
export function biomeResourceIds(state: GameState): string[] {
  const weights = BALANCE.biomes.resourceWeights[state.section.biome] ?? {};
  return RESOURCES.filter((r) => (weights[r.id] ?? 1) > 0).map((r) => r.id);
}

/**
 * The action a finished game becomes: a challenge's pass and fail, or an
 * opportunity's winnings (47-opportunities-and-new-challenges.md, section 5.4).
 */
export function finishAction(
  state: GameState,
  result: MinigameResult,
  spent: readonly Spent[],
  skipped: boolean,
): Action {
  const open = state.challenge;
  const card = open && openMinigameCard(open);
  if (card?.kind === 'opportunity') {
    return {
      type: 'resolveMinigameOpportunity',
      wins: { ...(result.wins ?? {}) },
      ...(result.order ? { order: [...result.order] } : {}),
      // Hiker Dice's Prepare (49-tutorial-gallery-and-rewards.md, section 5.5).
      ...(spent.length ? { spent: spendsOf(spent) } : {}),
    };
  }
  return {
    type: 'resolveMinigameChallenge',
    outcome: outcomeOf(result, skipped),
    spent: spendsOf(spent),
  };
}

/** The hikers on the tile as the game draws them, with their real packs for Prepare. */
export function minigameHikersFor(state: GameState, open: OpenChallenge): MinigameHiker[] {
  return challengeHikers(state, open).map((h) => {
    const pack = prepPack(h);
    const look = minigameHiker(h.characterId ?? h.id, h.color, h.colorId);
    const voice = voiceOf(h);
    return {
      id: h.id,
      name: h.name,
      color: look.color,
      // Their spot's player color: an animated one moves (58, section 19).
      ...(look.colorId ? { colorId: look.colorId } : {}),
      art: look.art,
      pack: pack.resources,
      items: pack.items,
      ...(voice ? { voice } : {}),
      ...(h.family === 'plush' ? { plush: true as const } : {}),
    };
  });
}

/**
 * Pass and play (72-pass-and-play.md, section 7): who plays which hiker in
 * the game, and the player whose turn it is plays first. Single player: none.
 */
export function coopTeamsFor(
  state: GameState,
  hikers: readonly MinigameHiker[],
): CoopTeams | undefined {
  const coop = state.coop;
  // Online, every hiker's own player plays them, on their own device: no handing over.
  if (!coop || isOnline(state)) return undefined;
  const player = (i: Side) => ({
    name: playerAt(coop, i).name,
    color: playerColor(playerAt(coop, i).colorId).shade,
  });
  return {
    owners: Object.fromEntries(hikers.map((h) => [h.id, ownerOf(state, h.id) as Side])),
    first: playerUp(state) as Side,
    players: [player(0), player(1)],
  };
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
    ...(result.fell?.length ? { fell: [...result.fell] } : {}),
    ...(result.clean ? { clean: true as const } : {}),
    ...(result.found && Object.keys(result.found).length
      ? { found: Object.fromEntries(Object.entries(result.found).map(([id, r]) => [id, [...r]])) }
      : {}),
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
