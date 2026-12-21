/**
 * The Daily Challenge's themes (74-stamps-daily-and-pass-and-play.md,
 * sections 4.2 to 4.5; their words in 74-game-text.md, "The Daily
 * Challenge"): Wyatt's 21 kept themes, each with its hikers, its games, up
 * to two rules and a level. Night Shift was left out by Wyatt and isn't
 * listed. The Woods Monster comes to Dodge Day as his usual surprise. The day's pick is in `src/store/daily.ts`.
 */
import type { HelperId, TwistId } from '../engine/custom';
import type { ClassId, DailyRuleId, Family } from '../engine/types';
import type { HouseholdId } from './roster';

/**
 * How a theme sets its hikers' paths (76-daily-paths-geocache-and-gallery.md,
 * section 1.1): every hiker on their tree of one class, picked by the player
 * in the window, rolled at random each try, or hidden (New Faces).
 */
export type DailyPath = { set: ClassId } | 'pick' | 'random' | 'surprise';

/** A daily's level: its bonus and its dials (section 4.7). */
export type DailyLevel = 'easy' | 'medium' | 'hard' | 'veryHard';

export type { DailyRuleId };

/** A theme's rule: one of Custom's twists (at a step) or helpers, or the daily's own. */
export type DailyRuleRef =
  { twist: TwistId; step?: 2 } | { helper: HelperId } | { own: DailyRuleId };

/**
 * Who hikes (section 4.3). `reason` is the word under each portrait
 * (CHALLENGER); without one, each hiker's own class or family is shown.
 */
export type HikerRule =
  | { ids: readonly string[]; reason?: string }
  | { class: ClassId; n: number; lead?: string }
  | { family: Family; n: number }
  | { family: Family; all: true; plus: number }
  | { band: readonly ('EASY' | 'MEDIUM' | 'HARD' | 'EXPERT')[]; n: number }
  | { household: true; n: number }
  | { notUnlocked: true; n: number }
  | { mixed: readonly Family[] }
  | { random: true; n: number };

/**
 * Which games (section 4.4), as catalog game ids. A set keeps each kind it
 * names (challenges, opportunities) to the set and leaves the other kind as
 * it is; a category, the mix and One Game act on challenges only.
 */
export type GameRule =
  | { only: readonly string[] }
  | { category: 'move' | 'puzzle' }
  | { one: 'dodge' }
  | { mix: true }
  | { any: true; opportunities?: true };

export interface DailyTheme {
  id: string;
  name: string;
  /** The card's line (74-game-text.md, "The themes' lines"). */
  line: string;
  hikers: HikerRule;
  games: GameRule;
  rules: readonly DailyRuleRef[];
  level: DailyLevel;
  /** Wyatt's Keep? column. */
  keep: boolean;
  /** Wild Card: the hikers roll again each try (New Faces). */
  newEachTry?: true;
  /** The hikers' paths (76, section 1.1). */
  path: DailyPath;
}

const twist = (id: TwistId, step?: 2): DailyRuleRef => (step ? { twist: id, step } : { twist: id });
const helper = (id: HelperId): DailyRuleRef => ({ helper: id });
const own = (id: DailyRuleId): DailyRuleRef => ({ own: id });

/** In Wyatt's order (section 4.2). */
export const DAILY_THEMES: readonly DailyTheme[] = [
  {
    id: 'lotsOfLeaders',
    name: 'LOL (Lots of Leaders)',
    line: 'Four Leaders, and every game keeps you moving. Hurry: Speed Hike is on.',
    hikers: { class: 'leader', n: 4 },
    games: { only: ['crossing', 'trails', 'train', 'rafting', 'incomingBike', 'wrongTurn'] },
    rules: [twist('speedHike')],
    level: 'medium',
    keep: true,

    path: { set: 'leader' },
  },
  {
    id: 'scavengersAssemble',
    name: 'ScAvengers Assemble',
    line: 'Four Scavengers, finding games, and burned woods with less to find.',
    hikers: { class: 'scavenger', n: 4 },
    // Beach Glass is Leaf Search's other look, so it comes with it.
    games: { only: ['findObject', 'leafSearch', 'safari', 'berryPatch'] },
    rules: [twist('burnedWoods')],
    level: 'medium',
    keep: true,

    path: { set: 'scavenger' },
  },
  {
    id: 'dodgeDay',
    name: 'Dodge Day',
    line: 'Every challenge is a Dodge, any creature. The Challengers take it on.',
    hikers: { ids: ['wyatt', 'mitchell', 'ben', 'agilityFinn'], reason: 'CHALLENGER' },
    games: { one: 'dodge' },
    rules: [own('oneGame')],
    level: 'hard',
    keep: true,

    path: { set: 'challenger' },
  },
  {
    id: 'dogsOut',
    name: 'Who Let the Dogs Out',
    line: 'Four dogs, animal games, and heavy packs.',
    hikers: { family: 'dog', n: 4 },
    games: { only: ['corral', 'squirrelTheft', 'sleepingBear', 'flySwatter', 'whackoon'] },
    rules: [twist('heavyPacks')],
    level: 'medium',
    keep: true,

    // Claude's call (76, section 1.1): Wyatt's list didn't name it.
    path: 'pick',
  },
  {
    id: 'plushParty',
    name: 'Plush Party',
    line: 'Just Pepper and Goldie, and puzzles. An extra heart helps.',
    hikers: { ids: ['pepper', 'goldie'], reason: 'PLUSH' },
    games: { category: 'puzzle' },
    rules: [own('smallParty'), helper('extraHeart')],
    level: 'hard',
    keep: true,

    path: 'pick',
  },
  {
    id: 'catastrophe',
    name: 'CATastrophe',
    line: 'Every cat, plus one. No night events, but the days are draining.',
    hikers: { family: 'cat', all: true, plus: 1 },
    games: { mix: true },
    rules: [helper('noNightEvents'), twist('energyDrain')],
    level: 'medium',
    keep: true,

    path: 'random',
  },
  {
    id: 'wildCard',
    name: 'Wild Card',
    line: 'Random hikers every try, any game, any tier anywhere.',
    hikers: { random: true, n: 4 },
    games: { any: true },
    rules: [twist('randomMode'), own('newFaces')],
    level: 'veryHard',
    keep: true,
    newEachTry: true,

    path: 'surprise',
  },
  {
    id: 'brainGames',
    name: 'Brain Games',
    line: 'The Academics and the puzzle games, with the map shown.',
    hikers: { ids: ['hershal', 'catie', 'madeline', 'graduateMom'], reason: 'ACADEMIC' },
    games: {
      only: [
        'traildle',
        'memory',
        'picturePuzzle',
        'trailMap',
        'fakeSigns',
        'rememberPath',
        'crackedPots',
      ],
    },
    rules: [helper('mapRevealed')],
    level: 'easy',
    keep: true,

    path: { set: 'academic' },
  },
  {
    id: 'masterChef',
    name: 'Master Chef',
    line: 'Four Chefs and the food games. Watch the Quality.',
    hikers: { class: 'chef', n: 4 },
    games: { only: ['cocoaCounter', 'berryPatch', 'campfireSingAlong', 'goneFishin'] },
    rules: [twist('qualityControl')],
    level: 'medium',
    keep: true,

    path: { set: 'chef' },
  },
  {
    id: 'commando',
    name: 'Commando',
    line: 'Four Hardy hikers, and no shelters to sleep in.',
    hikers: { class: 'hardy', n: 4 },
    games: { mix: true },
    rules: [own('noShelters')],
    level: 'hard',
    keep: true,

    path: { set: 'hardy' },
  },
  {
    id: 'greenHorns',
    name: 'Green Horns',
    line: 'Four easy hikers who never level up, with better crafting luck.',
    hikers: { band: ['EASY'], n: 4 },
    games: { mix: true },
    rules: [own('stuckLevel1'), helper('betterCraftingLuck')],
    level: 'hard',
    keep: true,

    path: 'pick',
  },
  {
    id: 'sneakPeek',
    name: 'Sneak Peek',
    line: "Try four hikers you haven't unlocked yet.",
    hikers: { notUnlocked: true, n: 4 },
    games: { mix: true },
    rules: [helper('mapRevealed'), helper('extraHeart')],
    level: 'easy',
    keep: true,

    path: 'random',
  },
  {
    id: 'garbageDay',
    name: 'Garbage Day',
    line: 'Ellie and three Crafters, and everything is Garbage.',
    hikers: { class: 'crafter', n: 4, lead: 'ellie' },
    games: { mix: true },
    rules: [twist('qualityControl', 2)],
    level: 'hard',
    keep: true,

    // Ellie, the lead, has no Crafter path: she starts on her first (Chef), Wyatt's pick.
    path: { set: 'crafter' },
  },
  {
    id: 'paperThin',
    name: 'Paper Thin',
    line: 'Four Crafters, and gear that breaks fast.',
    hikers: { class: 'crafter', n: 4 },
    games: { mix: true },
    rules: [twist('fragileGear', 2)],
    level: 'medium',
    keep: true,

    path: { set: 'crafter' },
  },
  {
    id: 'lastHike',
    name: 'Last Hike',
    line: "Four Support hikers. One injury and you're out.",
    hikers: { class: 'support', n: 4 },
    games: { mix: true },
    rules: [twist('oneLife')],
    level: 'hard',
    keep: true,

    path: { set: 'support' },
  },
  {
    id: 'speedRun',
    name: 'Speed Run',
    line: 'Four Trekkers and the moving games, against the clock.',
    hikers: { class: 'trekker', n: 4 },
    games: { category: 'move' },
    rules: [twist('speedHike'), helper('mapRevealed')],
    level: 'medium',
    keep: true,

    path: { set: 'trekker' },
  },
  {
    id: 'mixedBag',
    name: 'Mixed Bag',
    line: 'A human, a dog, a cat and a plush, with better crafting luck.',
    hikers: { mixed: ['human', 'dog', 'cat', 'plush'] },
    games: { mix: true },
    rules: [helper('betterCraftingLuck')],
    level: 'easy',
    keep: true,

    path: 'pick',
  },
  {
    id: 'topTier',
    name: 'Top Tier',
    line: 'The hardest hikers, starting at Tier III.',
    hikers: { band: ['HARD', 'EXPERT'], n: 4 },
    games: { any: true },
    rules: [own('steepStart')],
    level: 'veryHard',
    keep: true,

    path: 'random',
  },
  {
    id: 'moneyTalks',
    name: 'Money Talks',
    line: 'Four Moneymakers and opportunities everywhere. Each biome has a toll.',
    hikers: { class: 'moneymaker', n: 4 },
    // Every game stays on, so the extra opportunities have all their games.
    games: { any: true, opportunities: true },
    rules: [own('capToll')],
    level: 'medium',
    keep: true,

    path: { set: 'moneymaker' },
  },
  {
    id: 'familyReunion',
    name: 'Family Reunion',
    line: 'Four from one family: {family}.',
    hikers: { household: true, n: 4 },
    games: { mix: true },
    rules: [],
    level: 'easy',
    keep: true,

    path: 'pick',
  },
  {
    id: 'stormChasers',
    name: 'Storm Chasers',
    line: 'Four Naturalists, and bad weather every day.',
    hikers: { class: 'naturalist', n: 4 },
    games: { mix: true },
    rules: [own('stormy')],
    level: 'medium',
    keep: true,

    path: { set: 'naturalist' },
  },
];

export const DAILY_THEME_BY_ID: ReadonlyMap<string, DailyTheme> = new Map(
  DAILY_THEMES.map((t) => [t.id, t]),
);

/**
 * Family Reunion's families (4.3): the households with at least 4 designed
 * hikers, and how its line names each (74-game-text.md).
 */
export const HOUSEHOLD_PLURALS: Readonly<Partial<Record<HouseholdId, string>>> = {
  elmers: 'the Elmers',
  brooks: 'the Brookses',
  sherman: 'the Shermans',
  leichty: 'the Leichtys',
};

/** The daily's own rules in the rules box (74-game-text.md, "The daily's own rules"). */
export const DAILY_RULE_WORDS: Readonly<Record<DailyRuleId, { name: string; line: string }>> = {
  noShelters: { name: 'No Shelters', line: "Shelters can't be crafted." },
  stuckLevel1: { name: 'Stuck at Level 1', line: 'The party never levels up.' },
  oneGame: { name: 'One Game: {game}', line: 'Every challenge is a {game}.' },
  newFaces: { name: 'New Faces', line: 'New hikers every try.' },
  smallParty: { name: 'Small Party', line: 'Only {n} hikers.' },
  steepStart: { name: 'Steep Start', line: 'Challenges start at Tier III.' },
  capToll: {
    name: 'Cap Toll',
    line: 'Hold {first} caps to leave biome 1, and {second} to leave biome 2.',
  },
  stormy: { name: 'Stormy', line: 'Bad weather every day.' },
};

/** The level chip's words (74-game-text.md, "Level chip"). */
export const DAILY_LEVEL_WORDS: Readonly<Record<DailyLevel, string>> = {
  easy: 'EASY',
  medium: 'MEDIUM',
  hard: 'HARD',
  veryHard: 'VERY HARD',
};
