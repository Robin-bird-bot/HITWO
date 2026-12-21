/**
 * Picking what a new tile holds (04-challenges.md and the Nov 5 update, 3d):
 * - The tier (15-challenge-tiers.md, Nov 25): each tile's challenge rolls
 *   its tier from its biome's table (Normal, or Nightmare's), fixed for that
 *   tile (from the run's seed, the section and the tile), then the tile's
 *   Harder/Easier changes and the difficulty's offset are added. Above
 *   Tier III it plays a Tier III card with its ranges scaled up.
 * - Roll the mix (70% challenge, 20% Trial, 10% opportunity).
 * - Keep cards whose nodes match the tile, whose tier matches, whose gates
 *   pass (snow, weather, afternoon, a Dog here), whose systems exist, and
 *   that this section hasn't used.
 * - Special spaces: Opportunity is always an opportunity; Challenge draws
 *   from the next tier's list (Tier III, with none above, scales ×1.5);
 *   Extreme from 2 or more tiers up (49-tutorial-gallery-and-rewards.md,
 *   section 7); Choice offers two challenges.
 */
import { BALANCE } from '../../config/balance';
import { difficultyOf } from '../../config/difficulty';
import { biomeStage, fixedTierAt } from '../areas';
import { customTwist } from '../custom';
import { isOneGame, playsHere } from './gamesOff';
import { CHALLENGES, OPPORTUNITIES, TRIALS } from '../../content/challenges';
import { int, nextFloat, seedRng, weightedPick } from '../rng';
import type { GameState, Hiker, RngState, Tile } from '../types';
import type { CardDef, ChallengeKind, Gate, Tier } from './types';

export interface Picked {
  cardId: string;
  /** The tier of the card it plays (I to III). */
  tier: Tier;
  /** The tier it shows (I to V): above III, a Tier III card scaled up. */
  shownTier: number;
  /** Ranges are scaled by this (TIER_SCALE when a Tier III card plays one tier up). */
  scale: number;
  /** A Choice space: the other challenge the party could pick instead. */
  alternative?: string;
}

const MAX_TIER: Tier = 3;

/** Why a card can't be played at all yet, if anything (a system that isn't built). */
export function notPlayableYet(card: CardDef): string | undefined {
  if (card.kind === 'trial') {
    // Trials are switched off for now (Phase 10.6), Rocco's included.
    if (card.enabled === false) return 'Trials are switched off for now.';
    return card.goal.kind === 'off' ? card.goal.waitingOn : undefined;
  }
  // Cost cards, and the opportunities switched off (47-opportunities-and-new-challenges.md, section 5.1).
  if (card.enabled === false) return 'Switched off for now.';
  return card.waitingOn;
}

export function gatePasses(gate: Gate, state: GameState, onTile: readonly Hiker[]): boolean {
  switch (gate) {
    case 'snow':
      return !!state.snowy;
    // Weather no longer picks challenges (Phase 10.6): Storm, Lightning and
    // Blazing Sun can come up in any weather. TODO(wyatt): or leave them out?
    case 'stormy':
    case 'sunny':
      return true;
    case 'afternoon':
      return state.phase === 'afternoon';
    case 'dogOnTile':
      return onTile.some((h) => h.family === 'dog');
  }
}

function nodesMatch(card: CardDef, tile: Tile): boolean {
  if (card.nodes === 'any') return true;
  return tile.nodes.some((n) => n.type !== 'caps' && card.nodes.includes(n.type));
}

/** Can this card appear on this tile right now (ignoring "used this section")? */
export function cardFits(
  card: CardDef,
  state: GameState,
  tile: Tile,
  onTile: readonly Hiker[],
  tier: Tier,
): boolean {
  if (notPlayableYet(card)) return false;
  // A card for one biome fits nowhere else (47-opportunities-and-new-challenges.md,
  // section 9.3); in Custom's Random Mode, anywhere (56, section 9.7).
  // A daily's One Game (74, section 4.4): its cards go on any challenge tile.
  const one = card.kind === 'challenge' && isOneGame(state, card);
  if (
    card.kind !== 'trial' &&
    card.biomes &&
    !one &&
    !card.biomes.includes(state.section.biome) &&
    !customTwist(state, 'randomMode')
  ) {
    return false;
  }
  // Opportunities are written for Tier I and can appear at any tier; a
  // challenge from its "From" tier on (24-challenges-reset.md, section 4).
  if (card.kind === 'trial' ? card.tier !== tier : card.tier > tier) return false;
  if (!one && !nodesMatch(card, tile)) return false;
  // A Custom hike's minigames switched off (56, section 9.5).
  if (card.kind !== 'trial' && !playsHere(state, card, tile, tier)) return false;
  return (card.gates ?? []).every((g) => gatePasses(g, state, onTile));
}

function pool(kind: ChallengeKind): readonly CardDef[] {
  if (kind === 'trial') return TRIALS;
  if (kind === 'opportunity') return OPPORTUNITIES;
  return CHALLENGES;
}

/** Picks one card of a kind, preferring ones this section hasn't used. */
function pickOne(
  rng: RngState,
  kind: ChallengeKind,
  state: GameState,
  tile: Tile,
  onTile: readonly Hiker[],
  tier: Tier,
  exclude: readonly string[] = [],
): string | undefined {
  const fits = pool(kind).filter(
    (c) => cardFits(c, state, tile, onTile, tier) && !exclude.includes(c.id),
  );
  // Repeats are fine for challenges now (Nov 26 evening); opportunities keep their rule.
  const fresh = kind === 'challenge' ? fits : fits.filter((c) => !state.usedCards.includes(c.id));
  const from = fresh.length ? fresh : fits;
  if (!from.length) return undefined;
  return weightedPick(
    rng,
    from.map((c) => ({ item: c.id, weight: BALANCE.challenges.weights[c.id] ?? 1 })),
  );
}

/**
 * Binoculars' decoys (37-item-tiers.md, section 7): challenges that could be
 * on this tile at the same tier, from the biome's pool, never the real one.
 */
export function decoyChallenges(
  state: GameState,
  rng: RngState,
  tile: Tile,
  tier: number,
  realId: string,
  count: number,
): string[] {
  const t = Math.max(1, Math.min(TOP_TIER, tier)) as Tier;
  const fits = CHALLENGES.filter((c) => c.id !== realId && cardFits(c, state, tile, [], t));
  const out: string[] = [];
  const pool = [...fits];
  while (out.length < count && pool.length) {
    const i = Math.floor(nextFloat(rng) * pool.length);
    const [c] = pool.splice(i, 1);
    if (c) out.push(c.id);
  }
  return out;
}

/** The highest tier a challenge can have. */
export const TOP_TIER = 5;

/** A small, steady hash of a string (FNV-1a), to seed a tile's own roll. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Which biome of the run a section is (0, 1 or 2), for the tier tables. */
function biomeIndex(state: GameState): number {
  // The section's place in the run, whichever biome it is (43-phase-12f.md,
  // section 4); on a one-biome hike, the area reached (56, section 18.2).
  return Math.max(0, Math.min(2, biomeStage(state)));
}

/**
 * A tile's rolled tier, from its biome's row of Normal's table at every level
 * (54-difficulty-storm-and-food.md, section 2: the level's offset goes on
 * after). It's fixed for the tile: the roll comes from the run's seed, the
 * section and the tile, so it never changes on a reload and scouting tools
 * see the same tier.
 */
export function rolledTier(state: GameState, tile: Pick<Tile, 'id'>): number {
  const table = BALANCE.challenges.tierTables.normal[biomeIndex(state)]!;
  const rng = seedRng(hash(`${state.seed}|${state.sectionIndex}|${tile.id}`));
  return weightedPick(
    rng,
    table.map(([tier, weight]) => ({ item: tier, weight })),
  );
}

/**
 * Random Mode's tier for a tile (56-custom-black-diamond-and-shop.md,
 * section 2.6): I to V evenly, fixed for the tile like its rolled tier.
 */
export function randomTier(state: GameState, tile: Pick<Tile, 'id'>): number {
  const rng = seedRng(hash(`${state.seed}|${state.sectionIndex}|${tile.id}|random`));
  return int(rng, 1, TOP_TIER);
}

/**
 * The tier a tile's card plays at, before Challenge spaces (54, section 2):
 * the rolled tier plus the level's offset, kept within I to V, then the
 * tile's own bonus. Fixed tiers (Black Diamond): the tier of the tile's part
 * of the whole trail (56, section 18.1).
 */
export function tileTier(state: GameState, tile: Tile): number {
  const d = difficultyOf(state);
  // Custom's Random Mode (56, section 9.7): any tier, I to V, evenly.
  if (customTwist(state, 'randomMode')) return randomTier(state, tile) + (tile.tierBonus ?? 0);
  const fixed = fixedTierAt(state, tile.row);
  if (fixed) return fixed;
  const base = Math.max(1, Math.min(TOP_TIER, rolledTier(state, tile) + d.challengeTierOffset));
  return base + (tile.tierBonus ?? 0);
}

/**
 * How many tiers an extreme space wants on top of the biome's
 * (49-tutorial-gallery-and-rewards.md, section 7): `minTiers`, then each of
 * `moreChances` in turn adds one more, the next only if the last hit. Fixed
 * for the tile, like its rolled tier: from the run's seed, the section and
 * the tile.
 */
export function extremeRoll(state: GameState, tile: Pick<Tile, 'id'>): number {
  const X = BALANCE.extreme;
  const rng = seedRng(hash(`${state.seed}|${state.sectionIndex}|${tile.id}|extreme`));
  let n = X.minTiers;
  for (const chance of X.moreChances) {
    if (nextFloat(rng) >= chance) break;
    n += 1;
  }
  return n;
}

/**
 * An extreme space's tier (capped at V), and how many tiers it added over
 * the biome's after the cap (the card's EXTREME · +n TIERS).
 */
export function extremeTier(state: GameState, tile: Tile): { tier: number; added: number } {
  // Fixed tiers (Black Diamond): its part's tier whatever an extreme space says.
  const fixed = fixedTierAt(state, tile.row);
  if (fixed) return { tier: fixed, added: 0 };
  const cap = Math.min(TOP_TIER, BALANCE.extreme.cap);
  const base = Math.max(1, Math.min(cap, tileTier(state, tile)));
  const tier = Math.min(cap, base + extremeRoll(state, tile));
  return { tier, added: tier - base };
}

/**
 * The tier a tile's challenge plays at, before the I to V limits: a
 * challenge space one higher, an extreme space 2 or more higher.
 */
export function spaceTier(state: GameState, tile: Tile): number {
  const fixed = fixedTierAt(state, tile.row);
  if (fixed) return fixed;
  if (tile.special === 'extreme') return extremeTier(state, tile).tier;
  return tileTier(state, tile) + (tile.special === 'challenge' ? 1 : 0);
}

/**
 * Opportunities have one list, written for Tier I: their X ranges scale by
 * TIER_SCALE for each tier above I (Nov 6 update). TODO(wyatt): first guess.
 */
function opportunityScale(tier: number): number {
  return BALANCE.challenges.tierScale ** Math.max(0, tier - 1);
}

/** Splits a tier (I to V) into the card's tier (I to III) and a scale (above III). */
export function playable(tier0: number): { tier: Tier; scale: number; shownTier: number } {
  const tier = Math.max(1, Math.min(TOP_TIER, tier0));
  if (tier <= MAX_TIER) return { tier: tier as Tier, scale: 1, shownTier: tier };
  return {
    tier: MAX_TIER,
    scale: BALANCE.challenges.tierScale ** (tier - MAX_TIER),
    shownTier: tier,
  };
}

/**
 * A Mystery space's roll (47-opportunities-and-new-challenges.md, section
 * 15.6): a challenge or an opportunity, 50–50, at a random tier from I to III
 * whatever the biome. Fixed for the tile, like a tier: from the run's seed,
 * the section and the tile.
 */
export function mysteryRoll(
  state: GameState,
  tile: Pick<Tile, 'id'>,
): { kind: ChallengeKind; tier: Tier } {
  const M = BALANCE.mystery;
  const rng = seedRng(hash(`${state.seed}|${state.sectionIndex}|${tile.id}|mystery`));
  const kind: ChallengeKind = nextFloat(rng) < M.opportunity ? 'opportunity' : 'challenge';
  return { kind, tier: int(rng, M.tiers[0], M.tiers[1]) as Tier };
}

export function pickForTile(
  state: GameState,
  rng: RngState,
  tile: Tile,
  onTile: readonly Hiker[],
): Picked | undefined {
  // A Mystery space: its own roll, from the whole lists. If nothing of that
  // kind fits the tile, the other kind (it always holds something).
  if (tile.special === 'mystery') {
    const roll = mysteryRoll(state, tile);
    const kinds: ChallengeKind[] =
      roll.kind === 'opportunity' ? ['opportunity', 'challenge'] : ['challenge', 'opportunity'];
    for (const k of kinds) {
      const id = pickOne(rng, k, state, tile, onTile, roll.tier);
      if (id) {
        return {
          cardId: id,
          tier: roll.tier,
          shownTier: roll.tier,
          scale: k === 'opportunity' ? opportunityScale(roll.tier) : 1,
        };
      }
    }
    return undefined;
  }

  const base = tileTier(state, tile);

  if (tile.special === 'opportunity') {
    const { tier, shownTier } = playable(base);
    const id = pickOne(rng, 'opportunity', state, tile, onTile, tier);
    return id ? { cardId: id, tier, shownTier, scale: opportunityScale(base) } : undefined;
  }

  if (tile.special === 'challenge' || tile.special === 'extreme') {
    // The next tier's list (Wyatt, Nov 5); an extreme space's 2 or more up
    // (49, section 7). Above Tier III it scales.
    const { tier, scale, shownTier } = playable(spaceTier(state, tile));
    const id = pickOne(rng, 'challenge', state, tile, onTile, tier);
    return id ? { cardId: id, tier, shownTier, scale } : undefined;
  }

  const { tier, scale, shownTier } = playable(base);

  if (tile.special === 'choice') {
    const first = pickOne(rng, 'challenge', state, tile, onTile, tier);
    if (!first) return undefined;
    const second = pickOne(rng, 'challenge', state, tile, onTile, tier, [first]);
    return { cardId: first, tier, shownTier, scale, ...(second ? { alternative: second } : {}) };
  }

  // A plain tile (Phase 10.6): what the section placed there. An opportunity
  // tile only draws opportunities; a challenge tile falls back to an
  // opportunity only if no challenge fits its nodes.
  const kinds: ChallengeKind[] = tile.opportunity ? ['opportunity'] : ['challenge', 'opportunity'];
  for (const k of kinds) {
    const id = pickOne(rng, k, state, tile, onTile, tier);
    if (id)
      return {
        cardId: id,
        tier,
        shownTier,
        scale: k === 'opportunity' ? opportunityScale(base) : scale,
      };
  }
  return undefined;
}
