/**
 * Which hikes the bot plays (91-final-clean-up.md, section 7): the level, the
 * length, the party and the players, all from the seed, so a failing seed is
 * the whole recipe for playing it again.
 */
import { BIOMES } from '../content/biomes';
import { HELPERS, TWISTS } from '../content/customRules';
import { ROSTER, canJoin, isPlayable } from '../content/roster';
import type { PlayerColorId } from '../content/playerColors';
import { createGame, type HikerSetup, type NewGameOptions } from '../engine';
import type { CoopPlayers, PlayerIndex } from '../engine/coop';
import { customReset, type CustomRules } from '../engine/custom';
import { int, pick, roll, seedRng, shuffle } from '../engine/rng';
import type { BiomeId, GameState, RngState } from '../engine/types';
import { autoPack } from '../packing/logic';
import { kitPicksFor } from '../config/difficulty';
import { seatsFor } from '../packing/seats';
import { dailyFor, dailyState } from '../store/daily';
import { dailySetups, dailyStarts } from '../ui/daily/dailyStart';

/** Every kind of hike, in turn: seed 0 plays the first, seed 1 the next, and so on. */
export const KINDS = [
  'easy',
  'easyFull',
  'medium',
  'mediumFull',
  'hard',
  'blackDiamond',
  'endless',
  'customNightmare',
  'customBiomes',
  'customWild',
  'pass',
  'serpentine',
  'daily',
] as const;
export type HikeKind = (typeof KINDS)[number];

/** Every hiker with Skill Trails. */
export const PLAYABLE = ROSTER.filter((h) => isPlayable(h.id)).map((h) => h.id);

export interface HikePlan {
  seed: number;
  kind: HikeKind;
  size: number;
  /** The party, by id. */
  party: string[];
  /** Go on past the summit (Black Diamond's Endless). */
  endless: boolean;
  /** A helping hand each morning (`help` in moves.ts), so the bot sees the late game too. */
  helped: boolean;
  options: NewGameOptions;
}

/** A random party the rules allow: nobody twice, nobody's variant beside them. */
export function partyOf(dice: RngState, size: number): HikerSetup[] {
  const party: string[] = [];
  for (const h of shuffle(dice, ROSTER)) {
    if (party.length < size && canJoin(party, h.id)) party.push(h.id);
  }
  return party.map((id) => ROSTER.find((h) => h.id === id)!);
}

const PEOPLE = ['Ana', 'Bo', 'Cy', 'Di'];
const COLORS: PlayerColorId[] = ['orange', 'blue', 'yellow', 'purple'];
/** The players of a co-op hike, for `newCoop`. */
export const playersOf = (n: number): CoopPlayers =>
  PEOPLE.slice(0, n).map((name, i) => ({
    passId: `pass-${name.toLowerCase()}`,
    name,
    colorId: COLORS[i]!,
  })) as unknown as CoopPlayers;

/** A random Custom rule set: a few dials' worth of twists and helpers, games and items off. */
function wild(dice: RngState): CustomRules {
  const rules = customReset();
  const biomes = Object.keys(BIOMES) as BiomeId[];
  rules.biomes = Array.from({ length: int(dice, 1, 3) }, () =>
    roll(dice, 0.3) ? 'random' : pick(dice, biomes),
  );
  rules.tilesPerBiome = int(dice, 4, 9);
  for (const t of shuffle(dice, TWISTS).slice(0, int(dice, 1, 4))) {
    rules.twists[t.id] = t.steps.length > 1 && roll(dice, 0.5) ? 2 : 1;
  }
  rules.helpers = shuffle(dice, HELPERS)
    .slice(0, int(dice, 0, 3))
    .map((h) => h.id);
  rules.dials.startLevel = int(dice, 1, 3);
  rules.dials.appetitePerPhase = roll(dice, 0.2) ? 1 : 0;
  return rules;
}

/** One biome each for three hikes in a row, until every biome has been walked. */
function threeBiomes(seed: number): CustomRules {
  const rules = customReset();
  const all = Object.keys(BIOMES) as BiomeId[];
  const at = Math.floor(seed / KINDS.length) * 3;
  rules.biomes = [0, 1, 2].map((i) => all[(at + i) % all.length]!);
  rules.tilesPerBiome = 4;
  return rules;
}

/** A day's Daily Challenge, from the start of 2026 on: another day each time it comes round. */
function dailyOptions(seed: number, dice: RngState): NewGameOptions {
  const day = new Date(Date.UTC(2026, 0, 1 + Math.floor(seed / KINDS.length)));
  const daily = dailyFor(day.toISOString().slice(0, 10), {
    unlocked: shuffle(dice, PLAYABLE).slice(0, 12),
  });
  const starts = dailyStarts(daily, {}, 1);
  return {
    seed: daily.seed,
    hikers: dailySetups(daily, starts, COLORS),
    custom: daily.rules,
    daily: dailyState(daily, 1, starts),
    startingResources: true,
  };
}

/** The hike this seed plays. */
export function planOf(seed: number, only?: HikeKind): HikePlan {
  const dice = seedRng((seed ^ 0x5eed) >>> 0);
  const kind = only ?? KINDS[seed % KINDS.length]!;
  if (kind === 'daily') {
    const options = dailyOptions(seed, dice);
    const party = options.hikers.map((h) => h.id);
    return {
      seed,
      kind,
      size: party.length,
      party,
      endless: false,
      helped: roll(dice, 0.5),
      options,
    };
  }
  const coop = kind === 'pass' || kind === 'serpentine';
  const round = Math.floor(seed / KINDS.length);
  // Every size comes round for every kind.
  const size = coop ? 2 + ((round + seed) % 5) : 1 + ((round + seed) % 6);
  const setups = partyOf(dice, size).map((h, i) =>
    coop ? { ...h, player: (i % 2) as PlayerIndex } : h,
  );
  const custom =
    kind === 'customNightmare'
      ? { ...customReset(), biomes: ['nightmareLands' as BiomeId, 'random' as const] }
      : kind === 'customBiomes'
        ? threeBiomes(seed)
        : kind === 'customWild'
          ? wild(dice)
          : undefined;
  const difficulty =
    kind === 'easy' || kind === 'easyFull'
      ? 'easy'
      : kind === 'hard' || kind === 'blackDiamond'
        ? kind
        : kind === 'endless'
          ? 'blackDiamond'
          : 'medium';
  const full = kind === 'easyFull' || kind === 'mediumFull';
  const packed = roll(dice, 0.8)
    ? autoPack({
        seed,
        seats: seatsFor(seed, setups, custom),
        kit: kitPicksFor(difficulty, custom),
      })
    : undefined;
  return {
    seed,
    kind,
    size,
    party: setups.map((h) => h.id),
    endless: kind === 'endless',
    // Endless starts at Black Diamond's summit, which random play never reaches alone.
    helped: kind === 'endless' || roll(dice, 0.5),
    options: {
      seed,
      hikers: setups,
      difficulty,
      length: full ? 'full' : 'normal',
      ...(packed ? { packed } : { startingResources: true }),
      ...(custom ? { custom } : {}),
      ...(coop
        ? {
            coop: {
              players: playersOf(2),
              order: kind === 'pass' ? ('normal' as const) : ('serpentine' as const),
            },
          }
        : {}),
    },
  };
}

export const startOf = (plan: HikePlan): GameState => createGame(plan.options);
