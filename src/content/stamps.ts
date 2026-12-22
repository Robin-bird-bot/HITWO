/**
 * Stamps (74-stamps-daily-and-pass-and-play.md, section 3): achievements a
 * trail pass earns by playing, each in five tiers. The words are in
 * 74-game-text.md ("The stamps"); the numbers are `BALANCE.stamps`, and how
 * a stamp counts is `src/store/stamps.ts`.
 */

export const STAMP_IDS = [
  'quickFeet',
  'notAScratch',
  'happyCampers',
  'challenger',
  'overcome',
  'minigameMaster',
  'opportunist',
  'untouchable',
  'crafter',
  'campCook',
  'toolmaker',
  'tailor',
  'builder',
  'masterCrafter',
  'recipeBook',
  'capCollector',
  'goldenTouch',
  'biomePassport',
  'manyFriends',
  'trailMaster',
  'oldFavorite',
  'partyAnimal',
  'dogPack',
  'mixedBag',
  'intoTheFire',
  'noEndInSight',
] as const;

export type StampId = (typeof STAMP_IDS)[number];

/** The line icons a stamp can wear (the game's icon set), or a cap. */
export type StampIcon =
  | 'footprints'
  | 'medical'
  | 'heart'
  | 'swords'
  | 'chevronsUp'
  | 'dice'
  | 'sparkles'
  | 'shield'
  | 'hammer'
  | 'utensils'
  | 'package'
  | 'shirt'
  | 'tent'
  | 'star'
  | 'book'
  | 'road'
  | 'users'
  | 'sign'
  | 'user'
  | 'campfire'
  | 'paw'
  | 'split'
  | 'flame'
  | 'zap'
  /** A cap, drawn with the caps' own art (Cap Collector; Golden Touch's is gold, prismatic at V). */
  | 'cap';

export interface StampDef {
  id: StampId;
  name: string;
  icon: StampIcon;
  /** The detail's line under the name. */
  line: string;
  /** Each tier's need, I to V. */
  needs: readonly [string, string, string, string, string];
}

/** A tier, 1 (I) to 5 (V). 0 is not earned yet. */
export type StampTier = 0 | 1 | 2 | 3 | 4 | 5;

export const TIER_NUMERALS = ['', 'I', 'II', 'III', 'IV', 'V'] as const;

/** Each tier's name and colors (spec 74, section 3: edge, fill, and the dark for the icon). */
export const STAMP_TIERS: readonly {
  name: string;
  edge: string;
  fill: string;
  ink: string;
}[] = [
  { name: 'NOT EARNED YET', edge: '#c9bfa8', fill: '#e9e1cd', ink: '#a89c86' },
  { name: 'BASIC', edge: '#2b2520', fill: '#efe6d0', ink: '#2b2520' },
  { name: 'BRONZE', edge: '#9a5a2c', fill: '#e8c29e', ink: '#5a3214' },
  { name: 'SILVER', edge: '#7d8894', fill: '#dfe5ea', ink: '#3a434c' },
  { name: 'GOLD', edge: '#b9892a', fill: '#f6dc8e', ink: '#5c4310' },
  { name: 'PRISMATIC', edge: '#b48ee8', fill: '#f4ecff', ink: '#4b3a78' },
];

const needs = (...n: [string, string, string, string, string]) => n;
const crafts = (what: string) =>
  needs(`3 ${what}`, `5 ${what}`, `10 ${what}`, `25 ${what}`, `50 ${what}`);
const party = needs(
  'On Easy or harder',
  'On Medium or harder',
  'On Hard or harder',
  'On Hard or harder, full length',
  'On Black Diamond',
);

export const STAMPS: readonly StampDef[] = [
  {
    id: 'quickFeet',
    name: 'Quick Feet',
    icon: 'footprints',
    line: 'Reach the summit in few days a biome.',
    needs: needs(
      '9 days a biome or fewer',
      '8 or fewer, Medium or harder',
      '7 or fewer, Medium or harder',
      '7 or fewer, Hard or harder',
      '6 or fewer, Hard or harder',
    ),
  },
  {
    id: 'notAScratch',
    name: 'Not a Scratch',
    icon: 'medical',
    line: 'Reach the summit with no injuries.',
    needs: needs(
      'Once, on any level',
      'Once, on Medium or harder',
      '3 times, on Medium or harder',
      'Once on Hard or harder, and 5 on Medium or harder',
      '5 times, on Hard or harder',
    ),
  },
  {
    id: 'happyCampers',
    name: 'Happy Campers',
    icon: 'heart',
    line: 'Keep every hiker’s Morale up for a whole hike.',
    needs: needs(
      'Never 0, Medium or harder',
      'Never 2 or lower, Medium or harder',
      'Never 3 or lower, Medium or harder',
      'Never 5 or lower, Hard or harder',
      'Never 7 or lower, Hard or harder',
    ),
  },
  {
    id: 'challenger',
    name: 'Challenger',
    icon: 'swords',
    line: 'Beat challenges, across every hike.',
    needs: needs(
      '10 challenges',
      '25 challenges',
      '50 challenges',
      '75 challenges',
      '100 challenges',
    ),
  },
  {
    id: 'overcome',
    name: 'Overcome',
    icon: 'chevronsUp',
    line: 'Beat hard challenges.',
    needs: needs(
      '10 of Tier II or higher',
      '10 of Tier III or higher',
      '10 of Tier IV or higher',
      '10 of Tier V',
      '25 of Tier V',
    ),
  },
  {
    id: 'minigameMaster',
    name: 'Minigame Master',
    icon: 'dice',
    line: 'Beat different minigames.',
    needs: needs('10 minigames', '25 minigames', '40 minigames', '55 minigames', 'Every minigame'),
  },
  {
    id: 'opportunist',
    name: 'Opportunist',
    icon: 'sparkles',
    line: 'Play opportunities.',
    needs: needs(
      '5 opportunities',
      '10 opportunities',
      '15 opportunities',
      '25 opportunities',
      '35 opportunities',
    ),
  },
  {
    id: 'untouchable',
    name: 'Untouchable',
    icon: 'shield',
    line: 'Win Dodge without losing a life.',
    needs: needs('1 win', '3 wins', '5 wins', '10 wins', '25 wins'),
  },
  {
    id: 'crafter',
    name: 'Crafter',
    icon: 'hammer',
    line: 'Craft items, across every hike.',
    needs: needs('5 items', '10 items', '25 items', '50 items', '100 items'),
  },
  {
    id: 'campCook',
    name: 'Camp Cook',
    icon: 'utensils',
    line: 'Craft food.',
    needs: crafts('foods'),
  },
  {
    id: 'toolmaker',
    name: 'Toolmaker',
    icon: 'package',
    line: 'Craft tools.',
    needs: crafts('tools'),
  },
  { id: 'tailor', name: 'Tailor', icon: 'shirt', line: 'Craft clothes.', needs: crafts('clothes') },
  {
    id: 'builder',
    name: 'Builder',
    icon: 'tent',
    line: 'Craft shelters.',
    needs: crafts('shelters'),
  },
  {
    id: 'masterCrafter',
    name: 'Master Crafter',
    icon: 'star',
    line: 'Craft high-tier items.',
    needs: needs(
      'A Tier III item',
      '5 Tier III items',
      '5 Tier IV items',
      '10 Tier IV items',
      '25 Tier IV items',
    ),
  },
  {
    id: 'recipeBook',
    name: 'Recipe Book',
    icon: 'book',
    line: 'Craft different items.',
    needs: needs(
      '5 different items',
      '10 different items',
      '20 different items',
      '30 different items',
      '50 different items',
    ),
  },
  {
    id: 'capCollector',
    name: 'Cap Collector',
    icon: 'cap',
    line: 'Gain caps, across every hike.',
    needs: needs('25 caps', '50 caps', '75 caps', '125 caps', '250 caps'),
  },
  {
    id: 'goldenTouch',
    name: 'Golden Touch',
    icon: 'cap',
    line: 'Earn golden caps on this pass.',
    needs: needs(
      '10 golden caps',
      '50 golden caps',
      '150 golden caps',
      '300 golden caps',
      '600 golden caps',
    ),
  },
  {
    id: 'biomePassport',
    name: 'Biome Passport',
    icon: 'road',
    line: 'Reach different biomes.',
    needs: needs('3 biomes', '5 biomes', '8 biomes', '11 biomes', 'Every biome'),
  },
  {
    id: 'manyFriends',
    name: 'Many Friends',
    icon: 'users',
    line: 'Reach the summit with different hikers.',
    needs: needs('4 hikers', '10 hikers', '20 hikers', '30 hikers', 'Every hiker'),
  },
  {
    id: 'trailMaster',
    name: 'Trail Master',
    icon: 'sign',
    line: 'Take hikers to the top of a Skill Trail.',
    needs: needs('1 hiker', '5 hikers', '10 hikers', '20 hikers', 'Every hiker with paths'),
  },
  {
    id: 'oldFavorite',
    name: 'Old Favorite',
    icon: 'user',
    line: 'Reach the summit with the same hiker.',
    needs: needs('3 summits', '5 summits', '10 summits', '15 summits', '20 summits'),
  },
  {
    id: 'partyAnimal',
    name: 'Party Animal',
    icon: 'campfire',
    line: 'Raise the party’s level in one hike.',
    needs: needs('Level 5', 'Level 10', 'Level 12', 'Level 15', 'Level 20'),
  },
  {
    id: 'dogPack',
    name: 'Dog Pack',
    icon: 'paw',
    line: 'Reach the summit with only dogs.',
    needs: party,
  },
  {
    id: 'mixedBag',
    name: 'Mixed Bag',
    icon: 'split',
    line: 'Reach the summit with a human, a dog, a cat and a plush.',
    needs: party,
  },
  {
    id: 'intoTheFire',
    name: 'Into the Fire',
    icon: 'flame',
    line: 'Go far on Black Diamond.',
    needs: needs(
      'Reach The Embers',
      'Reach The Blaze',
      'Reach the summit',
      'The summit, nobody abandoned',
      'The summit, no injuries',
    ),
  },
  {
    id: 'noEndInSight',
    name: 'No End in Sight',
    icon: 'zap',
    line: 'Climb past the summit on Black Diamond’s Endless.',
    needs: needs('5 rows', '10 rows', '25 rows', '35 rows', '50 rows'),
  },
];

export const STAMP_BY_ID: ReadonlyMap<StampId, StampDef> = new Map(STAMPS.map((s) => [s.id, s]));

export const isStampId = (v: unknown): v is StampId =>
  typeof v === 'string' && (STAMP_IDS as readonly string[]).includes(v);
