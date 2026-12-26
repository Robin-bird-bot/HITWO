/**
 * How Hard?'s facts and words (54-difficulty-storm-and-food.md, section 5;
 * 54-game-text.md, "How Hard?"). Built from the level's settings in
 * difficulty.ts, so the pane changes when they do.
 */
import type { CoopPick } from '../coop/coopSetup';
import type { CustomRules } from '../../engine/custom';
import type { DailyState } from '../../engine/types';
import { BALANCE } from '../../config/balance';
import {
  DIFFICULTY,
  difficultyOf,
  sectionRowsFor,
  type DifficultyId,
  type HikeLength,
} from '../../config/difficulty';
import { AREAS } from '../../content/areas';
import type { CoopPlayers } from '../../engine/coop';
import type { PassRecord, SlotIndex } from '../../store/passes';
import { nth } from '../app/ordinal';

/** A new hike's level and length, picked on How Hard?. */
export interface LevelPick {
  difficulty: DifficultyId;
  length: HikeLength;
  /**
   * A Custom hike (56-custom-black-diamond-and-shop.md, section 1): its rules,
   * and the preset's name when one was loaded. Its level is Medium, the base.
   */
  custom?: { rules: CustomRules; preset: string | null };
  /** Pass and play (72, section 1): player 2's pass and how the players take turns. */
  coop?: CoopPick;
  /** Online co-op (87, section 3): everyone, the host first, the host's slot it goes in, and TURN TIMER (s a round). */
  online?: { players: CoopPlayers; slot: SlotIndex; timer?: number };
  /** The Daily Challenge (74, section 4.6): the try's `state.daily`; it goes in the daily slot. */
  daily?: DailyState;
}

/** Each level's line under its name. */
export const LEVEL_LINES: Readonly<Record<DifficultyId, string>> = {
  easy: 'Grandpa might even let Grandma do this one on her own.',
  medium: 'The standard family hike.',
  hard: 'For the more dedicated families.',
  blackDiamond: 'For only the most dedicated. How far can you get?',
};

/** The line under the starting tier. */
const TIER_LINES: Readonly<Record<DifficultyId, string>> = {
  easy: 'and gentle after that',
  medium: 'rising each biome',
  hard: 'a tier above Medium',
  blackDiamond: 'then IV, then V, an area each',
};

export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'] as const;

/** The storm's rows a morning, for the words (the storm itself reads BALANCE). */
const STORM_ROWS = { usual: 1, fast: 2 } as const;

export interface LevelFacts {
  /** Middle rows a biome: the hexes and `{n} TILES A BIOME`. */
  tiles: number;
  /** Injuries a hiker can carry; the next one passes them out. */
  injuries: number;
  /** "The 3rd passes them out". */
  injuryLine: string;
  /** Under the boxes: "Practice: 3 tries a challenge" (94, section 2.4). */
  practiceLine: string;
  /** Tiles with a challenge, out of 10. */
  challengesOf10: number;
  /** "5 in 10 tiles", or "Every tile". */
  challengeWords: string;
  /** Biome 1's usual tier after the level's offset (Easy I, Medium I, Hard II, Black Diamond V). */
  tier: number;
  tierLine: string;
  /** Whether a normal length (2 biomes) can be picked. */
  choosesLength: boolean;
  /**
   * A trail in areas (Black Diamond; 56-custom-black-diamond-and-shop.md,
   * section 17.1): `21 TILES · 3 AREAS`, and the areas' names in place of
   * the length row.
   */
  areas?: { count: number; names: string };
  /** The green line under the facts: `THE PARTY STARTS AT LEVEL 3 · 6 POINTS TO SPEND`. */
  startLine?: string;
}

/** How often a challenge can be practiced (94-game-text.md, "Practice"). */
export const practiceWords = (n: number | null): string =>
  n === null
    ? 'Practice: as often as you like'
    : n === 0
      ? 'No practice'
      : `Practice: ${n} ${n === 1 ? 'try' : 'tries'} a challenge`;

export function levelFacts(id: DifficultyId): LevelFacts {
  const d = DIFFICULTY[id];
  const of10 = Math.round(d.challengeShare * 10);
  const tier = d.fixedTiers?.[0] ?? Math.min(5, Math.max(1, 1 + d.challengeTierOffset));
  return {
    tiles: sectionRowsFor(id, BALANCE.trail.middleRows),
    injuries: d.injuryLimit - 1,
    injuryLine: `The ${nth(d.injuryLimit)} passes them out · stats back to ${d.injuryRaiseTo}`,
    practiceLine: practiceWords(d.practices),
    challengesOf10: of10,
    challengeWords: of10 >= 10 ? 'Every tile' : `${of10} in 10 tiles`,
    tier,
    tierLine: TIER_LINES[id],
    choosesLength: d.lengths.includes('normal'),
    ...(d.areaLooks
      ? { areas: { count: AREAS.length, names: AREAS.map((a) => a.caps).join(' · ') } }
      : {}),
    ...(d.startLevel > 0
      ? {
          startLine: `THE PARTY STARTS AT LEVEL ${d.startLevel} · ${d.startPoints} POINTS TO SPEND`,
        }
      : {}),
  };
}

/** The tiles fact: `7 TILES A BIOME`, or Black Diamond's `21 TILES · 3 AREAS`. */
export const tilesWords = (facts: LevelFacts): string =>
  facts.areas
    ? `${facts.tiles} TILES · ${facts.areas.count} AREAS`
    : `${facts.tiles} TILES A BIOME`;

/**
 * Added challenges (Hard and Black Diamond): what the level makes harder than
 * Medium, in plain words, in the order the words file lists them. Empty for
 * a level that adds none.
 */
/** Under Black Diamond's added challenges (56-game-text.md, "How Hard?"): Endless. */
export const endlessLine = (id: DifficultyId): string | undefined =>
  id === 'blackDiamond' ? 'At the summit, you can keep going: Endless.' : undefined;

export function addedChallenges(id: DifficultyId): string[] {
  const d = DIFFICULTY[id];
  const base = DIFFICULTY.medium;
  const out: string[] = [];
  if (d.storm === 'lastBiome') out.push(`A storm in Biome 3, up a row each morning`);
  if (d.storm === 'everyBiome') {
    out.push(
      d.stormFastLastThird
        ? `A storm the whole way, catching up at each area (${STORM_ROWS.fast} rows a day in the last)`
        : 'A storm in every biome, up a row each morning',
    );
  }
  // The Nightmare Lands' long trail (56, section 17.1).
  if (d.trail?.biomes.some((b) => (BALANCE.biomes.effects[b]?.abundanceDrain ?? 1) > 1)) {
    out.push('Scavenging drains Abundance twice as fast');
  }
  if (d.trail?.biomes.length === 1) out.push('No ranger station until the summit');
  if (d.areaLooks) {
    out.push('Smog every afternoon and night in the last area: you only see the tiles next to you');
  }
  // Black Diamond's party injuries (59, section 3).
  if (d.partyInjuries) {
    out.push(
      `The party shares ${d.partyInjuries.slots} injuries. When they’re full, an injury knocks a hiker out.`,
    );
  }
  if (d.kitPicks.max !== null) out.push(`At most ${d.kitPicks.max} items to start`);
  if (d.luckBonus < 0) out.push(`−${-d.luckBonus} Luck for every hiker`);
  if (d.nightEventsCertain) out.push('A night event every night without a watch');
  else if (d.nightEventChanceMultiplier > base.nightEventChanceMultiplier) {
    out.push('More night events');
  }
  if (d.woodsMonsterMultiplier > base.woodsMonsterMultiplier) {
    out.push('The Woods Monster shows up more');
  }
  if (!d.merchantEachBiome) out.push('No Merchant you can count on');
  if (d.shopPriceMultiplier > base.shopPriceMultiplier) out.push('Shop prices are higher');
  if (d.rarityMultiplier < base.rarityMultiplier) {
    out.push(
      d.rarityMultiplier <= 0.85 ? 'Rare finds are much rarer' : 'Rare finds are a little rarer',
    );
  }
  if (d.appetitePerPhase > 0) {
    out.push(`Hikers lose ${d.appetitePerPhase} Appetite every phase`);
  }
  // Black Diamond's, once a day (59, section 18).
  if (d.appetitePerDay > 0) out.push(`Hikers lose ${d.appetitePerDay} Appetite every day`);
  return out;
}

/** The length row's words. */
export const LENGTH_WORDS: Readonly<Record<HikeLength, string>> = {
  normal: 'NORMAL · 2 BIOMES',
  full: 'FULL · 3 BIOMES',
};

/**
 * Easy, Medium and Hard are open from the start; Black Diamond opens after a
 * summit on Hard (section 5.5), or with the debug panel's Open every level.
 */
export function levelOpen(
  record: Pick<PassRecord, 'summitsBy'>,
  id: DifficultyId,
  openAll = false,
): boolean {
  return id !== 'blackDiamond' || openAll || (record.summitsBy.hard ?? 0) > 0;
}

/** The level and length How Hard? opens on: the pass's last pick (Medium, normal by default). */
export function startingPick(
  record: Pick<PassRecord, 'lastDifficulty' | 'lastLength' | 'summitsBy'>,
  openAll = false,
): LevelPick {
  const last = record.lastDifficulty ?? 'medium';
  const difficulty = levelOpen(record, last, openAll) ? last : 'medium';
  return { difficulty, length: record.lastLength ?? 'normal' };
}

/** The length a level starts with: the remembered pick where it can choose, else full. */
export const lengthOn = (id: DifficultyId, picked: HikeLength): HikeLength =>
  DIFFICULTY[id].lengths.includes(picked) ? picked : 'full';

/**
 * The end screen says Black Diamond is open after the pass's first summit on
 * Hard: the summit's own hike, when the pass had none on Hard as it opened.
 */
export const opensBlackDiamond = (
  state: { summit?: true; difficulty?: DifficultyId },
  hardSummitsBefore: number,
): boolean => !!state.summit && state.difficulty === 'hard' && hardSummitsBefore === 0;

/** The end screen's toast after the first summit on Hard (54-game-text.md). */
export const OPENED_TOAST = {
  title: 'BLACK DIAMOND IS OPEN',
  line: 'Pick it on How Hard? next hike.',
} as const;

/** Black Diamond's tracker (section 5.4): this pass's best and tries. */
export interface BlackDiamondTracker {
  /** The best try: rows climbed, then its challenges beaten, items crafted and days. */
  best: { climbed: number; beaten: number; crafted: number; days: number } | null;
  tries: number;
  /** Where the other recent tries ended, in rows climbed. */
  ends: readonly number[];
}

/**
 * The whole Black Diamond trail in rows: each biome's middle rows and its
 * checkpoint (the Nightmare Lands' 21 and the summit: 22).
 */
export const blackDiamondRows = (): number =>
  (DIFFICULTY.blackDiamond.trail?.biomes.length ?? 3) * (levelFacts('blackDiamond').tiles + 1);

/** No tries yet: the tracker reads "—". */
export const NO_TRIES: BlackDiamondTracker = { best: null, tries: 0, ends: [] };

/**
 * The tracker from the pass's record (section 5.4): the best try, the tries,
 * and ✕ marks where the other recent tries ended. Tries that ended as far as
 * the best are left out: their ✕ would sit under its flag.
 */
export function trackerOf(
  record: Pick<PassRecord, 'bestBlackDiamond' | 'blackDiamondTries' | 'blackDiamondEnds'>,
): BlackDiamondTracker {
  const best = record.bestBlackDiamond;
  if (!best || record.blackDiamondTries <= 0) return NO_TRIES;
  const ends = record.blackDiamondEnds.filter((n) => n !== best.climbed);
  return { best, tries: record.blackDiamondTries, ends };
}

/**
 * Black Diamond's start (56-custom-black-diamond-and-shop.md, section 12):
 * the line over the Skill Trails window that opens on its own, when the
 * hike's level starts the party above Level 0.
 */
export function startLevelNote(
  state: { difficulty?: DifficultyId },
  /** Co-op: this player's own (97, section 7). */
  points = difficultyOf(state).startPoints,
): string | undefined {
  const d = difficultyOf(state);
  if (d.startLevel <= 0 || points <= 0) return undefined;
  return `${d.name.toUpperCase()} STARTS AT PARTY LEVEL ${d.startLevel} · ${points} POINT${points === 1 ? '' : 'S'} TO SPEND`;
}
