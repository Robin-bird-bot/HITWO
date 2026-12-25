/**
 * Custom mode (56-custom-black-diamond-and-shop.md, Part A): a Standard hike
 * with its rules set by hand. This file is the pure core: the rules' shape,
 * Medium's defaults, the hardness (section 4), the twists' and helpers'
 * multiplier (2.6) and the golden caps (section 5). Every number is in
 * `BALANCE.custom`.
 */
import { BALANCE } from '../config/balance';
import { DIFFICULTY, sectionRowsFor, type HikeRules, type StormRule } from '../config/difficulty';
import { BIOMES } from '../content/biomes';
import { runBiomes } from './run';
import type { BiomeId, GameState, ItemId, WeatherId } from './types';

const C = BALANCE.custom;

/** Twists (2.6): harder, more golden caps. Each is off or on a step (1, or 2 for a pair's higher step). */
export type TwistId =
  | 'randomMode'
  | 'smog'
  | 'energyDrain'
  | 'qualityControl'
  | 'burnedWoods'
  | 'heavyPacks'
  | 'fragileGear'
  | 'closedShops'
  | 'oneLife'
  | 'noTending'
  | 'speedHike';

export const TWIST_IDS: readonly TwistId[] = [
  'randomMode',
  'smog',
  'energyDrain',
  'qualityControl',
  'burnedWoods',
  'heavyPacks',
  'fragileGear',
  'closedShops',
  'oneLife',
  'noTending',
  'speedHike',
];

/** Helpers (2.6): easier, fewer golden caps. Each is off or on. */
export type HelperId =
  | 'perfectionTracker'
  | 'noNightEvents'
  | 'allCraftingRevealed'
  | 'betterCraftingLuck'
  | 'mapRevealed'
  | 'extraHeart'
  | 'slowerMinigames'
  | 'biggerPacks';

export const HELPER_IDS: readonly HelperId[] = [
  'perfectionTracker',
  'noNightEvents',
  'allCraftingRevealed',
  'betterCraftingLuck',
  'mapRevealed',
  'extraHeart',
  'slowerMinigames',
  'biggerPacks',
];

/** A twist's step: 1, or 2 for a pair's higher step (Perma Smog, Garbage Mode, …). */
export type TwistStep = 1 | 2;

/**
 * The difficulty dials Custom sets (2.2 to 2.5): `DifficultySettings`' own
 * numbers, with no Woods Monster (Wyatt, Dec 8). Merged over Medium's, so
 * anything not here plays as Medium.
 */
export interface CustomDials {
  /** The share of plain tiles that hold a challenge (0.2 to 1). */
  challengeShare: number;
  /** Added to every tile's challenge tier (−2 to +2); ignored with `fixedTiers`. */
  challengeTierOffset: number;
  /** The whole trail in equal parts, each part's tier: III → IV → V `[3, 4, 5]`, Always V `[5]`. */
  fixedTiers: readonly number[] | null;
  /** Extra opportunity tiles a biome (0 to 3). */
  opportunitiesPerSection: number;
  /** The injury that passes a hiker out (1 to 4). */
  injuryLimit: number;
  /** An injury brings stats below this back up to it: BACK UP TO, 5 to 7 (95, section 1). */
  injuryRaiseTo: number;
  /** Practices a challenge: PRACTICE, 3, 1, none (0), or no limit (null) (94, section 2.4). */
  practices: number | null;
  /** Appetite every active hiker loses at the end of every phase (0 to 2). */
  appetitePerPhase: number;
  /**
   * Appetite every active hiker loses once a day, at dawn (0 or 1; 59,
   * section 18). The dial sets this or `appetitePerPhase`, not both.
   */
  appetitePerDay: number;
  /** Added to every hiker's Luck for scavenging and crafting (−2 to +2). */
  luckBonus: number;
  /** Scales the odds of every rarity above Common when scavenging. */
  rarityMultiplier: number;
  /** The packing machine: items added, and the most it can be. */
  kitPicks: { add: number; max: number | null };
  /** The party's starting level (0 to 5), with `pointsPerLevel` points a level. */
  startLevel: number;
  /** Scales every price at the ranger stations and the Merchant. */
  shopPriceMultiplier: number;
  /** The Merchant in every biome; off: now and then. */
  merchantEachBiome: boolean;
  /** Scales each exposed hiker's night event chance. */
  nightEventChanceMultiplier: number;
  /** Every exposed hiker is hit every night. */
  nightEventsCertain: boolean;
}

/** What the sky does (2.5, 9.4): the biome's odds, one weather always, or a new one every day. */
export type CustomWeather = 'usual' | 'clear' | 'daily' | Exclude<WeatherId, 'clear'>;

/** A biome place: a biome, or Random (from the slot that place uses). */
export type CustomBiome = BiomeId | 'random';

/** A Custom hike's rules (9.1), saved with the hike as `state.custom`. */
export interface CustomRules {
  /** 1 to 3, in order (the Nightmare Lands allowed, a biome twice allowed). */
  biomes: CustomBiome[];
  /** Middle rows a biome (4 to 9). */
  tilesPerBiome: number;
  dials: CustomDials;
  storm: StormRule;
  stormFastLastThird: boolean;
  weather: CustomWeather;
  /** Gallery tile keys switched off (`bee-attack`, `crossing--road`). */
  gamesOff: string[];
  /** Items switched off. */
  itemsOff: ItemId[];
  /** Each twist that's on, at its step. */
  twists: Partial<Record<TwistId, TwistStep>>;
  helpers: HelperId[];
}

/** The Nightmare Lands' id (Part B), compared as a string until every list has it. */
export const NIGHTMARE_LANDS: BiomeId = 'nightmareLands';

/** Medium's dials (2.2 to 2.5): what every rule starts at. */
function mediumDials(): CustomDials {
  return levelDials('medium');
}

/**
 * A level's dials as Custom's (2.2 to 2.5): what a Daily Challenge's level
 * starts from (74-stamps-daily-and-pass-and-play.md, section 4.6).
 */
export function levelDials(level: 'easy' | 'medium' | 'hard'): CustomDials {
  const d = DIFFICULTY[level];
  return {
    challengeShare: d.challengeShare,
    challengeTierOffset: d.challengeTierOffset,
    fixedTiers: d.fixedTiers ? [...d.fixedTiers] : null,
    opportunitiesPerSection: d.opportunitiesPerSection,
    injuryLimit: d.injuryLimit,
    injuryRaiseTo: d.injuryRaiseTo,
    practices: d.practices,
    appetitePerPhase: d.appetitePerPhase,
    appetitePerDay: d.appetitePerDay,
    luckBonus: d.luckBonus,
    rarityMultiplier: d.rarityMultiplier,
    kitPicks: { add: d.kitPicks.add, max: d.kitPicks.max },
    startLevel: d.startLevel,
    shopPriceMultiplier: d.shopPriceMultiplier,
    merchantEachBiome: d.merchantEachBiome,
    nightEventChanceMultiplier: d.nightEventChanceMultiplier,
    nightEventsCertain: d.nightEventsCertain,
  };
}

/**
 * Medium's numbers (section 6): every rule at Medium's value, 2 Random
 * biomes of Medium's rows, every minigame and item on, no twists or helpers.
 * The window opens on these the first time, and `RESET` goes back to them.
 */
export function customReset(): CustomRules {
  return {
    biomes: ['random', 'random'],
    tilesPerBiome: sectionRowsFor('medium', BALANCE.trail.middleRows),
    dials: mediumDials(),
    storm: DIFFICULTY.medium.storm,
    stormFastLastThird: DIFFICULTY.medium.stormFastLastThird,
    weather: 'usual',
    gamesOff: [],
    itemsOff: [],
    twists: {},
    helpers: [],
  };
}

/** Medium's numbers, to compare against ("differs from Medium", `MEDIUM: …`). */
export const CUSTOM_MEDIUM: Readonly<CustomRules> = customReset();

// ── The twists' and helpers' multiplier (2.6) ──────────────────────────────

/** A twist's step on these rules (0: off). */
export const twistStep = (rules: Pick<CustomRules, 'twists'>, id: TwistId): 0 | TwistStep =>
  rules.twists[id] ?? 0;

/** Is this helper on? */
export const helperOn = (rules: Pick<CustomRules, 'helpers'>, id: HelperId): boolean =>
  rules.helpers.includes(id);

/** A hike's twist step (56, section 9.7): 0 off, or a Standard hike. */
export const customTwist = (state: { custom?: CustomRules }, id: TwistId): 0 | TwistStep =>
  state.custom ? twistStep(state.custom, id) : 0;

/** Is this helper on for a hike (never on a Standard hike)? */
export const customHelper = (state: { custom?: CustomRules }, id: HelperId): boolean =>
  !!state.custom && helperOn(state.custom, id);

/**
 * Speed Hike's last day (56, section 2.6): [1.5] × the trail's middle rows,
 * rounded up (Medium's 14 rows: day 21). Null without the twist.
 */
export function speedHikeDays(
  state: { custom?: CustomRules } & Pick<GameState, 'runBiomes' | 'sectionRows'>,
): number | null {
  if (!customTwist(state, 'speedHike')) return null;
  const rows = runBiomes(state).length * Math.max(1, state.sectionRows);
  return Math.ceil(C.effects.speedDaysPerRow * rows);
}

/** The rules a Custom hike carries (`state.rules`): its Storm (9.3). */
export const customHikeRules = (
  rules: Pick<CustomRules, 'storm' | 'stormFastLastThird'>,
): HikeRules => ({
  storm: rules.storm,
  ...(rules.stormFastLastThird ? { stormFastLastThird: true as const } : {}),
});

/** The twists' own multiplier: every twist that's on, at its step. */
export function twistsMultiplier(rules: Pick<CustomRules, 'twists'>): number {
  return TWIST_IDS.reduce((m, id) => {
    const step = twistStep(rules, id);
    return step ? m * (C.twists[id]?.[step - 1] ?? C.twists[id]?.at(-1) ?? 1) : m;
  }, 1);
}

/** The helpers' own multiplier: every helper that's on. */
export function helpersMultiplier(rules: Pick<CustomRules, 'helpers'>): number {
  return HELPER_IDS.reduce((m, id) => (helperOn(rules, id) ? m * (C.helpers[id] ?? 1) : m), 1);
}

/**
 * The golden caps' multiplier from the twists and helpers (2.6): their
 * product, kept between `multiplier.min` and `multiplier.max`.
 */
export function capsMultiplier(rules: Pick<CustomRules, 'twists' | 'helpers'>): number {
  const m = twistsMultiplier(rules) * helpersMultiplier(rules);
  return Math.max(C.multiplier.min, Math.min(C.multiplier.max, m));
}

// ── Hardness (section 4) ───────────────────────────────────────────────────

type Marks = readonly (readonly [number, number])[];

/** Straight lines between the marks, and beyond the ends along the end segments. */
export function onLine(v: number, marks: Marks): number {
  const pts = [...marks].sort((a, b) => a[0] - b[0]);
  if (pts.length === 0) return 0;
  if (pts.length === 1) return pts[0]![1];
  const seg = (a: readonly [number, number], b: readonly [number, number]) =>
    a[1] + ((v - a[0]) * (b[1] - a[1])) / (b[0] - a[0]);
  if (v <= pts[0]![0]) return seg(pts[0]!, pts[1]!);
  const last = pts.length - 1;
  if (v >= pts[last]![0]) return seg(pts[last - 1]!, pts[last]!);
  const i = pts.findIndex((p) => p[0] >= v);
  return seg(pts[i - 1]!, pts[i]!);
}

const sameTiers = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((t, i) => t === b[i]);

/** Each dial's points on the levels' scale (section 4, step 1). */
export function hardnessPoints(
  rules: CustomRules,
): Record<keyof typeof C.hardness.weights, number> {
  const P = C.hardness.points;
  const d = rules.dials;
  const fixed = d.fixedTiers?.length ? d.fixedTiers : null;
  const tier = fixed
    ? (P.tierFixed.find((f) => sameTiers(f.tiers, fixed))?.points ??
      Math.max(...P.tierFixed.map((f) => f.points)))
    : onLine(d.challengeTierOffset, P.tierOffset);
  const storm =
    rules.storm === 'off'
      ? P.storm.off
      : rules.storm === 'lastBiome'
        ? P.storm.lastBiome
        : rules.stormFastLastThird
          ? P.storm.everyBiomeFast
          : P.storm.everyBiome;
  return {
    challenges: onLine(d.challengeShare, P.challenges),
    tier,
    injuries: onLine(d.injuryLimit, P.injuries),
    nights: d.nightEventsCertain ? P.nightsEvery : onLine(d.nightEventChanceMultiplier, P.nights),
    storm,
    luck: onLine(d.luckBonus, P.luck),
    rarity: onLine(d.rarityMultiplier, P.rarity),
    prices: onLine(d.shopPriceMultiplier, P.prices),
    packing:
      d.kitPicks.max !== null
        ? onLine(d.kitPicks.max, P.packingMax)
        : onLine(d.kitPicks.add, P.packingAdd),
  };
}

/**
 * A Custom hike's hardness on the levels' own scale (Easy 0, Medium 1, Hard
 * 2, Black Diamond 3): the dials' weighted points, then the small changes,
 * kept between `hardness.min` and `hardness.max` (section 4). The biomes
 * (but the Nightmare Lands), tiles a biome, weather, minigames, items,
 * twists and helpers don't count.
 */
export function customHardness(rules: CustomRules): number {
  const H = C.hardness;
  const pts = hardnessPoints(rules);
  const keys = Object.keys(H.weights) as (keyof typeof H.weights)[];
  const total = keys.reduce((s, k) => s + H.weights[k], 0);
  let h = keys.reduce((s, k) => s + H.weights[k] * pts[k], 0) / total;
  const d = rules.dials;
  const nightmare = rules.biomes.filter((b) => b === NIGHTMARE_LANDS).length;
  // A day's drain counts as a share of a phase's (59, section 18).
  h += H.changes.appetite * (d.appetitePerPhase + d.appetitePerDay * C.hardness.appetiteDayShare);
  h += d.merchantEachBiome ? 0 : H.changes.merchantNowAndThen;
  h += H.changes.opportunity * d.opportunitiesPerSection;
  h += H.changes.startLevel * d.startLevel;
  h += onLine(d.injuryRaiseTo, H.changes.injuryRaiseTo);
  h += d.practices === null ? H.changes.practicesNoLimit : onLine(d.practices, H.changes.practices);
  h += H.changes.nightmareBiome * nightmare;
  return Math.max(H.min, Math.min(H.max, h));
}

/** The hardness as the window shows it: rounded to one decimal. */
export const shownHardness = (h: number): number => Math.round(h * 10) / 10;

// ── Golden caps (section 5) ────────────────────────────────────────────────

/** Any minigame or item switched off: no golden caps at all (section 5). */
export const customCapsOff = (rules: Pick<CustomRules, 'gamesOff' | 'itemsOff'>): boolean =>
  rules.gamesOff.length > 0 || rules.itemsOff.length > 0;

/** Golden caps a biome at a hardness, through Standard's own rates. */
export const capsPerBiome = (hardness: number): number => onLine(hardness, C.caps.perBiome);

/** Tiles a biome ÷ 7, kept within its limits, so a short trail can't be farmed. */
export const tilesFactor = (tiles: number): number =>
  Math.max(C.caps.tilesFactor.min, Math.min(C.caps.tilesFactor.max, tiles / C.caps.tilesBase));

/**
 * What a Custom summit's caps are worked from, before the grade and Custom's
 * half: (caps a biome at the shown hardness) × biomes × the tiles factor ×
 * the twists' and helpers' multiplier. The shown hardness (one decimal) is
 * used, so the window's line and the end board agree with the number shown.
 */
export function customCapsBase(rules: CustomRules): number {
  const h = shownHardness(customHardness(rules));
  return (
    capsPerBiome(h) * rules.biomes.length * tilesFactor(rules.tilesPerBiome) * capsMultiplier(rules)
  );
}

/** A Custom summit's golden caps at a grade multiplier (section 5): 0 with anything off. */
export function customSummitCaps(rules: CustomRules, gradeTimes: number): number {
  if (customCapsOff(rules)) return 0;
  return Math.round(customCapsBase(rules) * gradeTimes * C.caps.share);
}

/**
 * An abandoned Custom hike's golden caps (section 5): Standard's rule (the
 * summit's base × `abandoned.share` × the share climbed, at least
 * `abandoned.min`), then halved. None with anything off.
 */
export function customAbandonedCaps(rules: CustomRules, share: number): number {
  if (customCapsOff(rules)) return 0;
  const A = BALANCE.goldenCaps.abandoned;
  const s = Math.max(0, Math.min(1, share));
  return Math.max(A.min, Math.round(customCapsBase(rules) * A.share * s * C.caps.share));
}

// ── Reading kept rules (saves, presets) ────────────────────────────────────

const WEATHERS: readonly CustomWeather[] = [
  'usual',
  'clear',
  'daily',
  'rain',
  'snow',
  'wind',
  'heatwave',
];
const STORMS: readonly StormRule[] = ['off', 'lastBiome', 'everyBiome'];

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** A kept number within [lo, hi], or the fallback. */
const within = (v: unknown, lo: number, hi: number, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;

const wholeWithin = (v: unknown, lo: number, hi: number, fallback: number): number =>
  Math.round(within(v, lo, hi, fallback));

const uniqueStrings = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : [];

/** A kept place: a biome the game knows, or Random. */
const isCustomBiome = (v: unknown): v is CustomBiome =>
  v === 'random' || (typeof v === 'string' && Object.hasOwn(BIOMES, v));

/**
 * Rules from a save or a pass, read leniently (9.8): anything missing or
 * out of range is Medium's, and nothing unknown is kept. Null when it isn't
 * rules at all.
 */
export function readCustomRules(v: unknown): CustomRules | null {
  if (!isObj(v)) return null;
  const m = customReset();
  const d = isObj(v.dials) ? v.dials : {};
  const md = m.dials;
  const kit = isObj(d.kitPicks) ? d.kitPicks : {};
  const fixed = Array.isArray(d.fixedTiers)
    ? d.fixedTiers.filter((t): t is number => typeof t === 'number' && t >= 1 && t <= 5)
    : [];
  const biomes = Array.isArray(v.biomes) ? v.biomes.filter(isCustomBiome).slice(0, 3) : [];
  const twists: Partial<Record<TwistId, TwistStep>> = {};
  if (isObj(v.twists)) {
    for (const id of TWIST_IDS) {
      const step = v.twists[id];
      const steps = C.twists[id]?.length ?? 1;
      if (step === 1 || (step === 2 && steps >= 2)) twists[id] = step;
    }
  }
  return {
    biomes: biomes.length ? biomes : m.biomes,
    tilesPerBiome: wholeWithin(v.tilesPerBiome, 4, 9, m.tilesPerBiome),
    dials: {
      challengeShare: within(d.challengeShare, 0.1, 1, md.challengeShare),
      challengeTierOffset: wholeWithin(d.challengeTierOffset, -2, 2, md.challengeTierOffset),
      fixedTiers: fixed.length ? fixed : null,
      opportunitiesPerSection: wholeWithin(
        d.opportunitiesPerSection,
        0,
        3,
        md.opportunitiesPerSection,
      ),
      injuryLimit: wholeWithin(d.injuryLimit, 1, 4, md.injuryLimit),
      // Missing in a preset kept before 95, section 1: Medium's. (A hike's own: its save's migration.)
      injuryRaiseTo: wholeWithin(d.injuryRaiseTo, 5, 7, md.injuryRaiseTo),
      // Missing in a preset kept before 94, section 2.4: Medium's.
      practices: d.practices === null ? null : wholeWithin(d.practices, 0, 3, md.practices ?? 0),
      appetitePerPhase: wholeWithin(d.appetitePerPhase, 0, 2, md.appetitePerPhase),
      // Missing in rules kept before 59, section 18: none a day, as they played.
      appetitePerDay: wholeWithin(d.appetitePerDay, 0, 1, md.appetitePerDay),
      luckBonus: wholeWithin(d.luckBonus, -2, 2, md.luckBonus),
      rarityMultiplier: within(d.rarityMultiplier, 0.5, 2, md.rarityMultiplier),
      kitPicks: {
        add: wholeWithin(kit.add, 0, 2, md.kitPicks.add),
        max: kit.max == null ? null : wholeWithin(kit.max, 1, 9, 3),
      },
      startLevel: wholeWithin(d.startLevel, 0, 5, md.startLevel),
      shopPriceMultiplier: within(d.shopPriceMultiplier, 0.5, 2, md.shopPriceMultiplier),
      merchantEachBiome:
        typeof d.merchantEachBiome === 'boolean' ? d.merchantEachBiome : md.merchantEachBiome,
      nightEventChanceMultiplier: within(
        d.nightEventChanceMultiplier,
        0,
        3,
        md.nightEventChanceMultiplier,
      ),
      nightEventsCertain:
        typeof d.nightEventsCertain === 'boolean' ? d.nightEventsCertain : md.nightEventsCertain,
    },
    storm: STORMS.includes(v.storm as StormRule) ? (v.storm as StormRule) : m.storm,
    stormFastLastThird: v.stormFastLastThird === true,
    weather: WEATHERS.includes(v.weather as CustomWeather) ? (v.weather as CustomWeather) : 'usual',
    gamesOff: uniqueStrings(v.gamesOff),
    itemsOff: uniqueStrings(v.itemsOff),
    twists,
    helpers: HELPER_IDS.filter((id) => uniqueStrings(v.helpers).includes(id)),
  };
}

/** A steady text for a set of rules: two setups that play the same have the same key. */
export function customKey(rules: CustomRules): string {
  const sorted = (xs: readonly string[]) => [...new Set(xs)].sort();
  const d = rules.dials;
  return JSON.stringify([
    rules.biomes,
    rules.tilesPerBiome,
    [
      d.challengeShare,
      d.challengeTierOffset,
      d.fixedTiers,
      d.opportunitiesPerSection,
      d.injuryLimit,
      d.injuryRaiseTo,
      d.practices,
      d.appetitePerPhase,
      d.appetitePerDay,
      d.luckBonus,
      d.rarityMultiplier,
      d.kitPicks.add,
      d.kitPicks.max,
      d.startLevel,
      d.shopPriceMultiplier,
      d.merchantEachBiome,
      d.nightEventChanceMultiplier,
      d.nightEventsCertain,
    ],
    rules.storm,
    rules.stormFastLastThird,
    rules.weather,
    sorted(rules.gamesOff),
    sorted(rules.itemsOff),
    TWIST_IDS.map((id) => rules.twists[id] ?? 0),
    HELPER_IDS.map((id) => rules.helpers.includes(id)),
  ]);
}

/** Do two setups play the same? */
export const sameRules = (a: CustomRules, b: CustomRules): boolean => customKey(a) === customKey(b);
