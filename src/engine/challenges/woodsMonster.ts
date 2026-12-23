/**
 * The Woods Monster (53-dec-7-fixes-games-and-dodge-weather.md, section 17;
 * 84-woods-monster-entrance-gift-and-song.md, sections 1 and 3): a rare
 * surprise. When hikers land on a tile whose card nobody has seen, he may be
 * waiting there instead.
 *
 * - **Two versions, by the biome's Abundance** (84, section 1.1): up to
 *   `challengeUpTo` he takes a challenge (Dodge's boss); from `gift.from` he
 *   takes an opportunity, and gives the party a gift (woodsMonsterGift.ts).
 * - **How rare:** the challenge, `BALANCE.woodsMonster.chance` by day or at
 *   night, more as Abundance runs low, times the level's; the gift, a chance
 *   that rises with Abundance. The roll is the tile's own, from a stream of
 *   its own (the run's seed, the section and the tile), so a reload gives the
 *   same and no other roll moves.
 * - **He rests** `restDays` days after he comes, either version
 *   (`state.woodsMonsterDay`; 84, section 1.4).
 * - **Never on** Mystery, extreme or Choice spaces, nor on a card the party
 *   has seen (`cardSeen`), so he can't be scouted. Claude's calls: never on a
 *   card whose punishment comes from its own game (`replaceable`), nor on
 *   Hot Springs, which stays on its tile for later soaks (`giftable`).
 * - **His Dodge** opens one tier higher than the card's (at most Tier V),
 *   with that card's punishment worked out at his tier, and the open
 *   challenge keeps the card he took (`replaced`). Every active hiker plays,
 *   wherever they are, and nothing lets one sit it out (84, section 3.1).
 *
 * The debug panel can make him take the next card he could
 * (`state.debugMonster`), whatever the odds, the Abundance or the rest.
 */
import { BALANCE } from '../../config/balance';
import { difficultyOf, WOODS_MONSTER_MAX } from '../../config/difficulty';
import { CARDS } from '../../content/challenges';
import { WOODS_MONSTER, WOODS_MONSTER_ID } from '../../content/minigameChallenges';
import { hashText, nextFloat, seedRng } from '../rng';
import type {
  GameState,
  Hiker,
  OpenChallenge,
  RngState,
  SpecialSpace,
  Tile,
  TileId,
} from '../types';
import { TOP_TIER } from './pick';
import type { CardDef, ChallengeDef } from './types';

const WM = BALANCE.woodsMonster;

/** What he does with the card he takes: his Dodge, or his gift. */
export type MonsterVersion = 'dodge' | 'gift';

/** Spaces he never takes; for his Dodge, an opportunity space too. */
const NEVER_ON: readonly SpecialSpace[] = ['mystery', 'extreme', 'choice'];

/** A stream of this tile's own: the same every time for the run, the section and the tile. */
export const monsterStream = (
  state: Pick<GameState, 'seed' | 'sectionIndex'>,
  tileId: TileId,
  what: 'monster' | 'gift',
): RngState => seedRng(hashText(`${state.seed}|${state.sectionIndex}|${tileId}|${what}`));

/** This tile's own roll, 0 to 1. */
export function monsterRoll(state: Pick<GameState, 'seed' | 'sectionIndex'>, tileId: TileId) {
  return nextFloat(monsterStream(state, tileId, 'monster'));
}

/** The biome's Abundance in whole points, as its bar shows it. */
const abundanceOf = (state: Pick<GameState, 'abundance'>): number => Math.floor(state.abundance);

/** What the biome's Abundance multiplies his challenge's chance by (0: his gift's range). */
export function abundanceTimes(abundance: number): number {
  const a = Math.floor(abundance);
  if (a > WM.challengeUpTo) return 0;
  if (a <= 0) return WM.byAbundance.empty;
  return a <= WM.byAbundance.lowUpTo ? WM.byAbundance.low : 1;
}

/**
 * The chance he takes a challenge: more at night and with Abundance low,
 * times the level's, at most `WOODS_MONSTER_MAX` (54, section 2; 84, section 1.2).
 */
export const monsterChance = (
  state: Pick<GameState, 'phase' | 'difficulty' | 'abundance'>,
): number =>
  Math.min(
    WOODS_MONSTER_MAX,
    (state.phase === 'night' ? WM.chance.night : WM.chance.day) *
      abundanceTimes(state.abundance) *
      difficultyOf(state).woodsMonsterMultiplier,
  );

/**
 * The chance he takes an opportunity and gives a gift: none below
 * `gift.from`, then rising evenly to the most at the top of the bar. Claude's
 * call: the level doesn't change it (84, section 1.2).
 */
export function giftChance(state: Pick<GameState, 'abundance'>): number {
  const { from, chance } = WM.gift;
  const a = abundanceOf(state);
  if (a < from) return 0;
  const share = Math.min(1, (a - from) / (BALANCE.abundance.max - from));
  return chance[0] + (chance[1] - chance[0]) * share;
}

/** Is he resting: did he come in the last `restDays` days (84, section 1.4)? */
export const monsterRests = (state: Pick<GameState, 'day' | 'woodsMonsterDay'>): boolean =>
  state.woodsMonsterDay !== undefined && state.day < state.woodsMonsterDay + WM.restDays;

/** His tier: one higher than the card he took, at most Tier V. */
export const monsterTier = (tier: number): number => Math.min(TOP_TIER, tier + WM.tierUp);

/**
 * How long he stays, times Dodge's length: `atEmpty` with no Abundance,
 * falling evenly to `atTop` at the most he can still take a challenge at
 * (84, section 3.2).
 */
export function monsterClock(abundance: number): number {
  const { atEmpty, atTop } = WM.clock;
  const share = Math.max(0, Math.min(1, abundance / WM.challengeUpTo));
  return atEmpty + (atTop - atEmpty) * share;
}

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
 * Can he take this challenge's place? Not an opportunity or a Trial, and not
 * one whose punishment comes from its own game: what Squirrel Theft stole,
 * Fly Swatter's flies, Sketchy Bridge's breaker, Coastal Cliff's edge.
 * TODO(wyatt): Claude's call; those cards keep their own game.
 */
export function replaceable(card: CardDef): boolean {
  if (card.kind !== 'challenge' || card.id === WOODS_MONSTER_ID) return false;
  const game = card.minigame;
  return card.penalty.length > 0 && !game?.keepsPays && !game?.perFly && !game?.hurt && !game?.fall;
}

/** Can he take this opportunity and give a gift instead? Any but Hot Springs (Claude's call). */
export const giftable = (card: CardDef): boolean => card.kind === 'opportunity' && !card.soaks;

/**
 * Is the Woods Monster waiting on this tile, in place of its card, and with
 * what? Ask before the card leaves the tile (a card shown there counts as seen).
 */
export function monsterWaits(
  state: GameState,
  tile: Tile,
  card: CardDef,
  alternative?: string,
): MonsterVersion | undefined {
  if (alternative || (tile.special && NEVER_ON.includes(tile.special))) return undefined;
  let version: MonsterVersion;
  if (giftable(card)) version = 'gift';
  else if (replaceable(card) && !tile.opportunity && tile.special !== 'opportunity')
    version = 'dodge';
  else return undefined;
  if (cardSeen(state, tile)) return undefined;
  if (state.debugMonster) return version;
  if (monsterRests(state)) return undefined;
  const chance = version === 'gift' ? giftChance(state) : monsterChance(state);
  return monsterRoll(state, tile.id) < chance ? version : undefined;
}

/** He came: he rests from today, and the debug panel's push is used up. */
export function meetMonster(state: GameState): void {
  state.woodsMonsterDay = state.day;
  delete state.debugMonster;
}

/**
 * Who he comes for, either version: every active hiker in the party, wherever
 * they are (not passed out, checked in or gone; 84, sections 3.1 and 4.2).
 */
export const monsterHikers = (state: Pick<GameState, 'hikers'>): Hiker[] =>
  state.hikers.filter((h) => h.status === 'active');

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
