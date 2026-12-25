/**
 * Custom mode's rules as data (56-custom-black-diamond-and-shop.md, sections
 * 2 and 7; the words are 56-game-text.md, Part A): the window's eight tabs,
 * every rule's choices, the twists and helpers, and the hardness's words.
 *
 * Each rule reads which of its choices a hike's rules are on (`index`) and
 * sets one (`pick`), so the window, the `MEDIUM: …` hints and the game
 * menu's RULES lines all come from this one list.
 */
import { BALANCE } from '../config/balance';
import {
  CUSTOM_MEDIUM,
  type CustomDials,
  type CustomRules,
  type HelperId,
  type TwistId,
} from '../engine/custom';

export type CustomTabId =
  'trail' | 'challenges' | 'survival' | 'shops' | 'weather' | 'minigames' | 'items' | 'twists';

/** The eight tabs (7.1), in order, with their colors and lines. */
export const CUSTOM_TABS: readonly {
  id: CustomTabId;
  name: string;
  color: string;
  line: string;
}[] = [
  {
    id: 'trail',
    name: 'Trail',
    color: '#2E7D6B',
    line: 'Where you hike, and how long each biome is.',
  },
  {
    id: 'challenges',
    name: 'Challenges',
    color: '#C1502E',
    line: 'How many challenges there are, and how hard.',
  },
  {
    id: 'survival',
    name: 'Survival',
    color: '#B23A48',
    line: 'Injuries, hunger, luck and what you start with.',
  },
  {
    id: 'shops',
    name: 'Shops',
    color: '#D99A2B',
    line: 'Prices at the ranger stations and the Merchant.',
  },
  {
    id: 'weather',
    name: 'Weather & Nights',
    color: '#2F6FA8',
    line: 'The Storm, the weather and what happens at night.',
  },
  {
    id: 'minigames',
    name: 'Minigames',
    color: '#7A5AA6',
    line: 'Which minigames can come up as challenges.',
  },
  {
    id: 'items',
    name: 'Items',
    color: '#8A6A3E',
    line: 'Which items can be found, crafted, bought or packed.',
  },
  {
    id: 'twists',
    name: 'Twists',
    color: '#A23B72',
    line: 'Extra rules: twists for more golden caps, helpers for fewer.',
  },
];

/** Custom's grey: the kicker, START, the trail sign's gear (7, 8). */
export const CUSTOM_GREY = '#53636F';

export type CustomRuleId =
  | 'biomeCount'
  | 'tilesPerBiome'
  | 'challengeShare'
  | 'tier'
  | 'opportunities'
  | 'injuries'
  | 'backUpTo'
  | 'practice'
  | 'appetite'
  | 'luck'
  | 'rarity'
  | 'packing'
  | 'startLevel'
  | 'prices'
  | 'merchant'
  | 'storm'
  | 'weather'
  | 'nights';

export interface CustomChoice {
  /** On the segmented control. */
  label: string;
  /** After a colon (`MEDIUM: …`, the game menu's "{Rule}: {choice}"); the label when missing. */
  long?: string;
}

export interface CustomRuleDef {
  id: CustomRuleId;
  tab: CustomTabId;
  /** The rule's name: its label in the window and in the game menu's lines. */
  name: string;
  /** The small line under it. */
  line: string;
  choices: readonly CustomChoice[];
  /** The choice these rules are on (−1: none of them). */
  index: (r: CustomRules) => number;
  /** These rules with choice `i`. */
  pick: (r: CustomRules, i: number) => CustomRules;
}

const dial = (r: CustomRules, patch: Partial<CustomDials>): CustomRules => ({
  ...r,
  dials: { ...r.dials, ...patch },
});

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** A rule whose choices are values of one dial. */
function dialRule<K extends keyof CustomDials>(
  def: Omit<CustomRuleDef, 'index' | 'pick' | 'choices'>,
  key: K,
  choices: readonly (CustomChoice & { value: CustomDials[K] })[],
): CustomRuleDef {
  return {
    ...def,
    choices,
    index: (r) =>
      choices.findIndex((c) =>
        typeof c.value === 'number'
          ? near(c.value, r.dials[key] as number)
          : c.value === r.dials[key],
      ),
    pick: (r, i) => (choices[i] ? dial(r, { [key]: choices[i].value } as Partial<CustomDials>) : r),
  };
}

const counts = (from: number, to: number, long?: (n: number) => string) =>
  Array.from({ length: to - from + 1 }, (_, k) => {
    const n = from + k;
    return { label: String(n), value: n, ...(long ? { long: long(n) } : {}) };
  });

/** The challenges' tier choices: an offset, or a fixed list (III → IV → V, Always V). */
const TIER_CHOICES: readonly (CustomChoice & {
  offset: number;
  fixed: readonly number[] | null;
})[] = [
  { label: '2 easier', offset: -2, fixed: null },
  { label: '1 easier', offset: -1, fixed: null },
  { label: 'As the biome', offset: 0, fixed: null },
  { label: '1 harder', offset: 1, fixed: null },
  { label: '2 harder', offset: 2, fixed: null },
  { label: 'III → IV → V', offset: 0, fixed: [3, 4, 5] },
  { label: 'Always V', long: 'always V', offset: 0, fixed: [5] },
];

const PACKING: readonly (CustomChoice & { value: CustomDials['kitPicks'] })[] = [
  { label: '+2 items', value: { add: 2, max: null } },
  { label: '+1', long: '+1 item', value: { add: 1, max: null } },
  { label: 'Usual', value: { add: 0, max: null } },
  { label: 'At most 3', value: { add: 0, max: 3 } },
  { label: 'At most 2', value: { add: 0, max: 2 } },
];

const STORM: readonly (CustomChoice & {
  storm: CustomRules['storm'];
  fast: boolean;
})[] = [
  { label: 'Off', storm: 'off', fast: false },
  { label: 'Last biome', storm: 'lastBiome', fast: false },
  { label: 'Every biome', storm: 'everyBiome', fast: false },
  { label: 'Every biome, faster in the last third', storm: 'everyBiome', fast: true },
];

const WEATHER: readonly (CustomChoice & { value: CustomRules['weather'] })[] = [
  { label: 'As the biome', value: 'usual' },
  { label: 'Always clear', value: 'clear' },
  { label: 'Always rain', value: 'rain' },
  { label: 'Always snow', value: 'snow' },
  { label: 'Always wind', value: 'wind' },
  { label: 'Always heatwave', value: 'heatwave' },
  { label: 'Changes every day', value: 'daily' },
];

/** Appetite lost (59, section 18): none, once a day, or each phase. */
const APPETITE: readonly (CustomChoice & { perPhase: number; perDay: number })[] = [
  { label: 'None', perPhase: 0, perDay: 0 },
  { label: '1 a day', perPhase: 0, perDay: 1 },
  { label: '1 a phase', perPhase: 1, perDay: 0 },
  { label: '2 a phase', perPhase: 2, perDay: 0 },
];

const NIGHTS: readonly (CustomChoice & { mult: number; certain: boolean })[] = [
  { label: 'Fewer', mult: 0.5, certain: false },
  { label: 'A few less', mult: 0.7, certain: false },
  { label: 'Usual', mult: 1, certain: false },
  { label: 'More', mult: 1.2, certain: false },
  { label: 'Many more', mult: 1.5, certain: false },
  { label: 'Every night', mult: 1, certain: true },
];

/** Changing the biome count keeps the places it had, and adds Random ones. */
function withBiomeCount(r: CustomRules, n: number): CustomRules {
  const biomes = r.biomes.slice(0, n);
  while (biomes.length < n) biomes.push('random');
  return { ...r, biomes };
}

const ordinal = (n: number) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

/** Every rule (2.1 to 2.5), by tab, in the window's order. */
export const CUSTOM_RULES: readonly CustomRuleDef[] = [
  // ── Trail (2.1) ──
  {
    id: 'biomeCount',
    tab: 'trail',
    name: 'Biomes',
    line: 'Pick each biome, or leave it Random.',
    choices: [{ label: '1' }, { label: '2' }, { label: '3' }],
    index: (r) => r.biomes.length - 1,
    pick: (r, i) => withBiomeCount(r, i + 1),
  },
  {
    id: 'tilesPerBiome',
    tab: 'trail',
    name: 'Tiles a biome',
    line: 'How many rows of tiles each biome has between its trailhead and checkpoint.',
    choices: counts(4, 9),
    index: (r) => r.tilesPerBiome - 4,
    pick: (r, i) => ({ ...r, tilesPerBiome: Math.max(4, Math.min(9, i + 4)) }),
  },
  // ── Challenges (2.2) ──
  dialRule(
    {
      id: 'challengeShare',
      tab: 'challenges',
      name: 'Challenges',
      line: 'How many tiles hold a challenge.',
    },
    'challengeShare',
    [
      ...counts(2, 9, (n) => `${n} in 10 tiles`).map((c) => ({ ...c, value: c.value / 10 })),
      { label: 'Every tile', value: 1 },
    ],
  ),
  {
    id: 'tier',
    tab: 'challenges',
    name: 'Challenge tier',
    line: "Every challenge's tier, moved from the biome's usual. III → IV → V is Black Diamond's: the trail in thirds.",
    choices: TIER_CHOICES,
    index: (r) => {
      const fixed = r.dials.fixedTiers?.length ? r.dials.fixedTiers : null;
      return TIER_CHOICES.findIndex((c) =>
        fixed
          ? !!c.fixed && c.fixed.length === fixed.length && c.fixed.every((t, k) => t === fixed[k])
          : !c.fixed && c.offset === r.dials.challengeTierOffset,
      );
    },
    pick: (r, i) => {
      const c = TIER_CHOICES[i];
      return c ? dial(r, { challengeTierOffset: c.offset, fixedTiers: c.fixed }) : r;
    },
  },
  dialRule(
    {
      id: 'opportunities',
      tab: 'challenges',
      name: 'Opportunities',
      line: 'Extra opportunity tiles in each biome.',
    },
    'opportunitiesPerSection',
    counts(0, 3, (n) => `${n} extra a biome`),
  ),
  // ── Survival (2.3) ──
  dialRule(
    {
      id: 'injuries',
      tab: 'survival',
      name: 'Injuries',
      line: 'Which injury passes a hiker out.',
    },
    'injuryLimit',
    [1, 2, 3, 4].map((n) => ({
      label: n === 1 ? 'The 1st' : ordinal(n),
      long: `the ${ordinal(n)}`,
      value: n,
    })),
  ),
  // 95-injuries-and-cash-out.md, section 1.
  dialRule(
    {
      id: 'backUpTo',
      tab: 'survival',
      name: 'Back up to',
      line: 'An injury brings stats below this back up to it.',
    },
    'injuryRaiseTo',
    counts(5, 7),
  ),
  // 94-practice-postcards-and-version.md, section 2.4.
  dialRule(
    {
      id: 'practice',
      tab: 'survival',
      name: 'Practice',
      line: 'How many times you can practice each challenge’s minigame.',
    },
    'practices',
    [
      { label: 'No limit', long: 'no limit', value: null },
      { label: '3', long: '3 a challenge', value: 3 },
      { label: '1', long: '1 a challenge', value: 1 },
      { label: 'None', long: 'none', value: 0 },
    ],
  ),
  {
    // 59, section 18: once a day (Black Diamond's) between none and 1 a phase.
    id: 'appetite',
    tab: 'survival',
    name: 'Appetite lost',
    line: 'Appetite every hiker loses at the end of each phase, or once a day.',
    choices: APPETITE,
    index: (r) =>
      APPETITE.findIndex(
        (c) => c.perPhase === r.dials.appetitePerPhase && c.perDay === r.dials.appetitePerDay,
      ),
    pick: (r, i) => {
      const c = APPETITE[i];
      return c ? dial(r, { appetitePerPhase: c.perPhase, appetitePerDay: c.perDay }) : r;
    },
  },
  dialRule(
    {
      id: 'luck',
      tab: 'survival',
      name: 'Luck',
      line: "Added to every hiker's Luck for scavenging and crafting.",
    },
    'luckBonus',
    [-2, -1, 0, 1, 2].map((n) => ({
      label: n < 0 ? `−${-n}` : n > 0 ? `+${n}` : '0',
      value: n,
    })),
  ),
  dialRule(
    {
      id: 'rarity',
      tab: 'survival',
      name: 'Rare finds',
      line: 'How often scavenging turns up something better than common.',
    },
    'rarityMultiplier',
    [
      { label: 'Much rarer', value: 0.8 },
      { label: 'Rarer', value: 0.9 },
      { label: 'Usual', value: 1 },
      { label: 'More', value: 1.2 },
      { label: 'Many more', value: 1.5 },
    ],
  ),
  {
    id: 'packing',
    tab: 'survival',
    name: 'Packing',
    line: 'What the packing machine gives at the start.',
    choices: PACKING,
    index: (r) =>
      PACKING.findIndex(
        (c) => c.value.add === r.dials.kitPicks.add && c.value.max === r.dials.kitPicks.max,
      ),
    pick: (r, i) => (PACKING[i] ? dial(r, { kitPicks: { ...PACKING[i].value } }) : r),
  },
  dialRule(
    {
      id: 'startLevel',
      tab: 'survival',
      name: 'The party starts at',
      line: `With ${BALANCE.custom.pointsPerLevel} points a level to spend before the first step. Black Diamond starts at Level 3.`,
    },
    'startLevel',
    counts(0, 5, (n) => `Level ${n}`).map((c) => (c.value === 0 ? { ...c, label: 'Level 0' } : c)),
  ),
  // ── Shops (2.4) ──
  dialRule(
    {
      id: 'prices',
      tab: 'shops',
      name: 'Prices',
      line: 'Every price at the ranger stations and the Merchant.',
    },
    'shopPriceMultiplier',
    [
      { label: '×0.75', value: 0.75 },
      { label: '×0.9', value: 0.9 },
      { label: 'Usual', value: 1 },
      { label: '×1.15', value: 1.15 },
      { label: '×1.3', value: 1.3 },
    ],
  ),
  dialRule(
    {
      id: 'merchant',
      tab: 'shops',
      name: 'The Merchant',
      line: "Whether the Merchant's pop-up shop is in every biome.",
    },
    'merchantEachBiome',
    [
      { label: 'Every biome', value: true },
      { label: 'Now and then', value: false },
    ],
  ),
  // ── Storm, weather and nights (2.5) ──
  {
    id: 'storm',
    tab: 'weather',
    name: 'The Storm',
    line: 'A storm follows the party up the trail, one row a morning.',
    choices: STORM,
    index: (r) =>
      STORM.findIndex(
        (c) =>
          c.storm === r.storm &&
          (r.storm === 'everyBiome' ? c.fast === r.stormFastLastThird : !c.fast),
      ),
    pick: (r, i) =>
      STORM[i] ? { ...r, storm: STORM[i].storm, stormFastLastThird: STORM[i].fast } : r,
  },
  {
    id: 'weather',
    tab: 'weather',
    name: 'Weather',
    line: 'What the sky does.',
    choices: WEATHER,
    index: (r) => WEATHER.findIndex((c) => c.value === r.weather),
    pick: (r, i) => (WEATHER[i] ? { ...r, weather: WEATHER[i].value } : r),
  },
  {
    id: 'nights',
    tab: 'weather',
    name: 'Night events',
    line: 'How often something happens to a hiker in the night.',
    choices: NIGHTS,
    index: (r) =>
      NIGHTS.findIndex((c) =>
        r.dials.nightEventsCertain
          ? c.certain
          : !c.certain && near(c.mult, r.dials.nightEventChanceMultiplier),
      ),
    pick: (r, i) =>
      NIGHTS[i]
        ? dial(r, {
            nightEventChanceMultiplier: NIGHTS[i].mult,
            nightEventsCertain: NIGHTS[i].certain,
          })
        : r,
  },
];

export const CUSTOM_RULE_BY_ID: Readonly<Record<CustomRuleId, CustomRuleDef>> = Object.fromEntries(
  CUSTOM_RULES.map((r) => [r.id, r]),
) as Record<CustomRuleId, CustomRuleDef>;

/** A choice's words after a colon. */
export const choiceLong = (c: CustomChoice | undefined): string =>
  c?.long ?? lowerFirst(c?.label ?? '');

function lowerFirst(s: string): string {
  // "Every biome" → "every biome"; leave numbers, signs and "III" alone.
  return /^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s;
}

/** The rule's choice on Medium's numbers, for `MEDIUM: …`. */
export const mediumChoice = (rule: CustomRuleDef): CustomChoice | undefined =>
  rule.choices[rule.index(CUSTOM_MEDIUM as CustomRules)];

/** Does this rule differ from Medium? */
export const ruleDiffers = (rule: CustomRuleDef, rules: CustomRules): boolean =>
  rule.index(rules) !== rule.index(CUSTOM_MEDIUM as CustomRules);

// ── Twists and helpers (2.6) ──

export interface TwistDef {
  id: TwistId;
  name: string;
  line: string;
  /** The control's steps after `Off`: one, or two for a pair. */
  steps: readonly string[];
  /** Each step's name in the game menu's "Twist: …" line. */
  stepNames: readonly string[];
  /** The dial it overrides, greyed with these words. */
  greys?: { rule: CustomRuleId; words: string };
}

export const TWISTS: readonly TwistDef[] = [
  {
    id: 'randomMode',
    name: 'Random Mode',
    line: 'Any challenge can be any tier, from any biome.',
    steps: ['On'],
    stepNames: ['Random Mode'],
    greys: { rule: 'tier', words: 'RANDOM MODE DECIDES' },
  },
  {
    id: 'smog',
    name: 'Smog',
    line: 'Smog each afternoon and night. Perma Smog: in the morning too.',
    steps: ['Smog', 'Perma Smog'],
    stepNames: ['Smog', 'Perma Smog'],
  },
  {
    id: 'energyDrain',
    name: 'Energy Drain',
    line: 'Every hiker loses Energy at the end of every phase.',
    steps: ['−1 a phase', '−2 a phase'],
    stepNames: ['Energy Drain (−1 a phase)', 'Energy Drain (−2 a phase)'],
  },
  {
    id: 'qualityControl',
    name: 'Quality Control',
    line: 'Every item −2 Quality. Garbage Mode: every item is Quality 1.',
    steps: ['Quality Control', 'Garbage Mode'],
    stepNames: ['Quality Control', 'Garbage Mode'],
  },
  {
    id: 'burnedWoods',
    name: 'Burned Woods',
    line: 'Abundance drains twice as fast everywhere (Scorched: three times).',
    steps: ['Burned', 'Scorched'],
    stepNames: ['Burned Woods', 'Burned Woods (Scorched)'],
  },
  {
    id: 'heavyPacks',
    name: 'Heavy Packs',
    line: 'Each bag holds fewer items.',
    steps: ['−1 slot', '−2 slots'],
    stepNames: ['Heavy Packs (−1 slot)', 'Heavy Packs (−2 slots)'],
  },
  {
    id: 'fragileGear',
    name: 'Fragile Gear',
    line: 'Clothes wear out twice as fast (Paper Thin: three times).',
    steps: ['Fragile', 'Paper Thin'],
    stepNames: ['Fragile Gear', 'Fragile Gear (Paper Thin)'],
  },
  {
    id: 'closedShops',
    name: 'Closed Shops',
    line: 'Ranger stations sell nothing. The Merchant still comes.',
    steps: ['On'],
    stepNames: ['Closed Shops'],
  },
  {
    id: 'oneLife',
    name: 'One Life',
    line: 'A hiker who passes out is out of the hike.',
    steps: ['On'],
    stepNames: ['One Life'],
  },
  {
    id: 'noTending',
    name: 'No Tending',
    line: "Tend can't be used.",
    steps: ['On'],
    stepNames: ['No Tending'],
  },
  {
    id: 'speedHike',
    name: 'Speed Hike',
    line: 'Reach the summit in time, or the hike ends.',
    steps: ['On'],
    stepNames: ['Speed Hike'],
  },
];

export interface HelperDef {
  id: HelperId;
  name: string;
  line: string;
  greys?: { rule: CustomRuleId; words: string };
}

export const HELPERS: readonly HelperDef[] = [
  {
    id: 'perfectionTracker',
    name: 'Perfection Tracker',
    line: 'A window with what each row needs for a perfect grade, and where you are.',
  },
  {
    id: 'noNightEvents',
    name: 'No Night Events',
    line: 'Nothing happens to hikers in the night.',
    greys: { rule: 'nights', words: 'NO NIGHT EVENTS IS ON' },
  },
  {
    id: 'allCraftingRevealed',
    name: 'All Crafting Revealed',
    line: 'All 9 crafting cards face up, not just the 3 you flip.',
  },
  {
    id: 'betterCraftingLuck',
    name: 'Better Crafting Luck',
    line: 'Higher-tier items come up more when crafting.',
  },
  {
    id: 'mapRevealed',
    name: 'Map Revealed',
    line: "Every tile's nodes and challenges show from the start.",
  },
  {
    id: 'extraHeart',
    name: 'Extra Heart',
    line: 'One more heart, life or strike in every minigame.',
  },
  { id: 'slowerMinigames', name: 'Slower Minigames', line: 'Minigames run a little slower.' },
  { id: 'biggerPacks', name: 'Bigger Packs', line: 'Each bag holds 2 more items.' },
];

/** The words that grey a rule a twist or helper overrides, when one that's on does (2.6). */
export function ruleGreyedBy(rule: CustomRuleId, rules: CustomRules): string | null {
  for (const t of TWISTS) if (t.greys?.rule === rule && rules.twists[t.id]) return t.greys.words;
  for (const h of HELPERS)
    if (h.greys?.rule === rule && rules.helpers.includes(h.id)) return h.greys.words;
  return null;
}

// ── The hardness's words (section 4) ──

const LEVEL_WORDS = ['EASY', 'MEDIUM', 'HARD', 'BLACK DIAMOND'] as const;

/**
 * The words beside the hardness (section 4): "About" within `about` of a
 * level (from its lower edge, up to but not at its upper edge), below Easy's
 * edge `EASIER THAN EASY`, from Black Diamond's upper edge `HARDER THAN BLACK
 * DIAMOND`, and `BETWEEN …` otherwise.
 */
export function hardnessWords(h: number): string {
  const a = BALANCE.custom.hardness.about;
  const last = LEVEL_WORDS.length - 1;
  if (h < -a) return 'EASIER THAN EASY';
  if (h >= last + a) return 'HARDER THAN BLACK DIAMOND';
  for (let i = 0; i <= last; i++) if (h >= i - a && h < i + a) return `ABOUT ${LEVEL_WORDS[i]}`;
  const lo = Math.max(0, Math.min(last - 1, Math.floor(h)));
  return `BETWEEN ${LEVEL_WORDS[lo]} AND ${LEVEL_WORDS[lo + 1]}`;
}
