/**
 * The four levels (54-difficulty-storm-and-food.md, sections 2 to 4): every
 * number a level changes, in one place. A hike saves its level, its length,
 * its middle rows and its storm rule when it's made (`createGame`), and reads
 * those from the state after that, never this table's live numbers.
 *
 * Building with levels from now on (section 10): a new feature that needs a
 * per-level number adds it here with the same value at every level until it's
 * tuned. Medium is tuned as things are built; the others stay first guesses.
 *
 * Numbers in [brackets] in the spec are first guesses: TODO(wyatt).
 */
import type { CustomRules } from '../engine/custom';
import type { BiomeId } from '../engine/types';
import { BALANCE } from './balance';

export type DifficultyId = 'easy' | 'medium' | 'hard' | 'blackDiamond';

export const DIFFICULTY_IDS: readonly DifficultyId[] = ['easy', 'medium', 'hard', 'blackDiamond'];

/** Normal is 2 biomes; full is 3 (section 3.1). Hard and Black Diamond are always full. */
export type HikeLength = 'normal' | 'full';

/** Where the hike has the Storm (section 6.1). */
export type StormRule = 'off' | 'lastBiome' | 'everyBiome';

/** The rules a hike carries from its level, read from the state after (section 6.1). */
export interface HikeRules {
  storm: StormRule;
  /**
   * Black Diamond: the storm moves faster over the last third of the trail
   * (56-custom-black-diamond-and-shop.md, section 13.1). A save from before
   * calls it `stormFastLastBiome`; the load reads that as this.
   */
  stormFastLastThird?: true;
}

export interface DifficultySettings {
  name: string;
  /** The level's color and its trail-sign mark (section 5.2). */
  color: string;
  mark: string;
  /** The share of plain tiles that hold a challenge when a section is made. */
  challengeShare: number;
  /** Plain tiles without a challenge that get an opportunity, per section. */
  opportunitiesPerSection: number;
  /** A multiplier on the section's middle rows (BALANCE.trail.middleRows), rounded. */
  sectionRows: number;
  /** Added to every tile's rolled challenge tier, then clamped to I–V. */
  challengeTierOffset: number;
  /**
   * Fixed tiers (56, section 18.1): the whole trail's rows cut into this many
   * equal parts, each part's tier, whatever the table, extreme spaces and
   * tier bonuses say. Black Diamond `[3, 4, 5]`; null: the tables decide.
   */
  fixedTiers: readonly number[] | null;
  /**
   * A fixed trail (56, section 18.1): these biomes, in order, each with this
   * many middle rows, whatever the length and `sectionRows` say.
   */
  trail?: { biomes: readonly BiomeId[]; middleRows: number };
  /** The party starts at this level (56, section 12), with `startPoints` to spend. */
  startLevel: number;
  startPoints: number;
  /** The packing machine: items added to the usual count, and the most it can be (null: no cap). */
  kitPicks: { add: number; max: number | null };
  /** Added to every hiker's Luck for scavenging and crafting. */
  luckBonus: number;
  /** Scales the odds of every rarity above Common when scavenging. */
  rarityMultiplier: number;
  /** Scales the Appetite moving costs. 1 everywhere (Wyatt); the hook stays. */
  appetiteDrainMultiplier: number;
  /** Appetite every active hiker loses at the end of every phase. */
  appetitePerPhase: number;
  /**
   * Appetite every active hiker loses once a day, at dawn after the night
   * (59-injuries-slots-and-black-diamond.md, section 18: Black Diamond's).
   */
  appetitePerDay: number;
  /** Scales each exposed hiker's night event chance. */
  nightEventChanceMultiplier: number;
  /** Every exposed hiker is hit every night (Black Diamond). Safe still works. */
  nightEventsCertain: boolean;
  /** Scales the Woods Monster's chances (53, section 17), at most `WOODS_MONSTER_MAX`. */
  woodsMonsterMultiplier: number;
  /** Scales every price at the Ranger Station and the Merchant (not what the Merchant pays). */
  shopPriceMultiplier: number;
  /**
   * Every biome has the Merchant's pop-up (51-past-hikes-pop-up-shops-and-trail-signs.md,
   * section 2.2). Off: the old random roll decides, and it still moves.
   */
  merchantEachBiome: boolean;
  /**
   * The injury that passes a hiker out (section 4): the 3rd, 2nd, 2nd or 1st
   * (Wyatt, Dec 22: Easy and Medium one sooner; 82-woods-monster-citro-tub-and-
   * fixes.md, section 7).
   */
  injuryLimit: number;
  /**
   * An injury brings every stat below this back up to it (95-injuries-and-
   * cash-out.md, section 1; Wyatt, Dec 25: 7, 6, 5 and 5), never past the
   * stat's maximum.
   */
  injuryRaiseTo: number;
  /**
   * How many times each challenge's minigame can be played for practice from
   * its pop-up (94-practice-postcards-and-version.md, section 2.4; Wyatt, Dec
   * 25): Easy no limit (null), Medium 3, Hard 1, Black Diamond none.
   */
  practices: number | null;
  /**
   * Black Diamond's party injuries (59-injuries-slots-and-black-diamond.md,
   * section 3): the party shares `slots` injuries before a hiker takes one,
   * and each new area empties `backEachArea`. Null: none (every other level,
   * and Custom).
   */
  partyInjuries: { slots: number; backEachArea: number } | null;
  /** Where the Storm is (section 6.1). */
  storm: StormRule;
  /** Black Diamond: 2 rows a day over the last third of the trail (56, section 13.1). */
  stormFastLastThird: boolean;
  /**
   * Black Diamond: when the first hiker reaches a new area, the storm catches
   * up to its line at the next dawn, then waits a day (56, section 13.2).
   */
  stormCatchUp: boolean;
  /**
   * Black Diamond: the areas' looks (56, section 11.4): the three palettes,
   * the backdrop grades, the music by area, and smog in the last.
   */
  areaLooks: boolean;
  /** The lengths How Hard? offers; the first is the default (section 3.1). */
  lengths: readonly HikeLength[];
}

/** The Woods Monster's chance is never more than this, whatever the level (section 2). TODO(wyatt): [0.5]. */
export const WOODS_MONSTER_MAX = 0.5;

export const DIFFICULTY: Readonly<Record<DifficultyId, DifficultySettings>> = {
  /**
   * TODO(wyatt): rows ×[1], challenges [40] %, Luck +[1], rarity ×[1.2],
   * night events ×[0.7], Woods Monster ×[0.5], prices ×[0.9], packing +[1].
   */
  easy: {
    name: 'Easy',
    color: '#2E7D6B',
    mark: '●',
    challengeShare: 0.4,
    opportunitiesPerSection: 0,
    sectionRows: 1,
    challengeTierOffset: -1,
    fixedTiers: null,
    startLevel: 0,
    startPoints: 0,
    kitPicks: { add: 1, max: null },
    luckBonus: 1,
    rarityMultiplier: 1.2,
    appetiteDrainMultiplier: 1,
    appetitePerPhase: 0,
    appetitePerDay: 0,
    nightEventChanceMultiplier: 0.7,
    nightEventsCertain: false,
    woodsMonsterMultiplier: 0.5,
    shopPriceMultiplier: 0.9,
    merchantEachBiome: true,
    injuryLimit: 3,
    injuryRaiseTo: 7,
    practices: null,
    partyInjuries: null,
    storm: 'off',
    stormFastLastThird: false,
    stormCatchUp: false,
    areaLooks: false,
    lengths: ['normal', 'full'],
  },
  /** TODO(wyatt): rows ×[1.3], challenges [50] % (as before). */
  medium: {
    name: 'Medium',
    color: '#2F6FA8',
    mark: '■',
    challengeShare: 0.5,
    opportunitiesPerSection: 0,
    sectionRows: 1.3,
    challengeTierOffset: 0,
    fixedTiers: null,
    startLevel: 0,
    startPoints: 0,
    kitPicks: { add: 0, max: null },
    luckBonus: 0,
    rarityMultiplier: 1,
    appetiteDrainMultiplier: 1,
    appetitePerPhase: 0,
    appetitePerDay: 0,
    nightEventChanceMultiplier: 1,
    nightEventsCertain: false,
    woodsMonsterMultiplier: 1,
    shopPriceMultiplier: 1,
    merchantEachBiome: true,
    injuryLimit: 2,
    injuryRaiseTo: 6,
    practices: 3,
    partyInjuries: null,
    storm: 'off',
    stormFastLastThird: false,
    stormCatchUp: false,
    areaLooks: false,
    lengths: ['normal', 'full'],
  },
  /**
   * TODO(wyatt): rows ×[1.1], challenges [70] %, rarity ×[0.9], night events
   * ×[1.2], Woods Monster ×[1.5].
   */
  hard: {
    name: 'Hard',
    color: '#C1502E',
    mark: '▲',
    challengeShare: 0.7,
    opportunitiesPerSection: 0,
    sectionRows: 1.1,
    challengeTierOffset: 1,
    fixedTiers: null,
    startLevel: 0,
    startPoints: 0,
    kitPicks: { add: 0, max: null },
    luckBonus: 0,
    rarityMultiplier: 0.9,
    appetiteDrainMultiplier: 1,
    appetitePerPhase: 0,
    appetitePerDay: 0,
    nightEventChanceMultiplier: 1.2,
    nightEventsCertain: false,
    woodsMonsterMultiplier: 1.5,
    shopPriceMultiplier: 1,
    merchantEachBiome: true,
    injuryLimit: 2,
    injuryRaiseTo: 5,
    practices: 1,
    partyInjuries: null,
    storm: 'lastBiome',
    stormFastLastThird: false,
    stormCatchUp: false,
    areaLooks: false,
    lengths: ['full'],
  },
  /**
   * TODO(wyatt): Luck −[1], rarity ×[0.8], prices ×[1.15], packing at most
   * [3], Appetite [1] a day at dawn, none each phase (59, section 18; was 1 a
   * phase).
   *
   * The new Black Diamond (56, sections 11 to 13): one long Nightmare Lands
   * trail of [21] middle rows, tiers [3, 4, 5] by thirds (The Ashes, The
   * Embers, The Blaze), the party at Level [3] with [6] points, the storm
   * faster in the last third and catching up at each area.
   */
  blackDiamond: {
    name: 'Black Diamond',
    color: '#1F1F24',
    mark: '◆',
    challengeShare: 1,
    opportunitiesPerSection: 0,
    sectionRows: 1.3,
    challengeTierOffset: 0,
    fixedTiers: [3, 4, 5],
    trail: { biomes: ['nightmareLands'], middleRows: 21 },
    startLevel: 3,
    startPoints: 6,
    kitPicks: { add: 0, max: 3 },
    luckBonus: -1,
    rarityMultiplier: 0.8,
    appetiteDrainMultiplier: 1,
    appetitePerPhase: 0,
    appetitePerDay: 1,
    nightEventChanceMultiplier: 1,
    nightEventsCertain: true,
    woodsMonsterMultiplier: 1,
    shopPriceMultiplier: 1.15,
    merchantEachBiome: false,
    injuryLimit: 1,
    injuryRaiseTo: 5,
    practices: 0,
    partyInjuries: BALANCE.injuries.party,
    storm: 'everyBiome',
    stormFastLastThird: true,
    stormCatchUp: true,
    areaLooks: true,
    lengths: ['full'],
  },
};

/** A hike made without a level (an old save, the tutorial, tests) plays Medium's dials. */
export const DEFAULT_DIFFICULTY: DifficultyId = 'medium';

/**
 * The shape of a hike made without a level, and of every save from before
 * levels (section 2): 3 biomes of 5 middle rows, no storm.
 */
export const CLASSIC_SECTION_ROWS = 5;
export const CLASSIC_LENGTH: HikeLength = 'full';
export const CLASSIC_RULES: HikeRules = { storm: 'off' };

/**
 * Spread challenges out: no path from the trailhead to the checkpoint should
 * have more than this many challenge tiles in a row, if it can be avoided.
 * Skipped when every tile is a challenge. TODO(wyatt): [3].
 */
export const MAX_CHALLENGES_IN_A_ROW = 3;

/** Custom's grey and its trail-sign mark, a gear (56-custom-black-diamond-and-shop.md, section 8). */
export const CUSTOM_NAME = 'Custom';
/** A Daily Challenge try's name in Past Hikes (74-stamps-daily-and-pass-and-play.md, section 4). */
export const DAILY_NAME = 'Daily';
export const CUSTOM_COLOR = '#53636F';
export const CUSTOM_MARK = 'custom';

/** What a hike's level is read from: its level, and a Custom hike's rules. */
export interface LevelView {
  difficulty?: DifficultyId;
  custom?: Pick<CustomRules, 'dials' | 'storm' | 'stormFastLastThird' | 'twists'> | undefined;
}

const customCache = new WeakMap<object, DifficultySettings>();

/**
 * A Custom hike's settings (56, section 9.1): its dials merged over
 * Medium's (so the Woods Monster comes as on Medium), named Custom, with
 * its Storm. Its areas' lines (a one-biome trail's thirds, III → IV → V's
 * parts) catch the storm up, as Black Diamond's do (9.3); no area looks. Random Mode decides the tiers (2.6): no
 * offset and no fixed tiers then.
 */
export function customDifficulty(custom: NonNullable<LevelView['custom']>): DifficultySettings {
  const cached = customCache.get(custom);
  if (cached) return cached;
  const d = custom.dials;
  const random = !!custom.twists?.randomMode;
  const fixed = !random && d.fixedTiers?.length ? [...d.fixedTiers] : null;
  const settings: DifficultySettings = {
    ...DIFFICULTY.medium,
    ...d,
    kitPicks: { ...d.kitPicks },
    fixedTiers: fixed,
    challengeTierOffset: random ? 0 : d.challengeTierOffset,
    startPoints: Math.max(0, d.startLevel) * BALANCE.custom.pointsPerLevel,
    name: CUSTOM_NAME,
    color: CUSTOM_COLOR,
    mark: CUSTOM_MARK,
    storm: custom.storm,
    stormFastLastThird: custom.stormFastLastThird,
    // At each area's line (a one-biome trail's thirds, or III → IV → V's parts).
    stormCatchUp: true,
    areaLooks: false,
    // Black Diamond's party injuries stay off in Custom (59, section 3).
    partyInjuries: null,
    lengths: ['normal'],
  };
  customCache.set(custom, settings);
  return settings;
}

/** A hike's settings: its level's, or a Custom hike's dials over Medium's (56, section 9.1). */
export const difficultyOf = (state: LevelView): DifficultySettings =>
  state.custom
    ? customDifficulty(state.custom)
    : DIFFICULTY[state.difficulty ?? DEFAULT_DIFFICULTY];

/**
 * The hike's level as the end board names it: a Custom hike says Custom (56,
 * section 8), and a daily says Daily, never Custom (74, section 4.6).
 */
export const levelNameOf = (state: LevelView & { daily?: object | undefined }): string =>
  state.daily ? DAILY_NAME : difficultyOf(state).name;

/** A level id from a save: 'nightmare' is Black Diamond now, and anything unknown is Medium. */
export function readDifficulty(v: unknown): DifficultyId {
  if (v === 'nightmare') return 'blackDiamond';
  return DIFFICULTY_IDS.includes(v as DifficultyId) ? (v as DifficultyId) : DEFAULT_DIFFICULTY;
}

/**
 * The middle rows a new hike at this level gets (Easy 5, Medium 7, Hard 6;
 * Black Diamond's fixed trail 21).
 */
export const sectionRowsFor = (difficulty: DifficultyId, base: number): number => {
  const d = DIFFICULTY[difficulty];
  if (d.trail) return Math.max(1, d.trail.middleRows);
  return Math.max(1, Math.round(base * d.sectionRows));
};

/** The length a level allows: Hard and Black Diamond are always full. */
export function lengthFor(difficulty: DifficultyId, asked?: HikeLength): HikeLength {
  const allowed = DIFFICULTY[difficulty].lengths;
  return asked && allowed.includes(asked) ? asked : (allowed[0] ?? 'full');
}

/** The rules a new hike at this level carries. */
export function rulesFor(difficulty: DifficultyId): HikeRules {
  const d = DIFFICULTY[difficulty];
  return { storm: d.storm, ...(d.stormFastLastThird ? { stormFastLastThird: true as const } : {}) };
}

/** The injury that passes a hiker out on this hike (section 4). */
export const injuryLimit = (state: LevelView): number => difficultyOf(state).injuryLimit;

/** An injury brings stats below this back up to it on this hike (95, section 1). */
export const injuryRaiseTo = (state: LevelView): number => difficultyOf(state).injuryRaiseTo;

/** How many practices each challenge has on this hike; null is no limit (94, section 2.4). */
export const practicesOf = (state: LevelView): number | null => difficultyOf(state).practices;

/**
 * The packing machine's picks at this level (or a Custom hike's dials: 56,
 * section 9.1), with its name for the plate's line.
 */
export const kitPicksFor = (difficulty: DifficultyId, custom?: CustomRules) => {
  const d = difficultyOf({ difficulty, custom });
  // A Custom hike's items switched off never land on the reels (9.6).
  const off = custom?.itemsOff.length ? { itemsOff: custom.itemsOff } : {};
  return { ...d.kitPicks, level: d.name, ...off };
};
