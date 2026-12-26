/**
 * Every tunable number in the game lives here (CLAUDE.md, architecture rule 3):
 * costs, thresholds, odds, rarity weights, XP, tree size and so on. The design
 * doc calls these "adjustable settings from day one".
 *
 * Engine code reads numbers from BALANCE and never hard-codes them. A guess
 * made while the docs are silent gets a `// TODO(wyatt):` comment.
 */
import type {
  BiomeId,
  ClassId,
  LineKind,
  NodeType,
  Rarity,
  ResourceId,
  ScavengeCardType,
  SpecialSpace,
  StatName,
  WeatherId,
} from '../engine/types';
import type { DifficultyId } from './difficulty';

type PartialStats = Partial<Record<StatName, number>>;

/** Marks on a line: [value, points] pairs, in order of value (Custom's hardness and caps). */
type Marks = readonly (readonly [number, number])[];

/** A minigame's challenge tier, I to V (docs/design/15-challenge-tiers.md). */
type MgTier = 1 | 2 | 3 | 4 | 5;

/** Build-a-Tent's tiers (89-co-op-games.md, section 4.2). */
interface TentTier {
  /** The maze, in cells (a cell is two tiles). */
  cols: number;
  rows: number;
  pieces: number;
  gates: number;
  dark: boolean;
  /** Paths a lantern has lit go dark again. */
  forgets: boolean;
  raccoon: boolean;
  /** How long each of 2 players walks, at least and at most (s). */
  walk: readonly [number, number];
}
interface CrewTier {
  sec: number;
  rockHits: number;
  rolls: boolean;
  critterBackSec: number;
}

/** Bear Breakfast's tiers (98-new-games.md, section 7.5). */
interface BreakfastTier {
  sec: number;
  orders: number;
  patienceSec: number;
  waiting: number;
  dirty: boolean;
  burns: boolean;
  moveSec: number;
}

/** Canoe Carry's tiers (89-co-op-games.md, section 10). */
interface CanoeTier {
  gap: number;
  sec: number;
  long: number;
  bend: readonly [number, number];
  apart: number;
  gullies: number;
  logs: number;
}

/** Shadow Puppets' tiers (97-co-op-changes.md, section 6). */
interface ShadowTier {
  hands: number;
  shapes: number;
  make: number;
  sec: number;
  /** Some hands are turned, and there's a TURN button. */
  turns: boolean;
  /** Each hand has a spot of its own, a little off the middle. */
  spots: boolean;
}

/** Cover Me!'s tiers (89-co-op-games.md, section 11). */
interface CoverTier {
  berries: number;
  sec: number;
  everySec: number;
  most: number;
  speed: number;
  dive: number;
  nearSec: number;
  weave: number;
  hornets: readonly number[];
}

/** TLC Needed's tiers (98-new-games.md, section 6.6). */
interface TlcTier {
  from: readonly TlcPart[];
  parts: number;
  wires: readonly [number, number];
  cells: readonly [number, number];
  mistakes: number;
  sec: number;
  aloneSec: number;
  switchSec: number;
}
type TlcPart = 'wires' | 'keys' | 'power' | 'north' | 'dial' | 'light';

/** Map & Compass's tiers (89-co-op-games.md, section 8.2). */
interface MapTier {
  turns: number;
  tiles: readonly [number, number];
  marks: number;
  sec: number;
  /** Two pines, and only one of them split. */
  alike?: boolean;
  ponds?: number;
  sees?: number;
}

/** Lost in the Maze's tiers (89-co-op-games.md, section 7.2). */
interface LostTier {
  cells: number;
  sec: number;
  sees: number;
  fog: number;
  loops: number;
  rings: number;
  apart: readonly [number, number];
  /** Things each hiker has to find (97-co-op-changes.md, section 9). */
  finds: number;
  gardener?: boolean;
  /** Every hedge looks the same. */
  alike?: boolean;
}

/** Supply Line's tiers (89-co-op-games.md, section 6.3). */
interface SupplyTier {
  m: number;
  sec: number;
  wall: number;
  narrow: number;
  apart: number;
  clocks: number;
  things: readonly ('branch' | 'bird' | 'swing' | 'rock' | 'waterfall' | 'gust')[];
}

/** Sort Resource's tiers (89-co-op-games.md, section 3.5). */
interface SortTier {
  /** Bins each, with 2, 3 and 4 players. */
  bins: readonly [number, number, number];
  items: number;
  sec: number;
  /** How many mistakes end it; 0 when they cost time. */
  mistakes: number;
  /** How many of the item colors and markings there are. */
  colors: number;
  marks: number;
  /** How the notes chain: two steps, two with kinds split up, or four. */
  notes: 'plain' | 'mixed' | 'fourSteps';
  /** Facts first, then where they go. */
  factsFirst: boolean;
  /** Notes that are true and no help, for each player. */
  useless: number;
  /** None, the same one for everyone, a different one each, or all four shared out. */
  tools: 'none' | 'same' | 'each' | 'all';
  /** Halfway, a radio message changes a note. */
  radio: boolean;
}

/**
 * How often each line kind appears.
 * TODO(wyatt): first guess. Per-biome weights (mud in the Boreal Forest) come in Phase 11.
 */
const LINE_KIND_WEIGHTS: Record<LineKind, number> = {
  normal: 60,
  steep: 12,
  muddy: 12,
  rough: 8,
  paved: 8,
};

/**
 * Which resource nodes each biome favors (43-phase-12f.md, section 5).
 * The Meadow, the Boreal Forest and the Alpine are as before. TODO(wyatt):
 * every new biome's numbers are first guesses.
 */
const BIOME_NODE_WEIGHTS: Record<BiomeId, Record<NodeType, number>> = {
  meadow: { forest: 1, river: 1, wildlife: 1, mountain: 1 },
  oregonCoast: { forest: 2, river: 3, wildlife: 2, mountain: 1 },
  highDesert: { forest: 1, river: 0.5, wildlife: 2, mountain: 3 },
  lakeCountry: { forest: 2, river: 4, wildlife: 1, mountain: 1 },
  borealForest: { forest: 3, river: 3, wildlife: 2, mountain: 1 },
  marshland: { forest: 2, river: 4, wildlife: 2, mountain: 0.5 },
  paintedHills: { forest: 0.5, river: 1, wildlife: 2, mountain: 3 },
  autumnHardwoods: { forest: 4, river: 1, wildlife: 3, mountain: 1 },
  alpine: { forest: 1, river: 1, wildlife: 1, mountain: 3 },
  lavaLands: { forest: 1, river: 0.5, wildlife: 1, mountain: 4 },
  glacierFields: { forest: 0.5, river: 1, wildlife: 1, mountain: 4 },
  /** 56-custom-black-diamond-and-shop.md, section 10.1. TODO(wyatt): [3], [0.5], [0.5], [2]. */
  nightmareLands: { forest: 3, river: 0.5, wildlife: 0.5, mountain: 2 },
};

/**
 * Each biome's weather odds, in % (43-phase-12f.md, section 5). The Meadow's
 * are today's. TODO(wyatt): every other row is a first guess.
 */
const BIOME_WEATHER_ODDS: Record<BiomeId, Record<WeatherId, number>> = {
  meadow: { clear: 40, rain: 25, wind: 20, heatwave: 15, snow: 0 },
  oregonCoast: { clear: 25, rain: 35, wind: 35, heatwave: 5, snow: 0 },
  highDesert: { clear: 45, rain: 5, wind: 20, heatwave: 30, snow: 0 },
  lakeCountry: { clear: 40, rain: 30, wind: 20, heatwave: 10, snow: 0 },
  borealForest: { clear: 30, rain: 35, wind: 25, heatwave: 5, snow: 5 },
  marshland: { clear: 25, rain: 45, wind: 15, heatwave: 15, snow: 0 },
  paintedHills: { clear: 45, rain: 10, wind: 25, heatwave: 20, snow: 0 },
  autumnHardwoods: { clear: 35, rain: 25, wind: 35, heatwave: 0, snow: 5 },
  alpine: { clear: 30, rain: 10, wind: 25, heatwave: 0, snow: 35 },
  lavaLands: { clear: 30, rain: 5, wind: 30, heatwave: 25, snow: 10 },
  glacierFields: { clear: 25, rain: 5, wind: 30, heatwave: 0, snow: 40 },
  /** 56, section 10.1 (The Blaze adds smog, which isn't a weather). TODO(wyatt): [35], [10], [30], [25], [0]. */
  nightmareLands: { clear: 35, rain: 10, wind: 30, heatwave: 25, snow: 0 },
};

/**
 * A resource's weight on a scavenge card in each biome, against the other
 * resources of its node (each 1). The Meadow and the Boreal Forest have
 * none. TODO(wyatt): every number is a first guess.
 */
const BIOME_RESOURCE_WEIGHTS: Partial<Record<BiomeId, Partial<Record<ResourceId, number>>>> = {
  oregonCoast: { shell: 2, seaweed: 2, salt: 1.5 },
  highDesert: { flint: 2, salt: 1.5, fish: 0.5, moss: 0.5 },
  lakeCountry: { fish: 2, shell: 1.5 },
  marshland: { moss: 2, grass: 2, clay: 1.5, stone: 0.5 },
  paintedHills: { bones: 3, clay: 2, wood: 0.5, fish: 0.5 },
  autumnHardwoods: { mushroom: 2, wood: 1.5, fur: 1.5 },
  alpine: { metal: 1.5 },
  lavaLands: { flint: 2, stone: 1.5, metal: 1.5, fish: 0.5 },
  glacierFields: { metal: 1.5, wood: 0.5 },
  /** 56, section 10.1: charred timber. TODO(wyatt): [2], [1.5], [1.5], [0.3], [0.3]. */
  nightmareLands: { wood: 2, flint: 1.5, bones: 1.5, mushroom: 0.3, fish: 0.3 },
};

/**
 * Each biome's trail lines: multipliers on the line kinds' weights, applied
 * before the weights are shared out. The rest are as now. TODO(wyatt):
 * first guesses (Claude's call: one more lever that can be cut).
 */
const BIOME_LINE_KINDS: Partial<Record<BiomeId, Partial<Record<LineKind, number>>>> = {
  highDesert: { rough: 2 },
  marshland: { muddy: 2, paved: 2 },
  paintedHills: { steep: 1.5, rough: 1.5 },
  autumnHardwoods: { muddy: 1.5 },
  alpine: { steep: 2 },
  lavaLands: { rough: 2 },
  glacierFields: { steep: 2, rough: 1.5 },
  /** 56, section 10.1. TODO(wyatt): [2], [0.5]. */
  nightmareLands: { rough: 2, muddy: 0.5 },
};

/**
 * A biome's effect (56-custom-black-diamond-and-shop.md, section 10.2):
 * config, not code, so another biome could get one later.
 * - `abundanceDrain`: every scavenge's drain is multiplied by this, before
 *   Eco-conscious, Delicate and the rest.
 * - `abundanceStart`: the bar starts here (the most, on Black Diamond's long
 *   trail; Claude's call).
 * - `dodgeWalls`: Dodge's walls there (section 10.3).
 */
export interface BiomeEffect {
  abundanceDrain?: number;
  abundanceStart?: number;
  dodgeWalls?: 'normal' | 'fire';
}

/** TODO(wyatt): drain ×[2], start [20]. */
const BIOME_EFFECTS: Partial<Record<BiomeId, BiomeEffect>> = {
  nightmareLands: { abundanceDrain: 2, abundanceStart: 20, dodgeWalls: 'fire' },
};

/**
 * A Mystery space (47-opportunities-and-new-challenges.md, section 15.6):
 * on landing, an opportunity this often (else a challenge), at a random tier
 * in this range, whatever the biome. Wyatt's numbers.
 */
const MYSTERY = { tiers: [1, 3] as const, opportunity: 0.5 };

/** How often each special space appears, once a tile is special. TODO(wyatt): first guess. */
const SPECIAL_WEIGHTS: Record<SpecialSpace, number> = {
  opportunity: 20,
  challenge: 15,
  choice: 10,
  trailSign: 10,
  geoCache: 10,
  campsite: 10,
  overlook: 10,
  narrowPath: 8,
  mystery: 7,
  // Extreme challenge spaces (49-tutorial-gallery-and-rewards.md, section 7):
  // rarer than challenge spaces, and none in the first biome's first section.
  // TODO(wyatt): first guess.
  extreme: 4,
};

/** What crossing each kind of line costs on top of its base Appetite. */
const LINE_EXTRA: Record<LineKind, PartialStats> = {
  normal: {},
  paved: {},
  steep: { energy: 1 },
  muddy: { appetite: 1 },
  rough: { morale: 1 },
};

/**
 * An item number from 37-item-tiers.md: a lone number, a range [lo, hi] over
 * Qualities 1–5, or the five values written out (BALANCE.itemNumbers).
 */
export type ItemNumber =
  number | readonly [number, number] | readonly [number, number, number, number, number];

/** An accent part of a general recipe: n resources, any mix of these. */
export interface RecipeAccent {
  n: number;
  ids: readonly ResourceId[];
}

/** The general recipes by type (BALANCE.items.craft.general). */
export interface GeneralRecipes {
  tool: KeyedRecipe;
  clothes: KeyedRecipe;
  food: KeyedRecipe;
  shelter: KeyedRecipe;
  trinket: { different: number; tiers: readonly { accents: readonly RecipeAccent[] }[] };
}

/** A type's key (n of one resource from the list), broad part and accents, by tier. */
export interface KeyedRecipe {
  key: readonly ResourceId[];
  broad: { nodes?: readonly NodeType[]; any?: true };
  tiers: readonly { key: number; broad: number; accents: readonly RecipeAccent[] }[];
}

export const BALANCE = {
  party: {
    size: 4,
  },

  /**
   * Character Keys (49-tutorial-gallery-and-rewards.md, section 3; 55,
   * section 12): the ten starters are open from the start; every other hiker
   * with Skill Trails is Locked until keys open them on that pass.
   *
   * - **Golden keys:** a hiker takes `cost[id]` of them (`fallback` when not
   *   listed); every variant takes `variant` and every Holiday hiker
   *   `holiday`. The number is also the hiker's rarity in packs (1 Common,
   *   2 Rare, 3 Epic, 4 Legendary).
   * - **A prismatic key** opens anyone on its own.
   * - **Prices** in the machine: a golden key for golden caps, a prismatic
   *   key for prismatic caps.
   *
   * TODO(wyatt): the ten open from the start (Claude's reading of 55's "the
   * ten starters"), [2], and the prices [50] and [8]. Kai Common, and Melissa
   * and Loki Rare, are Claude's calls (55, section 12).
   */
  keys: {
    openFromStart: [
      'mom',
      'wyatt',
      'finn',
      'ellie',
      'gdog',
      'grandpaWink',
      'cody',
      'grandpaSherman',
      'pearl',
      'brutus',
    ] as readonly string[],
    cost: {
      duke: 1,
      scarlet: 1,
      hershal: 1,
      sinjon: 1,
      kai: 1,
      coco: 1,
      muffin: 1,
      bossGracie: 3,
      pepper: 4,
      goldie: 4,
    } as Readonly<Record<string, number>>,
    fallback: 2,
    variant: 3,
    holiday: 4,
    price: { gold: { gold: 50 }, prism: { prism: 8 } },
  },

  /**
   * Hiker packs (55-medium-fixes-caps-and-the-shop.md, sections 11 to 13).
   * - **Prices** in the machine (11.2), in golden caps, prismatic caps or either.
   * - **Odds** per card by rarity, in % (13.2); the Lucky Pack's lean rarer.
   * - **A type** (a class, family or difficulty) is offered only with at
   *   least `minType` hikers in the pool (13.3).
   * - Each hiker repeats at most `repeats` times on a pass (13.4); after that
   *   they're complete and leave the packs.
   *
   * TODO(wyatt): every price, the odds [55] [30] [12] [3] and the Lucky
   * Pack's [35] [35] [22] [8], [2] and [3].
   */
  packs: {
    price: {
      randomHiker: { gold: 30 },
      randomClass: { gold: 30 },
      randomFamily: { gold: 30 },
      randomDifficulty: { gold: 30 },
      variant: { gold: 75, prism: 6 },
      mega: { gold: 40 },
      mini: { gold: 45 },
      lucky: { gold: 45 },
      boosterSet: { gold: 55 },
      boosterBox: { gold: 80, prism: 6 },
    },
    odds: { common: 55, rare: 30, epic: 12, legendary: 3 },
    luckyOdds: { common: 35, rare: 35, epic: 22, legendary: 8 },
    minType: 2,
    repeats: 3,
    /**
     * The Choice packs are gone (56-custom-black-diamond-and-shop.md, section
     * 22.2): each unopened one a pass still has is paid back, once.
     * TODO(wyatt): [45] golden caps each.
     */
    choiceRefund: 45,
    /**
     * What a repeat pays as it turns (59-injuries-slots-and-black-diamond.md,
     * section 11), in golden caps, by the hiker's rarity and the repeat (1st,
     * 2nd, 3rd). Cashing it in pays the rest of its full reward (`rewards`).
     * TODO(wyatt): Common [3, 5, 8], Rare [5, 7, 10], Epic [7, 10, 12],
     * Legendary [8, 12, 15].
     */
    turnPay: {
      common: [3, 5, 8],
      rare: [5, 7, 10],
      epic: [7, 10, 12],
      legendary: [8, 12, 15],
    } as Readonly<Record<'common' | 'rare' | 'epic' | 'legendary', readonly number[]>>,
    /**
     * A repeat's full reward (13.4; 59, section 11), by the hiker's rarity,
     * for their 1st, 2nd and 3rd (last) repeat: golden caps (`gold`), golden
     * keys (`keys`) and prismatic caps (`prism`). Cashing a repeat in (or the
     * Mini Pack's, as they turn) comes to this, its turn pay counted. Paid like
     * a hike's caps. TODO(wyatt): every number in the table.
     */
    rewards: {
      common: [{ gold: 10 }, { gold: 15 }, { gold: 25 }],
      rare: [{ gold: 15 }, { gold: 20 }, { keys: 1 }],
      epic: [{ gold: 20 }, { gold: 30 }, { keys: 1, prism: 1 }],
      legendary: [{ gold: 25 }, { keys: 1 }, { keys: 2, prism: 1 }],
    } as Readonly<
      Record<
        'common' | 'rare' | 'epic' | 'legendary',
        readonly { gold?: number; keys?: number; prism?: number }[]
      >
    >,
  },

  /**
   * Card art (55-medium-fixes-caps-and-the-shop.md, section 15.3): a hiker's
   * golden card for golden caps, the prismatic one for prismatic caps only,
   * and the Nightmare card (58-hikers-unlocks-and-crafters.md, section 14) for
   * prismatic caps. Each is bought once the pass has earned it (`unlocks`).
   * The Nightmare card's price is by the furthest step a hike with the hiker
   * earned (59-injuries-slots-and-black-diamond.md, section 12): reaching The
   * Embers, then The Blaze; a summit gives it free. TODO(wyatt): [120], [10];
   * the Nightmare card 20 at The Embers, 10 at The Blaze (Wyatt's).
   */
  cardArt: {
    price: { gold: { gold: 120 }, prism: { prism: 10 } },
    nightmarePrice: { embers: { prism: 20 }, blaze: { prism: 10 } },
    /**
     * The glare sweeps across once every this many seconds (15.1, "now and
     * then"), and the prismatic sheen drifts back and forth over this many.
     * TODO(wyatt): [7], [9].
     */
    glareSec: 7,
    sheenSec: 9,
    /**
     * The Prismatic card, cooler (56-custom-black-diamond-and-shop.md, section
     * 21.1): how long each part drifts or turns (seconds), and the sparkles
     * (how many, and how long each twinkles). TODO(wyatt): paper [6], panel
     * [7], window [5], name band [4], glare every [4], [5] sparkles at [2.4],
     * the medallion's ring [8]. Claude's: the portrait's rainbow drifts [4]
     * and its gleam [3.6], as in the game (21.2).
     */
    prism: {
      paperSec: 6,
      panelSec: 7,
      windowSec: 5,
      bandSec: 4,
      glareSec: 4,
      sparkles: 5,
      sparkleSec: 2.4,
      medalSec: 8,
      tintSec: 4,
      gleamSec: 3.6,
    },
    /**
     * Portraits in the game take the card's look (21.2): Golden's gleam
     * comes every `goldGleamSec`; Prismatic's rainbow drifts over
     * `prismTintSec`, its gleam every `prismGleamSec`, and its sheen at
     * `prismSheen`. No gleam or sheen on a view under `minPx`.
     * TODO(wyatt): [3.2] s; [4] s, [3.6] s, [0.35]; [40] px.
     */
    portrait: {
      goldGleamSec: 3.2,
      prismTintSec: 4,
      prismGleamSec: 3.6,
      prismSheen: 0.35,
      minPx: 40,
    },
    /**
     * The Nightmare card (58-hikers-unlocks-and-crafters.md, section 15): the
     * paper breathes over `breatheSec`; `embers` sparks rise over `emberSec`,
     * staggered; the pixel fire picks one of its reds by heat (`reds`, clear
     * first), a frame every `frameMs`, its bottom row kept at `heat` of the
     * reds' top. The window's fire is `window` cells and `alpha` strong; the
     * paper's, fainter. Each frame the bottom row cools by `flicker` on
     * `flickerChance` of its cells (the mock-up's). In the game the portrait's
     * glow breathes as the paper does.
     * TODO(wyatt): [3.4] s, [7] embers at [3.2] s, [17] reds, every [55] ms;
     * the window [64 × 44] at heat [10], [90%]; the paper [60 × 90] at heat
     * [14], [50%]. Claude's: the flicker [0.15] and [3] (the mock-up's).
     */
    nightmare: {
      breatheSec: 3.4,
      embers: 7,
      emberSec: 3.2,
      frameMs: 55,
      reds: [
        'rgba(0,0,0,0)',
        '#1a0406',
        '#2a0508',
        '#3c070a',
        '#52090c',
        '#6a0b0e',
        '#820e10',
        '#9a1212',
        '#b11714',
        '#c41d15',
        '#d42816',
        '#e03617',
        '#ea4718',
        '#f25a1a',
        '#f76f1f',
        '#fb8526',
        '#fd9a30',
      ] as readonly string[],
      window: { w: 64, h: 44, heat: 10, alpha: 0.9 },
      paper: { w: 60, h: 90, heat: 14, alpha: 0.5 },
      flickerChance: 0.15,
      flicker: 3,
    },
  },

  /**
   * Unlocks (58-hikers-unlocks-and-crafters.md, sections 13 to 17): things in
   * the Trading Post a pass earns before it can buy them (`content/unlocks.ts`
   * says what earns each). Their prices are with the rest (`cardArt.price`,
   * `cosmetics.flags.price`, `cosmetics.devices.price`).
   *
   * - **Tier V wins:** the Nightmare TrailMate takes `tierVWins.goal` Tier
   *   `tierVWins.tier` minigame challenges beaten, across hikes.
   * - **Black Diamond's areas in an older record** (59-injuries-slots-and-
   *   black-diamond.md, section 12): a Past Hike from before areas were kept
   *   works its area out from rows climbed, The Embers from `areaRows[0]`
   *   and The Blaze from `areaRows[1]`.
   * - **Starters in packs** (14): the ten open from the start come out of
   *   packs as this rarity (always repeats).
   * - **The covers you earn** (62-posters-covers-and-colors.md, section
   *   4.3): Golden at `covers.summits` summits, Nightmare at
   *   `covers.blackDiamondSummits` Black Diamond summits (Prismatic is every
   *   biome: no number), from Past Hikes that aren't Custom.
   * TODO(wyatt): 20 Tier V wins (Wyatt's); areas from rows [8] and [15];
   * starters [Common]; the covers' [10] summits and [3] Black Diamond summits.
   */
  unlocks: {
    tierVWins: { tier: 5, goal: 20 },
    areaRows: [8, 15] as readonly number[],
    starterRarity: 'common' as 'common' | 'rare' | 'epic' | 'legendary',
    covers: { summits: 10, blackDiamondSummits: 3 },
  },

  /**
   * Codes from Settings (76-daily-paths-geocache-and-gallery.md, section 10):
   * the golden caps each gives. SYLLABUS and XMAS once a pass, ROSEBUD every
   * time. Wyatt's numbers.
   */
  codes: { syllabus: 20, xmas: 200, rosebud: 50 },

  /**
   * Cosmetics (55-medium-fixes-caps-and-the-shop.md, sections 16–19): each
   * look's price, by id, in golden or prismatic caps. Owned ones (the
   * defaults) have none. Each category's branch keeps its own numbers here.
   * TODO(wyatt): every price.
   */
  cosmetics: {
    /** Flags (18.1); a flag drops onto a beaten tile in `dropSec` at `mapPx` per art pixel (18.2). */
    flags: {
      price: {
        trailPass: { gold: 40 },
        pine: { gold: 60 },
        jollyRoger: { gold: 60 },
        checkered: { gold: 60 },
        sunrise: { gold: 60 },
        mountain: { gold: 60 },
        bearPaw: { gold: 60 },
        rainbow: { prism: 5 },
        // The new flags (56-custom-black-diamond-and-shop.md, section 20).
        // TODO(wyatt): [60] golden each; Fiery, Tie Dye and Icy [4] prismatic.
        cherries: { gold: 60 },
        pride: { gold: 60 },
        sunflower: { gold: 60 },
        moonAndStars: { gold: 60 },
        clover: { gold: 60 },
        snowflake: { gold: 60 },
        heart: { gold: 60 },
        smiley: { gold: 60 },
        campfire: { gold: 60 },
        fish: { gold: 60 },
        american: { gold: 60 },
        canadian: { gold: 60 },
        swiss: { gold: 60 },
        german: { gold: 60 },
        mexican: { gold: 60 },
        fiery: { prism: 4 },
        tieDye: { prism: 4 },
        icy: { prism: 4 },
        // The flags you unlock (58-hikers-unlocks-and-crafters.md, section 16).
        // TODO(wyatt): Golden [150] golden; Diamond [6], Black Diamond [8] and Prismatic [10] prismatic.
        goldenFlag: { gold: 150 },
        diamondFlag: { prism: 6 },
        blackDiamondFlag: { prism: 8 },
        // 59-injuries-slots-and-black-diamond.md, section 13.
        // TODO(wyatt): Double Black Diamond [10], Nightmare Conqueror [12] prismatic.
        doubleBlackDiamondFlag: { prism: 10 },
        nightmareConquerorFlag: { prism: 12 },
        prismaticFlag: { prism: 10 },
      },
      /** TODO(wyatt): [0.3] s. */
      dropSec: 0.3,
      mapPx: 4,
    },

    /** Crafting table skins (19). */
    tables: {
      price: { stump: { gold: 80 }, rangerSteel: { gold: 100 }, futuristic: { gold: 150 } },
    },

    /**
     * Player colors (56-custom-black-diamond-and-shop.md, section 19.1): the
     * solids in golden caps, every animated one in prismatic caps. The four
     * spots' own colors (orange, blue, yellow, purple) are owned.
     * TODO(wyatt): solids [40] golden; animated [4] prismatic, Trippy [5],
     * Gold [6], Holographic [7], Prismatic [8]. The eight gems (58, section
     * 18): [6] prismatic each (Claude's call, like Gold).
     */
    colors: {
      price: {
        lightBlue: { gold: 40 },
        pink: { gold: 40 },
        red: { gold: 40 },
        green: { gold: 40 },
        mint: { gold: 40 },
        teal: { gold: 40 },
        lime: { gold: 40 },
        coral: { gold: 40 },
        lavender: { gold: 40 },
        navy: { gold: 40 },
        brown: { gold: 40 },
        white: { gold: 40 },
        charcoal: { gold: 40 },
        // 59-injuries-slots-and-black-diamond.md, section 14. TODO(wyatt): [40] golden each.
        cherry: { gold: 40 },
        cobalt: { gold: 40 },
        kelly: { gold: 40 },
        hotPink: { gold: 40 },
        tangerine: { gold: 40 },
        sunflower: { gold: 40 },
        violet: { gold: 40 },
        aqua: { gold: 40 },
        fiery: { prism: 4 },
        frost: { prism: 4 },
        galaxy: { prism: 4 },
        toxic: { prism: 4 },
        lavaLamp: { prism: 4 },
        electric: { prism: 4 },
        neon: { prism: 4 },
        ocean: { prism: 4 },
        aurora: { prism: 4 },
        // The weather colors (59, section 14). TODO(wyatt): [4] prismatic each.
        rain: { prism: 4 },
        // 62-posters-covers-and-colors.md, section 5.2. TODO(wyatt): [4] prismatic.
        thunderstorm: { prism: 4 },
        heatWave: { prism: 4 },
        snow: { prism: 4 },
        wind: { prism: 4 },
        trippy: { prism: 5 },
        diamond: { prism: 6 },
        emerald: { prism: 6 },
        ruby: { prism: 6 },
        sapphire: { prism: 6 },
        amethyst: { prism: 6 },
        topaz: { prism: 6 },
        opal: { prism: 6 },
        onyx: { prism: 6 },
        gold: { prism: 6 },
        holo: { prism: 7 },
        prismatic: { prism: 8 },
      },
      /**
       * Each animated color's loop, in seconds (19.1): Trippy's `spin` and
       * `hues`. TODO(wyatt): Fiery [0.7], Frost [2.8], Toxic [1.8], Lava Lamp
       * [5], Neon [2.2], Ocean [1.6], Aurora [5], Trippy [1.6] and [2.4], Gold
       * [2.6], Holographic [3], Prismatic [3]. Galaxy's and Electric's aren't
       * given: Claude's [6] and [0.5], as the preview's. The gems (58, section
       * 18): a gleam every [2.8] s (`gem`, and Opal's `opal`); Opal's hues
       * turn every [5] s (`opalHues`). The weather colors (59-injuries-slots-
       * and-black-diamond.md, section 14), as the preview's. TODO(wyatt): Snow
       * [2.4], Wind [0.9]. Dec 11's (62-posters-covers-and-colors.md, section
       * 5.4): Rain [0.62] and its clouds [9] (`rainClouds`); Thunderstorm
       * [0.5], its clouds [12] (`thunderClouds`) and a bolt every [5.5]
       * (`thunderBolt`); Heat Wave [1.6], its haze [1.3] (`heatwaveHaze`) and
       * its glare [7] (`heatwaveGlare`). On the Party Color flag, the bolt
       * brightens every pixel for `flagBoltFrames` frames. TODO(wyatt): [2].
       */
      loopSec: {
        fiery: 0.7,
        frost: 2.8,
        galaxy: 6,
        toxic: 1.8,
        lavaLamp: 5,
        electric: 0.5,
        neon: 2.2,
        ocean: 1.6,
        aurora: 5,
        rain: 0.62,
        rainClouds: 9,
        thunderstorm: 0.5,
        thunderClouds: 12,
        thunderBolt: 5.5,
        heatwave: 1.6,
        heatwaveHaze: 1.3,
        heatwaveGlare: 7,
        snow: 2.4,
        wind: 0.9,
        trippy: 1.6,
        trippyHues: 2.4,
        gem: 2.8,
        opal: 2.8,
        opalHues: 5,
        gold: 2.6,
        holo: 3,
        prism: 3,
      },
      flagBoltFrames: 2,
      /**
       * The shine on the gems, Gold, Holographic and Prismatic (19.1; 58,
       * section 18): a glint round a ring, `sparkles` four-point stars
       * twinkling round it, a gleam across a bar or tag; no sparkles on a
       * token under `minPx`.
       * TODO(wyatt): glint [2.4] s a lap, [4] sparkles at [2.2] s, gleam every
       * [2.6] s, none under [40] px.
       */
      shine: { glintSec: 2.4, sparkles: 4, sparkleSec: 2.2, gleamSec: 2.6, minPx: 40 },
    },

    /**
     * Token rings are gone (56, section 19.2): a pass that bought one gets
     * what it paid back, once. TODO(wyatt): as paid: Trail Rope [40], Pine
     * Wreath [60], Campfire [60] golden, Aurora [5] prismatic.
     */
    ringRefund: {
      trailRope: { gold: 40 },
      pineWreath: { gold: 60 },
      campfire: { gold: 60 },
      aurora: { prism: 5 },
    } as Readonly<Record<string, { gold?: number; prism?: number }>>,

    /**
     * Device colors (16.1); Trail Green is owned. Prismatic, Golden and
     * Nightmare are unlocked first (58-hikers-unlocks-and-crafters.md,
     * section 17): Golden's gleam sweeps across every `goldenGleamSec`, and
     * Nightmare's red glow breathes over `nightmareBreatheSec`.
     * TODO(wyatt): Golden [150] golden, Nightmare [10] prismatic; the gleam
     * [2.6] s and the breath [3.4] s.
     */
    devices: {
      price: {
        safetyOrange: { gold: 60 },
        glacier: { gold: 60 },
        midnight: { gold: 60 },
        prismatic: { prism: 6 },
        golden: { gold: 150 },
        nightmare: { prism: 10 },
      },
      goldenGleamSec: 2.6,
      nightmareBreatheSec: 3.4,
    },

    /**
     * Pass covers (16.1); today's is the default. The nine that move
     * (62-posters-covers-and-colors.md, section 4.1) come after Sunset;
     * Golden, Prismatic and Nightmare are earned first (4.3).
     * TODO(wyatt): the six [4] prismatic each; Golden [150] golden,
     * Prismatic [10] and Nightmare [12] prismatic.
     */
    covers: {
      price: {
        rangerStripes: { gold: 80 },
        topoMap: { gold: 80 },
        nightSky: { gold: 100 },
        sunset: { prism: 5 },
        aurora: { prism: 4 },
        galaxy: { prism: 4 },
        ocean: { prism: 4 },
        campfire: { prism: 4 },
        snowfall: { prism: 4 },
        lavaLamp: { prism: 4 },
        golden: { gold: 150 },
        prismatic: { prism: 10 },
        nightmare: { prism: 12 },
      },
    },
  },

  /**
   * Golden and prismatic caps (55-medium-fixes-caps-and-the-shop.md, section
   * 9): what a finished hike pays its pass at the end board. They aren't the
   * hike's caps. Wyatt's pace: about one golden key for an A on Medium, and
   * 2 to 2.5 packs for a P.
   * - **A summit:** the level's base (by length) × the grade's multiplier,
   *   rounded. Hard is always full.
   * - **Abandoned:** the base × `abandoned.share` × the share of the trail
   *   climbed, rounded, at least `abandoned.min`.
   * - **Black Diamond:** `goldPerRow` golden caps a row climbed; `prismEach`
   *   prismatic cap for every `prismEvery` rows, + `summit` for a summit and
   *   + `newBest` for a new best.
   * - **The welcome gift:** a pass made from now on starts with this many.
   * - **The flight** to the wallet chip: each cap flies `seconds`, `gap`
   *   apart, up to `caps` golden and `prismCaps` prismatic ones. The strip
   *   shows `stripAfter` after the overall stamps; the caps leave at `flyAfter`.
   * TODO(wyatt): every number: bases [25]/[38], [40]/[60], [80]; grades F
   * [0.4], D [0.6], C [0.8], A [1.25], A+ [1.5], P [1.75], P+ [2]; abandoned
   * [0.5], at least [1]; Black Diamond [3] a row, [1] per [5] rows, +[3], +[1];
   * the welcome gift [60]; the flight [0.8] s. Claude's: the welcome's
   * [8] s on the menu, the caps [0.08] s apart, the strip's and flight's timing.
   */
  goldenCaps: {
    base: {
      easy: { normal: 25, full: 38 },
      medium: { normal: 40, full: 60 },
      hard: { normal: 80, full: 80 },
    } as Readonly<Record<'easy' | 'medium' | 'hard', Readonly<Record<'normal' | 'full', number>>>>,
    grade: { F: 0.4, D: 0.6, C: 0.8, B: 1, A: 1.25, 'A+': 1.5, P: 1.75, 'P+': 2 } as Readonly<
      Record<string, number>
    >,
    abandoned: { share: 0.5, min: 1 },
    blackDiamond: { goldPerRow: 3, prismEvery: 5, prismEach: 1, summit: 3, newBest: 1 },
    welcome: 60,
    /** The menu says the welcome gift this long. */
    welcomeSec: 8,
    flight: { seconds: 0.8, gap: 0.08, caps: 10, prismCaps: 4, stripAfter: 0.5, flyAfter: 0.9 },
  },

  /**
   * Custom mode (56-custom-black-diamond-and-shop.md, Part A): a Standard
   * hike with its rules set by hand. Every number is a first guess:
   * TODO(wyatt) on each.
   */
  custom: {
    /** Presets a pass keeps (section 6). TODO(wyatt): [6]. */
    presetsMax: 6,
    /** A preset's name: 1 to this many characters (section 6). */
    presetNameMax: 16,
    /** Challenge tiles that must stay on in Minigames; opportunities don't count (3.1). TODO(wyatt): [8]. */
    minGamesOn: 8,
    /** Items of each type that must stay on (3.2). TODO(wyatt): [3]. */
    minItemsOn: 3,
    /** Skill points a starting level gives, to spend before the first step (2.3, 12). TODO(wyatt): [2]. */
    pointsPerLevel: 2,
    /**
     * The hardness (section 4): each dial's value becomes points on the
     * levels' scale (Easy 0, Medium 1, Hard 2, Black Diamond 3), with straight
     * lines between the marks and beyond the ends; the hardness is their
     * weighted average, then the small changes, kept between `min` and `max`.
     * TODO(wyatt): every weight, mark and change: weights challenges [3], tier
     * [3], injuries [2], nights [2], Storm [1.5], Luck [1], rare finds [1],
     * packing [1], prices [0.5]; III → IV → V [3], Always V [3.5]; +[0.4] an
     * Appetite a phase, +[0.15] the Merchant now and then, −[0.1] an
     * opportunity, −[0.1] a starting level, +[0.15] a Nightmare Lands biome;
     * "about" a level within [0.25]. The injuries' marks are the limits' own
     * from before Easy and Medium came down one (82-woods-monster-citro-tub-
     * and-fixes.md, section 7), so those two scored 0.18 and 1.17. What an
     * injury brings stats back up to (95, section 1) makes Easy 0.08 and
     * Hard 2.02.
     */
    hardness: {
      weights: {
        challenges: 3,
        tier: 3,
        injuries: 2,
        nights: 2,
        storm: 1.5,
        luck: 1,
        rarity: 1,
        prices: 0.5,
        packing: 1,
      },
      /** Each dial's marks: [value, points]. */
      points: {
        challenges: [
          [0.4, 0],
          [0.5, 1],
          [0.7, 2],
          [1, 3],
        ] as Marks,
        tierOffset: [
          [-1, 0],
          [0, 1],
          [1, 2],
          [2, 2.6],
        ] as Marks,
        /** A fixed tier list's points: III → IV → V, and Always V. */
        tierFixed: [
          { tiers: [3, 4, 5], points: 3 },
          { tiers: [5], points: 3.5 },
        ],
        injuries: [
          [1, 3],
          [2, 2],
          [3, 1],
          [4, 0],
        ] as Marks,
        nights: [
          [0.5, -0.5],
          [0.7, 0],
          [1, 1],
          [1.2, 2],
          [1.5, 2.6],
        ] as Marks,
        /** Every night (Black Diamond's). */
        nightsEvery: 3,
        storm: { off: 0.5, lastBiome: 2, everyBiome: 2.6, everyBiomeFast: 3 },
        luck: [
          [-1, 3],
          [0, 1.5],
          [1, 0],
        ] as Marks,
        rarity: [
          [0.8, 3],
          [0.9, 2],
          [1, 1],
          [1.2, 0],
        ] as Marks,
        prices: [
          [0.9, 0],
          [1, 1.5],
          [1.15, 3],
        ] as Marks,
        /** The packing machine's extra items. */
        packingAdd: [
          [0, 1.5],
          [1, 0],
          [2, -1],
        ] as Marks,
        /** The packing machine's most. */
        packingMax: [
          [2, 3.5],
          [3, 3],
        ] as Marks,
      },
      /**
       * A day's Appetite drain counts as this share of a phase's (59, section
       * 18: Custom's `1 a day`). TODO(wyatt): [1/3].
       */
      appetiteDayShare: 1 / 3,
      changes: {
        /** Each Appetite lost each phase. */
        appetite: 0.4,
        /** The Merchant only now and then. */
        merchantNowAndThen: 0.15,
        /** Each extra opportunity a biome. */
        opportunity: -0.1,
        /** Each level the party starts at. */
        startLevel: -0.1,
        /** Each Nightmare Lands biome. */
        nightmareBiome: 0.15,
        /** What an injury brings stats back up to (95, section 1). TODO(wyatt): 7 −[0.1], 5 +[0.1]. */
        injuryRaiseTo: [
          [5, 0.1],
          [6, 0],
          [7, -0.1],
        ] as Marks,
        /** Practices a challenge (94, section 2.4). TODO(wyatt): none +[0.1], 1 +[0.05], no limit −[0.05]. */
        practices: [
          [0, 0.1],
          [1, 0.05],
          [3, 0],
        ] as Marks,
        practicesNoLimit: -0.05,
      },
      min: -1,
      max: 3.5,
      /** "About" a level: within this of it. */
      about: 0.25,
    },
    /**
     * Golden caps (section 5): (caps a biome at the hardness) × biomes ×
     * (tiles a biome ÷ `tilesBase`, kept within `tilesFactor`) × the grade's
     * multiplier × `share` × the twists' and helpers' multiplier.
     * TODO(wyatt): a biome −1 [5], 0 [12.5], 1 [20], 2 [26.7], 3 [32], 3.5
     * [34.5]; tiles ÷ 7 between [0.6] and [1.3]; Custom's share × [0.5].
     */
    caps: {
      perBiome: [
        [-1, 5],
        [0, 12.5],
        [1, 20],
        [2, 26.7],
        [3, 32],
        [3.5, 34.5],
      ] as Marks,
      tilesBase: 7,
      tilesFactor: { min: 0.6, max: 1.3 },
      share: 0.5,
    },
    /**
     * The twists' multipliers on the golden caps, by step (2.6). TODO(wyatt):
     * Random Mode ×[1.15]; Smog ×[1.1], Perma Smog ×[1.2]; Energy Drain
     * ×[1.1] / ×[1.2]; Quality Control ×[1.1], Garbage Mode ×[1.2]; Burned
     * Woods ×[1.1] / ×[1.2]; Heavy Packs ×[1.05] / ×[1.1]; Fragile Gear
     * ×[1.05] / ×[1.1]; Closed Shops ×[1.1]; One Life ×[1.15]; No Tending
     * ×[1.05]; Speed Hike ×[1.1].
     */
    twists: {
      randomMode: [1.15],
      smog: [1.1, 1.2],
      energyDrain: [1.1, 1.2],
      qualityControl: [1.1, 1.2],
      burnedWoods: [1.1, 1.2],
      heavyPacks: [1.05, 1.1],
      fragileGear: [1.05, 1.1],
      closedShops: [1.1],
      oneLife: [1.15],
      noTending: [1.05],
      speedHike: [1.1],
    } as Readonly<Record<string, readonly number[]>>,
    /**
     * The helpers' multipliers (2.6). TODO(wyatt): Perfection Tracker ×[0.85];
     * No Night Events ×[0.7]; All Crafting Revealed ×[0.85]; Better Crafting
     * Luck ×[0.85]; Map Revealed ×[0.75]; Extra Heart ×[0.8]; Slower
     * Minigames ×[0.7]; Bigger Packs ×[0.85].
     */
    helpers: {
      perfectionTracker: 0.85,
      noNightEvents: 0.7,
      allCraftingRevealed: 0.85,
      betterCraftingLuck: 0.85,
      mapRevealed: 0.75,
      extraHeart: 0.8,
      slowerMinigames: 0.7,
      biggerPacks: 0.85,
    } as Readonly<Record<string, number>>,
    /** The multiplier is kept between these (2.6). TODO(wyatt): [0.25] and [3]. */
    multiplier: { min: 0.25, max: 3 },
    /**
     * What each twist and helper does, by step (9.7). TODO(wyatt): Energy
     * Drain [1] / [2] a phase; Quality Control −[2] (at least [1]), Garbage
     * Mode Quality [1]; Burned Woods × [2] / × [3]; Heavy Packs −[1] / −[2]
     * slots, a bag at least [1]; Fragile Gear × [2] / × [3]; Speed Hike by day
     * [1.5] × the middle rows; Better Crafting Luck: a tier higher [35] %,
     * trinkets [30/35/25/10] %; Extra Heart +[1]; Slower Minigames at [0.8];
     * Bigger Packs +[2] slots.
     */
    effects: {
      energyDrain: [1, 2],
      qualityDrop: 2,
      garbageQuality: 1,
      burnedDrain: [2, 3],
      heavySlots: [1, 2],
      bagMin: 1,
      fragileWear: [2, 3],
      speedDaysPerRow: 1.5,
      betterCrafting: { higher: 0.35, trinketTierOdds: [0.3, 0.35, 0.25, 0.1] },
      extraHeart: 1,
      slowerClock: 0.8,
      biggerSlots: 2,
    },
  },

  /**
   * The Team Builder (49-tutorial-gallery-and-rewards.md, section 4.4): the
   * pre-made lineups, in order Balanced, Explorers, Campers, Thrill-seekers.
   * Claude's picks; the six starters can fill each one. TODO(wyatt): change any.
   */
  teamBuilder: {
    premade: [
      ['leader', 'scavenger', 'crafter', 'packer'],
      ['scout', 'leader', 'follower', 'packer'],
      ['chef', 'scavenger', 'smith', 'moneymaker'],
      ['challenger', 'entertainer', 'controller', 'leader'],
    ] as readonly (readonly ClassId[])[],
  },

  /** A Mystery space's roll (47, section 15.6). */
  mystery: MYSTERY,

  stats: {
    min: 0,
    max: 10,
    /** Stats start full and drop. */
    start: { energy: 10, appetite: 10, morale: 10 },
  },

  /** Threshold states apply at or below these values. */
  thresholds: {
    hungry: 5, // Appetite
    famished: 2, // Appetite
    fatigued: 6, // Energy
    exhausted: 3, // Energy
  },

  /**
   * What Fatigued and Hungry do (42-phase-12e.md, section 13). Fatigued: the
   * scavenge deal greys [2] cards and the crafting deal [6], what's left to
   * craft is [1] Quality lower, and Tend raises Abundance by [1]. Hungry:
   * −[1] Luck. TODO(wyatt): first guesses.
   */
  thresholdEffects: {
    fatigued: { scavengeGreyed: 2, craftGreyed: 6, craftQuality: 1, tendAbundance: 1 },
    hungry: { luck: 1 },
  },

  injuries: {
    /** Stats that give an injury when they hit 0 (Wyatt, Nov 5: not Morale, which stops at 0). */
    fromStats: ['energy', 'appetite'] as StatName[],
    /**
     * Black Diamond's party injuries (59-injuries-slots-and-black-diamond.md,
     * section 3): the party's slots, and how many each new area (or Endless
     * loop) empties. The level knob is `partyInjuries` in config/difficulty.ts.
     * TODO(wyatt): [3] slots, [1] back each area.
     */
    party: { slots: 3, backEachArea: 1 },
    /**
     * The injury flash (59, section 1). TODO(wyatt): the spec's [bracketed]
     * numbers, and Claude's own (marked).
     */
    flash: {
      /** The red edge comes in over this long, then fades over this long (s): [0.15], [0.8]. */
      glowInSec: 0.15,
      glowOutSec: 0.8,
      /** Passing out: the screen dims for [1] s, this dark (Claude's: 0.22). */
      dimSec: 1,
      dim: 0.22,
      /** The icon's red circle [54] px across; the name line in Alfa Slab at [27] px. */
      iconPx: 54,
      namePx: 27,
      /** The strip drops in over [0.2] s; with several, each [0.15] s after the last. */
      dropSec: 0.2,
      staggerSec: 0.15,
      /** The icon thumps to [1.15]×, tipping [8]°; the strip shakes [3] px once. */
      thumpScale: 1.15,
      thumpDeg: 8,
      shakePx: 3,
      /** Several strips stack [10] px apart. */
      gapPx: 10,
      /** A strip stays [1.8] s (passing out or knocked out: [2.6] s), then slides back up. */
      holdSec: 1.8,
      outHoldSec: 2.6,
      /**
       * Claude's: it slides back up over 0.3 s; the first strip's top (stage
       * px, the mock-up's); and it starts once the trail has been free 0.15 s.
       */
      upSec: 0.3,
      topPx: 92,
      settleSec: 0.15,
    },
    /** The hurt sounds (59, sections 1 and 2): the voice [0.05] s after the crack, the old sting [0.3] s after that. TODO(wyatt). */
    sounds: { voiceDelaySec: 0.05, stingDelaySec: 0.3 },
    /**
     * The party injuries' plate (59, section 3): the chip flies [0.7] s from
     * the party frame to its slot. Claude's (TODO(wyatt)): the gold tag's and
     * the +1's time (s), the full plate's pulse (s), and where the plate sits
     * (stage px; the mock-up's, right of the day strip).
     */
    plate: { flySec: 0.7, tagSec: 2.2, healSec: 1.8, pulseSec: 1.8, left: 908, top: 16 },
  },

  /** Items (docs/design/03-items.md). */
  items: {
    /**
     * The catalogues (42-phase-12e.md, section 12): Keep trinkets of Tier [II]
     * that let the carrier craft a type one tier higher, at Quality [2] or
     * less for that extra tier (Claude's call). TODO(wyatt).
     */
    catalogue: { tier: 2, quality: 2 },
    /**
     * Magic Dust and Magic Hammer (53-dec-7, section 20): Keep trinkets whose
     * Mana drops 1 a craft, not a day. Dust: Tier [III], Mana [3], and the
     * Quality it adds at its own Quality 1–5 (never past 5). Hammer: Tier
     * [IV], Mana [2], and the tiers it adds (never past IV: crafting never
     * makes a V). TODO(wyatt): every number; Mana only per craft (Wyatt
     * bracketed "and after every day").
     */
    magicDust: {
      tier: 3,
      mana: 3,
      quality: [1, 1, 2, 2, 3] as readonly [number, number, number, number, number],
    },
    magicHammer: { tier: 4, mana: 2, tiers: 1 },
    /**
     * Quality rolls: the odds of Quality 1–5 (Wyatt, Nov 7). Each point of the
     * crafter's Luck moves `luckStep` points from Quality 1–2 to 4–5, half from
     * each (Luck +2: 5/15/40/25/15).
     */
    quality: { odds: [10, 20, 40, 20, 10] as readonly number[], luckStep: 5 },
    /**
     * A found item's tier is rolled on the biome's shop weights (station.tierWeights),
     * then one tier higher this often (37-item-tiers.md, section 2). TODO(wyatt): [10%].
     */
    findHigher: 0.1,
    /** The highest tier a find can be: item tiers stop at IV (80, section 4). */
    maxFoundTier: 4,
    /** Equipped clothes lose this much durability at each camp step. */
    campWear: 1,
    /**
     * Clothing durability in days, by tier I–IV, at Quality 1–5 (37-item-tiers.md,
     * section 2). TODO(wyatt): I [4/5/5/5/6], II [5/7/7/7/9], III [7/8/8/8/10],
     * IV [8/10/10/10/12].
     */
    durability: {
      1: [4, 5, 5, 5, 6],
      2: [5, 7, 7, 7, 9],
      3: [7, 8, 8, 8, 10],
      4: [8, 10, 10, 10, 12],
    } as Record<number, readonly [number, number, number, number, number]>,
    /**
     * Mana (37-item-tiers.md, section 5): days a trinket that works while
     * carried lasts, by tier, at Quality 1–5. It drops 1 at each day's camp
     * step. TODO(wyatt): I [3/4/4/4/5], II [4/5/5/5/7], III [6/7/7/7/9], IV [8/10/10/10/12].
     */
    mana: {
      1: [3, 4, 4, 4, 5],
      2: [4, 5, 5, 5, 7],
      3: [6, 7, 7, 7, 9],
      4: [8, 10, 10, 10, 12],
    } as Record<number, readonly [number, number, number, number, number]>,
    /**
     * Shelters (37-item-tiers.md, section 6): how many times each can be set
     * up, and the Energy a night's sleep under it gives, at Quality 1–5.
     * Within a tier, fewer setups means more Energy (Wyatt). Sleeping without
     * a shelter gives sleep.energy (0). TODO(wyatt): every number.
     */
    shelters: {
      hammock: { setups: [2, 3, 3, 4, 4], energy: [1, 1, 1, 2, 2] },
      tent: { setups: [1, 2, 2, 2, 3], energy: [1, 2, 2, 3, 3] },
      cabin: { setups: [1, 1, 1, 2, 3], energy: [3, 4, 4, 4, 5] },
      tailgate: { setups: [1, 2, 2, 3, 4], energy: [2, 2, 3, 3, 4] },
      yurt: { setups: [2, 3, 4, 5, 5], energy: [1, 2, 2, 2, 3] },
      hostel: { setups: [2, 3, 4, 4, 5], energy: [2, 3, 3, 3, 4] },
      lodge: { setups: [3, 3, 4, 5, 6], energy: [2, 3, 3, 3, 4] },
      medicTent: { setups: [2, 2, 3, 3, 4], energy: [3, 4, 4, 4, 5] },
      rv: { setups: [2, 3, 5, 5, 6], energy: [4, 5, 5, 5, 6] },
      treeHouse: { setups: [2, 3, 5, 5, 6], energy: [3, 4, 4, 4, 5] },
    } as Record<
      string,
      {
        setups: readonly [number, number, number, number, number];
        energy: readonly [number, number, number, number, number];
      }
    >,
    /**
     * The Resource Pack (37-item-tiers.md, section 7): it rolls every node this
     * often instead of one, and counts as this many entries in the Tier I deals
     * and finds. TODO(wyatt): [10%].
     */
    resourcePack: { everyNode: 0.1, entries: 2 },
    /**
     * The Diploma's XP: a share of the XP between the hiker's level and the
     * next, rolled. TODO(wyatt): the doc's first guess, 60–100% of a level.
     */
    diplomaXp: { min: 0.6, max: 1 },
    /** The Associate's Degree's XP, the same way (37-item-tiers.md). TODO(wyatt): [[20–40%]] of a level. */
    associatesDegreeXp: { min: 0.2, max: 0.4 },
    /** The Postcard's extra XP at each checkpoint and each challenge passed. TODO(wyatt): first guess. */
    postcardXp: { checkpoint: 5, challenge: 1 },
    /** The Textbook's extra XP for every scavenge and craft. */
    textbookXp: 1,
    /** Phase 10.7 trinkets; Mana since Phase 12c (items.mana). TODO(wyatt): first guesses. */
    fieldNotebook: { xpPercent: 100 },
    meritBadge: { xp: 3 },
    /** A Planter can't add a node to a tile that already has this many. */
    maxNodes: 3,
    /** Hiking Crocs and Work Boots' free move: Appetite off it, and durability it takes. */
    freeMove: { discount: 1, wear: 1 },
    /** Jeans: scavenging costs this much less Energy (29-core-loop.md, section 1). */
    jeansEnergy: 1,
    /** Shelters' own effects (37-item-tiers.md, section 6). */
    shelter: {
      /** RV: every connected tile counts as sheltered, sleeping at this much Energy. TODO(wyatt): [3]. */
      rvNeighborEnergy: 3,
      /** Tailgate: food crafted on its tile gets this many more flips in the 3×3 deal. */
      tailgateFlips: 1,
      /** Hostel: more Energy with 2 or more hikers on the tile, and again with all 4. */
      hostel: { company: 2, companyEnergy: 1, everyone: 4, everyoneEnergy: 1 },
      /** Yurt: extra cards when scavenging there. */
      yurtCards: 1,
      /** Medic Tent: injuries healed, once per hiker in each biome. */
      medicInjuries: 1,
      /** Lodge: Quality added to tools and clothes crafted there (up to 5). */
      craftQuality: 1,
    },
    /** Crafting (03-items.md, "Crafting"; Wyatt, Nov 7 and Nov 13). */
    craft: {
      /**
       * Crafting costs this much Energy, paid when it happens, a workbench
       * visit too (29-core-loop.md, section 1; Wyatt: "for now"). TODO(wyatt): [1].
       */
      energy: 1,
      /** Every hiker crafts only Tier I until a workbench or a Skill Trail step raises it (Wyatt). */
      startTier: 1,
      /** Crafting stops at Tier IV, as item tiers do (37-item-tiers.md, section 2). */
      maxTier: 4,
      /**
       * A general recipe's deal (37-item-tiers.md, section 4): this many cards
       * face down in a 3×3 grid; the hiker flips `flips`, then keeps 1 of them.
       * Anything that "draws another card" gives 1 more flip, up to `maxFlips`.
       * TODO(wyatt): [3] flips.
       */
      deal: { cards: 9, flips: 3, maxFlips: 9 },
      /** Each card is a tier higher this often (never a V). TODO(wyatt): [10%]. */
      higher: 0.1,
      /**
       * Learning the next tier by crafting (58-hikers-unlocks-and-crafters.md,
       * section 12.2): this many items of a type crafted at a tier on this hike
       * teach the hiker that type a tier higher, never above `maxTier`.
       * TODO(wyatt): [5].
       */
      learnAfter: 5,
      /**
       * Trinkets (44-phase-12g.md, section 7.3): one recipe, and each card in
       * the deal rolls its own tier, I to IV, whatever the crafter's tier.
       * TODO(wyatt): [55%], [30%], [12%], [3%].
       */
      trinketTierOdds: [0.55, 0.3, 0.12, 0.03],
      /**
       * A blueprint's size (37-item-tiers.md, section 4): tools and clothes take
       * this many resources at Tiers I–IV, "any" making up the rest. TODO(wyatt): [6/7/9/11].
       */
      blueprintSize: { 1: 6, 2: 7, 3: 9, 4: 11 } as Record<number, number>,
      /**
       * The general recipes for Tiers I–IV (37-item-tiers.md, section 4): each
       * tier keeps the type's key (2 or 3 of one resource from the list) and
       * broad part (any mix), and adds accent resources (any mix of the ones
       * named). Food and drinks share one. Trinkets take 5 different random
       * resources plus their accents. TODO(wyatt): every accent count, and the
       * key and broad counts from Tier II up.
       */
      general: {
        tool: {
          key: ['metal', 'wood'],
          broad: { nodes: ['mountain', 'forest'] },
          tiers: [
            { key: 2, broad: 3, accents: [] },
            { key: 2, broad: 4, accents: [{ n: 1, ids: ['flint', 'oil'] }] },
            { key: 3, broad: 4, accents: [{ n: 2, ids: ['flint', 'oil'] }] },
            {
              key: 3,
              broad: 4,
              accents: [
                { n: 2, ids: ['flint', 'oil'] },
                { n: 2, ids: ['shell'] },
              ],
            },
          ],
        },
        clothes: {
          key: ['fur', 'moss'],
          broad: { nodes: ['wildlife', 'forest'] },
          tiers: [
            { key: 2, broad: 3, accents: [] },
            { key: 2, broad: 4, accents: [{ n: 1, ids: ['seaweed', 'grass'] }] },
            { key: 3, broad: 4, accents: [{ n: 2, ids: ['seaweed', 'grass'] }] },
            {
              key: 3,
              broad: 4,
              accents: [
                { n: 2, ids: ['seaweed', 'grass'] },
                { n: 2, ids: ['oil'] },
              ],
            },
          ],
        },
        food: {
          key: ['fish', 'meat', 'mushroom'],
          broad: { nodes: ['forest', 'river'] },
          tiers: [
            { key: 2, broad: 2, accents: [] },
            { key: 2, broad: 3, accents: [{ n: 1, ids: ['salt'] }] },
            { key: 3, broad: 3, accents: [{ n: 2, ids: ['salt'] }] },
            {
              key: 3,
              broad: 3,
              accents: [
                { n: 2, ids: ['salt'] },
                { n: 2, ids: ['grass'] },
              ],
            },
          ],
        },
        shelter: {
          key: ['wood', 'stone'],
          broad: { any: true },
          tiers: [
            { key: 3, broad: 2, accents: [] },
            { key: 3, broad: 3, accents: [{ n: 1, ids: ['clay'] }] },
            { key: 4, broad: 3, accents: [{ n: 2, ids: ['clay'] }] },
            {
              key: 4,
              broad: 3,
              accents: [
                { n: 2, ids: ['clay'] },
                { n: 2, ids: ['metal'] },
              ],
            },
          ],
        },
        trinket: {
          /** Different random resources, a new set after every trinket. */
          different: 5,
          /** One recipe (44-phase-12g.md, section 7.3): the Tier II–IV ones went. */
          tiers: [{ accents: [] }],
        },
      } as GeneralRecipes,
      /** TODO(wyatt): Dogs craft with this Luck for Quality (first guess). */
      dogLuck: -1,
      /**
       * Abandoned Ranger Station: "a random tool, clothing item or blueprint".
       * TODO(wyatt): a blueprint a third of the time (first guess).
       */
      blueprintFind: 1 / 3,
      /**
       * Teaching a blueprint costs the teacher this much Morale, by its tier
       * (37-item-tiers.md, section 2; a V can't be taught). TODO(wyatt): [3/4/6/8].
       */
      teachMorale: { 1: 3, 2: 4, 3: 6, 4: 8 } as Record<number, number>,
    },
    /** Wallet: added to every caps gain, for good. */
    walletCaps: 1,
    /** Serums: added to a stat's maximum, for good. */
    serumMax: 1,
    /**
     * The phone apps (48-hikers-games-and-gallery.md, section 5). Amazin' brings
     * 3 items (the spec's); the rest are Claude's guesses. TODO(wyatt).
     */
    phoneApps: {
      /** Amazin': how many items arrive. */
      amazinItems: 3,
      /**
       * A delivery's tier, by the app's Quality 1–5: weights for Tiers I–IV.
       * TODO(wyatt): Claude's guess.
       */
      tierOdds: {
        1: [50, 35, 15, 0],
        2: [40, 35, 20, 5],
        3: [30, 35, 25, 10],
        4: [20, 35, 30, 15],
        5: [10, 30, 35, 25],
      } as Record<number, readonly number[]>,
      /** A delivery's Quality is rolled with this much Luck, by the app's Quality. TODO(wyatt): Claude's guess. */
      qualityLuck: { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4 } as Record<number, number>,
      /** Uber Treats: the food's lowest tier and Quality (the spec's "at least 2 each"). */
      uberTreatsMin: 2,
      /** Pinteresting: Lucky too from this Quality (the spec's "Quality 4+"). */
      pinterestingLucky: 4,
    },
    /** Sleepy Socks also work at the start of a phase with at least this much Energy. */
    sleepySocksEnergy: 7,
    /**
     * TODO(wyatt): the Energy for each extra card a Sack keeps (29-core-loop.md,
     * section 1: [0]); the scavenge's cost is paid once.
     */
    sackEnergy: 0,
  },

  /** The medical items (Phase 7). */
  medical: {
    /** Bandages: injuries cured (and Bleeding: Wyatt, Nov 7). */
    bandagesInjuries: 1,
    /** Medkit: injuries cured, plus every negative condition. */
    medkitInjuries: 1,
  },

  /**
   * Phase 12c's item numbers (37-item-tiers.md, section 9): every number the
   * doc writes in [brackets], a first guess. A pair [lo, hi] is a range over
   * Qualities 1–5, read the doc's way (section 5: [2, 4] is 2/3/3/3/4); five
   * numbers are used as written; a lone number is the same at every Quality.
   * Ranges marked "each" are rolled fresh for every bite or use ("[[1–4]]").
   * Costs and bad chances run the other way: Quality 5 pays the low end
   * (Claude's reading, as today: a better item costs less).
   * TODO(wyatt): every number in this section.
   */
  itemNumbers: {
    // ── Tools ──
    clothingPatch: { durability: [1, 3] },
    crutches: { days: [2, 4] },
    fertilizer: { abundance: [1, 5] },
    fireKindling: { morale: [1, 3] },
    /** Fishing Rod, Pickaxe, Shears and Woodcutting Axe. */
    /**
     * The four gathering tools' sure card (82, section 6): 1 at the Qualities
     * where it's a pair or better, and 1 where it's a Choice ×2 (Wyatt: 4 and 5).
     */
    nodeTools: { pair: [1, 1, 1, 0, 0], choice: [0, 0, 0, 1, 1] },
    resourcePack: { resources: [3, 5] },
    sack: { cards: [1, 2] },
    stuffedAnimal: { morale: [1, 3] },
    trowel: { cards: [1, 2] },
    bearSpray: { nights: [1, 3] },
    clothesIron: { durability: [1, 2] },
    helloKittyBandaid: { morale: [1, 3] },
    industrialFertilizer: { luck: [1, 2] },
    swissArmyKnife: { mult: [2, 4] },
    treasureMap: { luck: [1, 3], phases: [1, 3] },
    ukulele: { morale: [1, 2] },
    karaokeMachine: { uses: [1, 1, 2, 2, 3], morale: [2, 4] },
    superFertilizer: { uses: [1, 1, 1, 1, 2] },
    survivalKit: { to: [6, 7, 7, 7, 8] },
    wheelbarrow: { cards: [1, 2] },
    star: { phases: [1, 2] },
    // ── Clothes ──
    birkenstocks: { pct: [60, 90] },
    /** Cat, Dog, Sleepy, Soup and Speedy Socks (chances raised: Wyatt). */
    socks: { pct: [50, 80] },
    fannyPack: { resources: [1, 5] },
    /** A cost: Quality 5 loses the least. */
    hikingStick: { cost: [1, 3] },
    plainShirt: { extra: [1, 3] },
    /** Claude's idea: raised like the socks. */
    snackPack: { pct: [30, 50] },
    backpack: { items: [1, 3] },
    engineeringVest: { durability: [1, 2] },
    flannel: { cards: [1, 2] },
    glasses: { rerolls: [1, 2] },
    heavyJacket: { pct: [20, 35] },
    pajamas: { energy: [1, 2] },
    cozySweater: { morale: [1, 2] },
    discoHarness: { pct: [40, 60] },
    fancyAttire: { caps: [1, 2] },
    /** A cost: Quality 5 loses the least. */
    pufferJacket: { cost: [1, 3] },
    thinkingCap: { xp: [1, 2] },
    vrHeadset: { xp: [1, 2] },
    /** A cost: Quality 5 loses the least. */
    harness: { cost: [3, 5] },
    // ── Food and drinks ──
    costcoSample: { bites: [1, 3], keep: 45 },
    dogFood: { dogs: 3, others: 2 },
    /**
     * The food audit (54-difficulty-storm-and-food.md, section 1, Wyatt's
     * approved table): bites are [low–high] by Quality. TODO(wyatt).
     */
    khachapuri: { appetite: 3, bites: [1, 3] },
    pelmeni: { bites: [3, 5] },
    trailMix: { bites: [2, 4] },
    caprisun: { energy: 1, appetite: 1, bites: [1, 3] },
    coffee: { energy: 2, bites: [1, 2] },
    /** Energy rolled each sip; Nauseous for 1 day (as Stinky Feet Popcorn's). */
    creekWater: { energyEach: [1, 4], nauseous: 30 },
    /** Energy now, then this much less at the start of the next phase. */
    lacroix: { energy: 3, after: 1 },
    waterBottle: { bites: [3, 5] },
    butterfinger: { appetite: [1, 3], lucky: [1, 2], bites: [1, 3] },
    dillRolls: { full: [1, 2], bites: [2, 4] },
    fishAndChips: { appetite: [2, 4] },
    jerky: { bites: [2, 4] },
    /** Appetite rolled each bite; the chance and the phases are bad, so Quality 5 gets the low end. */
    mysteryMeat: { appetiteEach: [2, 10], pct: [40, 60], phases: [1, 3] },
    popcorn: { bites: [3, 5] },
    sevenUp: { energy: [1, 3], bites: [1, 2] },
    citroDrink: { phases: [1, 2], bites: [1, 2] },
    hotCocoa: { energy: [1, 3], morale: 1, bites: [1, 3] },
    /**
     * Energized or Buzzed: "50/50, better odds at higher Quality" (Wyatt). The
     * good one's chance at Quality 1–5; Quality 1 food loses its good extra.
     */
    pinaColada: { energy: [1, 4], good: [0, 40, 50, 60, 70], bites: [1, 3] },
    /** Lucky or Unlucky, the same way as the Piña Colada. */
    wine: { energy: [1, 4], good: [0, 40, 50, 60, 70], bites: [1, 3] },
    meatballSoup: { appetite: [2, 4], bites: [1, 3] },
    oldSpaghettiFactory: { appetite: [2, 5], bites: [2, 4] },
    /** Appetite each slice (Claude's call in 54: fixed at 2). */
    pumpkinPie: { appetite: 2, bites: [2, 4] },
    smokedSalmon: { appetite: [2, 5], bites: [1, 3] },
    /** Energy each sip (Claude's call in 54: [2–4]); Energized's stacks, for 1 day. */
    energyDrink: { energy: [2, 4], stacks: 2, bites: [1, 2] },
    thermos: { energy: 2, bites: [2, 4] },
    /** Both rolled each sip. */
    venteCoffeeMisto: { energyEach: [1, 10], moraleEach: [1, 10] },
    cheeseSouffle: { appetite: [6, 10] },
    dinTaiFung: { bites: [4, 6] },
    rotisserieChicken: { bites: [2, 4] },
    punchBowl: { energy: [1, 6], morale: [1, 4], bites: [1, 3] },
    // ── Trinkets ──
    fitbit: { xp: 1 },
    /** Skill points, rolled when it's used. */
    youtubeTutorial: { pointsEach: [1, 5] },
  } as Readonly<Record<string, Readonly<Record<string, ItemNumber>>>>,

  /**
   * The run: one section per slot, each a biome picked from its slot when the
   * hike starts (43-phase-12f.md, section 4). The last checkpoint is the
   * summit. Keeping the Meadow and the Boreal Forest in their pools is
   * Claude's call.
   */
  run: {
    slots: [
      ['meadow', 'oregonCoast', 'highDesert', 'lakeCountry'],
      ['borealForest', 'marshland', 'paintedHills', 'autumnHardwoods'],
      ['alpine', 'lavaLands', 'glacierFields'],
    ] as readonly (readonly BiomeId[])[],
    /** Each option's chance in its slot (missing: 1). TODO(wyatt): all [1]. */
    slotWeights: {} as Partial<Record<BiomeId, number>>,
    /**
     * How long a run should take, in minutes of play (29-core-loop.md,
     * section 9; Wyatt: "Easy about 30–45 minutes, Medium about an hour").
     * The debug panel shows it next to the run clock. At normal length only
     * (54, section 3.1); full length, Hard and Black Diamond have none yet.
     * TODO(wyatt): [30–45], [55–65].
     */
    targetMinutes: { easy: [30, 45], medium: [55, 65] } as Partial<
      Record<DifficultyId, readonly [number, number]>
    >,
    /**
     * The run clock counts time while the page is in view, in steps of this
     * many seconds; a longer gap (the computer asleep) counts as this much at
     * most. My guesses.
     */
    clock: { tickSec: 1, gapSec: 2 },
  },
  /**
   * Checkpoints and ranger stations (Phase 9; docs/design/06-ranger-stations.md).
   * Every station follows the same rules: a theme only changes what's for sale.
   */
  station: {
    /** XP for each hiker reaching a checkpoint (the XP table). */
    checkInXp: 10,
    /**
     * Item cards: 6 at the first station, 1 more at each later one, at most 10
     * (STATION_ITEMS_BASE, _STEP and _MAX in the Nov 13 update).
     */
    items: { base: 6, step: 1, max: 10 },
    /** TODO(wyatt): the first item slots come from the theme's focus; the rest can be anything. */
    focusSlots: 4,
    /** TODO(wyatt): each item slot's chance to be a trinket instead (every shop can sell them). */
    trinketChance: 0.08,
    /** TODO(wyatt): featured items, and a theme's favored trinkets, are this many times as likely. */
    featuredWeight: 3,
    /**
     * Item tiers by biome (the section the station ends), as weights: the
     * challenge table on Normal, so a biome's items match its challenges.
     * Finds use them too (37-item-tiers.md, section 2). TODO(wyatt): Meadow
     * I [75] II [25]; Boreal Forest II [75] III [25]; Alpine III [75] IV [25].
     */
    tierWeights: [
      { 1: 75, 2: 25 },
      { 2: 75, 3: 25 },
      { 3: 75, 4: 25 },
    ] as Record<number, number>[],
    /**
     * Every shop item's Quality (Luck doesn't change it): 3 to 5 only, the
     * plain curve's top three rescaled (51-past-hikes-pop-up-shops-and-trail-signs.md,
     * section 5). Stations, Merchants, the Trader, Thrifty's free item, Rocco's
     * face-down goods and the Boutique all roll it. TODO(wyatt): [0, 0, 57, 29, 14].
     */
    qualityOdds: [0, 0, 57, 29, 14] as readonly number[],
    /**
     * Items above the biome's tier (its main tier + 1, at most Tier IV): at
     * least this many at a station (focus slots first, then anything) and
     * among a pop-up's items (51, section 5). TODO(wyatt): station [3], pop-up [2].
     */
    aboveTier: { station: 3, popup: 2 },
    /**
     * Blueprints for sale, from the theme's pool; kept for good.
     * TODO(wyatt): [6] (44-phase-12g.md, section 9.2; was 3).
     */
    blueprints: 6,
    /** Free blueprints at the Workbench for this visit, kept only by crafting there (Wyatt, Nov 13). */
    tempBlueprints: 3,
    /**
     * TODO(wyatt): resource bundles, each a different resource, 3 of it, and
     * their price. [6] bundles (44-phase-12g.md, section 9.2; was 2).
     */
    bundles: 6,
    bundleSize: 3,
    bundlePrice: 4,
    /** TODO(wyatt): Rocco's Random Resale: each of its bundles' chance to be a resource pack. */
    packChance: 0.5,
    /**
     * An item's price: its tier's price × its Quality's multiplier, to the
     * nearest cap. TODO(wyatt): [4 / 6 / 9 / 14].
     */
    tierPrice: { 1: 4, 2: 6, 3: 9, 4: 14 } as Record<number, number>,
    /** TODO(wyatt): Quality 1–5 (shelters and trinkets too, since Phase 12c). */
    qualityPrice: [0.5, 0.75, 1, 1.25, 1.5] as readonly number[],
    /** A blueprint costs this × its item's Quality 3 price. */
    blueprintPrice: 1.5,
    /**
     * The market, rolled each visit: this many resources sell for ×2 and this
     * many others for ×½; the rest at the normal price.
     */
    market: { high: 4, low: 4, highMult: 2, lowMult: 0.5 },
    /**
     * TODO(wyatt): a resource's normal sell price (the doc doesn't say). With
     * ×½, two sell together for 1 cap.
     */
    resourcePrice: 1,
    /** Selling an item: this share of its new price, times what's left; at least 1 cap. */
    sellShare: 0.5,
    /**
     * Shared specials: 1 random per visit. The Cement Mixer and the Taxi
     * Service went in Phase 12f (43-phase-12f.md, section 9), and the Scout
     * Report left the shop in Phase 12g (44-phase-12g.md, section 9.2): What's
     * ahead covers what's coming. Its code stays; to bring it back, put
     * `scoutReport: 6` here.
     */
    specials: {} as Record<string, number>,
    /** Scout Report: the cards on this many tiles of the next biome are shown. */
    scoutTiles: 3,
    /** At the station everyone crafts this many tiers above their own (Wyatt, Nov 13). */
    workbenchTiers: 1,
    /**
     * The Workbench's 3×3 deal gives this many more flips, on top of every
     * other bonus, up to the 9 cards (Wyatt, Dec 6; 50, section 5).
     * TODO(wyatt): 2 is a first guess.
     */
    workbenchFlips: 2,
    /**
     * The Merchant's pop-up (51-past-hikes-pop-up-shops-and-trail-signs.md,
     * sections 2.3 and 2.4): one per biome, a ranger's own version.
     * - It stays `stayDays` (the day it opens and the next ones), packs up,
     *   is gone `goneDays`, then pops up on another tile with another ranger.
     * - It opens at least `minSteps` from the party, if a tile allows.
     * - Its cards: `items` from the ranger's focus, then `extras` blueprint
     *   or bundle, by `extraKinds`.
     * TODO(wyatt): [3] days, [1] day, [2] steps, [3] items and [1] extra.
     */
    popup: {
      stayDays: 3,
      goneDays: 1,
      minSteps: 2,
      items: 3,
      extras: 1,
      extraKinds: { blueprint: 1, bundle: 1 } as Record<'blueprint' | 'bundle', number>,
      /**
       * New stock for caps (53-dec-7, section 7): NEW STOCK rolls every card
       * again for `all`; a tag's ↻ rolls that one for `one`. Neither is
       * limited (the caps are the limit). TODO(wyatt): [3] and [1].
       */
      restock: { all: 3, one: 1 },
    },
    /** A Traveling Trader's items are this many tiers above the biome's (Wyatt, Nov 14), at most `traderMaxTier`. */
    traderTierAbove: 1,
    traderMaxTier: 4,
    /** The Traveling Trader's trades, each made once (51, section 3.2). TODO(wyatt): [3]. */
    traderTrades: 3,
  },
  /**
   * Carrying a passed-out hiker (Wyatt, Nov 7: pick up, then carry).
   * TODO(wyatt): anyone can carry anyone; Cats pay the extra too.
   * TODO(wyatt): the Carrier Pack (an item still to place) could make it free.
   */
  carry: {
    /** The carrier's extra Appetite on each move. */
    appetite: 1,
  },

  /** Passing out (01-design-doc.md, "Passing out, abandoning, rejoining"). */
  passOut: {
    /**
     * Nights a passed-out hiker can be left alone before they abandon the hike.
     * TODO(wyatt): it starts full every time they pass out, and drops at each camp
     * step with no active hiker on their tile, the night they pass out included.
     */
    countdownNights: 2,
  },

  lines: {
    /** Appetite to cross each kind of line (a normal line is the 1-Appetite move). */
    baseAppetite: { normal: 1, paved: 0, steep: 1, muddy: 1, rough: 1 } as Record<LineKind, number>,
    /**
     * Extra cost to cross. Every hiker who crosses pays their own extra, even
     * when brought along by Move All (Wyatt, Nov 3).
     */
    extra: LINE_EXTRA,
  },

  night: {
    /** Each hiker who moves at night pays this much extra Appetite. */
    moveExtraAppetite: 1,
    /** A night without sleep costs this much Energy. */
    noSleepEnergy: 2,
    /**
     * Each hiker who scavenges at night pays this much extra Energy
     * (29-core-loop.md, section 1: work costs Energy). TODO(wyatt): [1].
     */
    scavengeExtraEnergy: 1,
  },

  /**
   * Night events (05-nights-and-weather.md). Every number here is the doc's
   * first guess. TODO(wyatt): tune.
   */
  nightEvents: {
    /** Tier odds by biome (sectionIndex 0, 1, 2): Tier 1, 2, 3. */
    tierOdds: [
      [0.7, 0.25, 0.05],
      [0.45, 0.4, 0.15],
      [0.25, 0.45, 0.3],
    ] as readonly (readonly [number, number, number])[],
    /** Each exposed hiker's chance to be hit. */
    chance: {
      base: 0.3,
      /** Alone on their tile. */
      alone: 1.5,
      /** For each other hiker on the tile. */
      perOther: 0.75,
      /** Low Morale adds points: +10 at Morale 5 or less, +20 at 2 or less. */
      lowMorale: [
        { atMost: 2, add: 0.2 },
        { atMost: 5, add: 0.1 },
      ] as readonly { atMost: number; add: number }[],
    },
    /**
     * The X and Y ranges in the outcomes. Each hiker hit rolls their own.
     * TODO(wyatt): night numbers are rolled flat; should Luck skew them, as it does a challenge's?
     */
    ranges: {
      swapResources: [1, 5],
      stealCaps: [1, 3],
      stealResources: [1, 3],
      loseMorale: [1, 2],
      loseXp: [1, 3],
      loseEnergy: [1, 3],
      loseAppetite: [1, 3],
      allFood: [1, 2],
      stealItems: [1, 2],
      allClothes: [2, 3],
      bigLoss: [2, 3],
      everyStat: [1, 2],
      bleedingPhases: [2, 3],
      conditionDays: [1, 2],
    } as Record<string, readonly [number, number]>,
    /** The night conditions that last a set time: Wet, Unlucky or Clumsy (Tier 1) last a day. */
    tier1ConditionDays: 1,
    /**
     * Tier 3's Frozen and Soaked: the doc gives no time.
     * TODO(wyatt): a first guess of Frozen for 1 phase and Soaked for 1 day.
     */
    frozenPhases: 1,
    soakedDays: 1,
    /** Tier 2's injury: only for a hiker alone with this much Energy or Appetite or less. */
    tier2Injury: { energyOrAppetiteAtMost: 4 },
    /** Tier 3's injuries: on a tile with this many hikers or fewer. */
    tier3Injury: { energyOrAppetiteAtMost: 6, moraleAtMost: 5, maxOnTile: 2 },
  },

  moveAll: {
    /**
     * The mover pays their own crossing (the line's base Appetite) plus this
     * much for each hiker brought along: bringing 3 on a normal line = 4.
     * TODO(wyatt): on a paved line the mover's own crossing is free, but the
     * per-hiker cost still applies. Is that right?
     */
    perHikerAppetite: 1,
  },

  scavenge: {
    /** Scavenging costs this much Energy (29-core-loop.md, section 1: work costs Energy). TODO(wyatt): [1]. */
    energy: 1,
    /** Cards dealt, before family, trait and Abundance changes ("draw 3, pick 1"). */
    cards: 3,
    /**
     * Rarity odds in percent at set Luck values. Luck in between is
     * interpolated per point; Luck beyond the ends is clamped to them.
     */
    rarityByLuck: [
      // TODO(wyatt): first guess. Common 85%, the rest at 60% of their Luck 0 odds.
      {
        luck: -5,
        odds: { common: 85, uncommon: 9, rare: 3.6, veryRare: 1.5, legendary: 0.6, mythic: 0.3 },
      },
      // Wyatt, Nov 4.
      {
        luck: 0,
        odds: { common: 75, uncommon: 15, rare: 6, veryRare: 2.5, legendary: 1, mythic: 0.5 },
      },
      {
        luck: 5,
        odds: { common: 50, uncommon: 25, rare: 14, veryRare: 7, legendary: 3, mythic: 1 },
      },
    ] as { luck: number; odds: Record<Rarity, number> }[],
    /**
     * How likely each card type is within its rarity (1 when not listed).
     * TODO(wyatt): all equally likely to start. The item cards (Nov 14 update)
     * share their rarity with the random finds of the same type: [1] each.
     */
    typeWeights: {
      toolCard: 1,
      foodCard: 1,
      clothesCard: 1,
      shelterCard: 1,
      trinketCard: 1,
    } as Partial<Record<ScavengeCardType, number>>,
    /** A Cap node on the tile makes Acorn caps cards this many times likelier. TODO(wyatt): first guess. */
    capNodeCapsWeight: 4,
    /** From a Bounty node, cards that give 2 or more resources are this many times likelier. TODO(wyatt): first guess. */
    bountyMultipleWeight: 2,
    /** Acorn caps cards give this many caps, each amount equally likely. TODO(wyatt): first guess. */
    caps: { min: 1, max: 3 },
    /** Choice item cards offer this many items to pick from (fewer if fewer exist). */
    choiceItemOptions: 5,
  },

  /** Challenges, opportunities and Trials (docs/design/04-challenges.md). */
  challenges: {
    // What each plain tile holds is decided when the section is made, by the
    // difficulty (src/config/difficulty.ts, Phase 10.6). Trials are switched off.
    /**
     * A challenge one tier above its own has its ranges scaled by this
     * (Wyatt, Nov 5: ×1.5). Backwards ranges (Dangerous Current) shrink.
     */
    tierScale: 1.5,
    /**
     * The punishments (24-challenges-reset.md, section 2), by tier: X for
     * Energy, Appetite, random resources and a category, and Y phases of
     * Bleeding. Tiers IV and V
     * scale Tier III's by tierScale.
     * TODO(wyatt): X [1–2], [2–3], [3–4]; Y [2], [2–3], [3].
     */
    /**
     * The biome's pool (25-challenges-on-the-map.md, section 1): challenge
     * tiles ÷ this many, rounded up, at least and at most this many cards;
     * cost cards are this share of it in the 1st, 2nd and 3rd biome (Claude's
     * idea). TODO(wyatt): [2.5], [3], [7].
     */
    /**
     * The biome's pool (44-phase-12g.md, section 10): challenge tiles ÷
     * [1.6], rounded up, at least [5] and at most [10] cards; a card on at
     * most [2] tiles (3 only when nothing else fits). TODO(wyatt).
     */
    pool: {
      tilesPerCard: 1.6,
      min: 5,
      max: 10,
      maxTiles: 2,
      /**
       * The cost cards' share of each biome's pool: 0 now that every
       * challenge is a minigame (29-core-loop.md, section 6). It was [40%,
       * 30%, 25%]; kept for when cost cards come back.
       */
      costShare: [0, 0, 0] as readonly number[],
    },
    /**
     * The Trail Infoboard (25-challenges-on-the-map.md, section 2): posters
     * pinned face up at the start (or a third of the pool, rounded down, if
     * more), and the tip boxes' prices in caps. TODO(wyatt): [2], [1], [3].
     */
    infoboard: { startUp: 2, pinCaps: 1, findCaps: 3 },
    punish: {
      x: { 1: [1, 2], 2: [2, 3], 3: [3, 4] },
      bleeding: { 1: [2, 2], 2: [2, 3], 3: [3, 3] },
    } as {
      readonly x: Readonly<Record<1 | 2 | 3, readonly [number, number]>>;
      readonly bleeding: Readonly<Record<1 | 2 | 3, readonly [number, number]>>;
    },
    /**
     * The shortfall penalty (47-opportunities-and-new-challenges.md, section
     * 1.2; replaces the backup rule): a punishment takes what the hiker has,
     * and if it couldn't take all of it, the hiker also gets the challenge's
     * tier penalty, once per challenge. The penalty's Energy keeps the Energy
     * floor. Wyatt's table; Bleeding's [2] phases are Claude's.
     */
    shortfall: {
      1: { energy: 4 },
      2: { energy: 4, bleedingPhases: 2 },
      3: { injuries: 1 },
      4: { injuries: 1, energy: 4 },
      5: { injuries: 2 },
    } as Readonly<
      Record<1 | 2 | 3 | 4 | 5, { energy?: number; bleedingPhases?: number; injuries?: number }>
    >,
    /**
     * A Fall (47, section 2): a random one of these conditions, for the
     * challenge's tier's length. Wyatt's list and lengths.
     */
    fall: {
      conditions: ['buzzed', 'clumsy', 'dejected', 'sluggish', 'brainFog'] as const,
      length: {
        1: [1, 'phases'],
        2: [2, 'phases'],
        3: [1, 'days'],
        4: [2, 'days'],
        5: [3, 'days'],
      } as Readonly<Record<1 | 2 | 3 | 4 | 5, readonly [number, 'phases' | 'days']>>,
    },
    /**
     * The December 4 cards' own numbers (47-opportunities-and-new-challenges.md,
     * section 8): Beekout's Allergies, in days; the Burning the lava gives on
     * Floor Is Lava, by tier. TODO(wyatt): [1 day], and [2 / 2 / 3 / 3 / 4].
     */
    dec4: {
      beekoutAllergyDays: 1,
      lavaBurning: { 1: 2, 2: 2, 3: 3, 4: 3, 5: 4 } as Readonly<Record<1 | 2 | 3 | 4 | 5, number>>,
    },
    /**
     * The ten new games' cards (48-hikers-games-and-gallery.md, section 9.11).
     * Ember Watch's Burning, from the game text's "1–2". TODO(wyatt).
     */
    dec5: {
      emberBurning: [1, 2] as readonly [number, number],
    },
    /**
     * Which tier a challenge gets (15-challenge-tiers.md, Nov 25): each
     * challenge rolls its tier from its biome's table (Biome 1, 2, 3) when
     * it's placed, as [tier, weight] pairs. Normal is used at every level,
     * with the level's offset on top and Black Diamond always Tier V
     * (54-difficulty-storm-and-food.md, section 2; `difficulty.ts`). The
     * `nightmare` and `hard` tables are unused now, kept as written; Random
     * tiers and Boss Rush are written down for later and not used yet (Boss
     * Rush: every challenge a Dodge fight, its tiers climbing from I to V by
     * the end). TODO(wyatt): every percentage is a first guess.
     */
    tierTables: {
      normal: [
        [
          [1, 80],
          [2, 20],
        ],
        [
          [2, 75],
          [3, 25],
        ],
        [
          [3, 75],
          [4, 25],
        ],
      ],
      // Unused (54, section 2): Black Diamond is always Tier V.
      nightmare: [
        [
          [3, 80],
          [4, 20],
        ],
        [
          [4, 75],
          [5, 25],
        ],
        [
          [5, 75],
          [4, 25],
        ],
      ],
      // Unused (54, section 2): Hard is Normal plus one tier.
      hard: [
        [
          [1, 80],
          [2, 20],
        ],
        [
          [2, 75],
          [3, 25],
        ],
        [
          [3, 65],
          [4, 25],
          [5, 10],
        ],
      ],
      // Later: every tier equally likely, in every biome.
      random: [0, 1, 2].map(() => [1, 2, 3, 4, 5].map((t) => [t, 20])),
    } as Readonly<
      Record<
        'normal' | 'nightmare' | 'hard' | 'random',
        readonly (readonly (readonly [number, number])[])[]
      >
    >,
    /**
     * How strongly Luck skews X and Y toward the party's good end: the roll
     * is u^(2^(Luck × this)), so Luck +2 makes the good end about twice as
     * likely as the bad end. TODO(wyatt): first guess.
     */
    luckSkew: 0.5,
    /** At most this many Trials at once. */
    maxTrials: 2,
    /** How likely each card is to be picked (1 when not listed). TODO(wyatt): all equal to start. */
    weights: {} as Record<string, number>,
    /** XP for passing a challenge: this × the trail tier (the XP table). */
    passXpPerTier: 2,
    /**
     * Special spaces that never get a card when a hiker lands on them.
     * TODO(wyatt): do Trail Sign, Geocache, Campsite, Overlook, Narrow Path and
     * Mystery tiles also have a challenge? For now every tile does, except the
     * trailhead and the checkpoint.
     */
    noCardOn: [] as readonly SpecialSpace[],
  },

  /**
   * Reward crates after a passed challenge space (49-tutorial-gallery-and-rewards.md,
   * section 6). They replaced the old reward (an item, Lucky or double XP).
   */
  rewards: {
    crates: {
      /** Crates for one passing hiker (Wyatt). */
      base: 3,
      /** One more for each more hiker who passed (Wyatt). */
      perExtraHiker: 1,
      /** An extreme space's extra crate (Wyatt). */
      extremeBonus: 1,
      /** How likely each label is; repeats are allowed. TODO(wyatt): Claude's guess. */
      labelWeights: { resources: 25, energy: 20, appetite: 20, morale: 15, item: 20 },
      /**
       * What a crate holds, by the challenge's shown tier: [low, high] of one
       * resource, Energy, Appetite or Morale, and the item's tier. A Tier I
       * challenge counts as Tier II. Tier II is Wyatt's.
       * TODO(wyatt): Tiers III to V are first guesses, going up from Tier II.
       */
      amounts: {
        2: { resources: [3, 4], energy: [2, 3], appetite: [2, 3], morale: [3, 4], item: 2 },
        3: { resources: [4, 5], energy: [3, 4], appetite: [3, 4], morale: [4, 5], item: 3 },
        4: { resources: [5, 6], energy: [4, 5], appetite: [4, 5], morale: [5, 6], item: 4 },
        5: { resources: [6, 8], energy: [5, 6], appetite: [5, 6], morale: [6, 8], item: 5 },
      } as Readonly<
        Record<
          2 | 3 | 4 | 5,
          {
            resources: readonly [number, number];
            energy: readonly [number, number];
            appetite: readonly [number, number];
            morale: readonly [number, number];
            item: number;
          }
        >
      >,
      /** An item's Quality: one of these, evenly (Wyatt: 4 or 5); from an extreme space, `extreme`. */
      itemQuality: [4, 5] as const,
      extremeQuality: 5 as const,
      /** No item above this tier: item tiers stop at IV (80, section 4). */
      itemTierCap: 4,
    },
    /**
     * The Geocache (76-daily-paths-geocache-and-gallery.md, section 3): capsules
     * for the hikers on its tile, one each in party order. Items take the
     * crates' Quality (`itemQuality`) and stay within their cap (`itemTierCap`).
     * TODO(wyatt): every number here is a first guess from the spec: the
     * count [45, 30, 17, 8], the types [30, 25, 30, 15], the tier shifts by
     * hikers on the tile, and the phone's [0.62] scale and [14] px names.
     */
    geoCache: {
      /** How many capsules: 1, 2, 3 or 4, by these weights. */
      countWeights: [45, 30, 17, 8] as const,
      /** Each capsule's type. No shelters (Claude's call). */
      typeWeights: { tool: 30, clothes: 25, food: 30, trinket: 15 },
      /**
       * Each capsule's tier: the tile's plus one of `shifts`, weighted by the
       * row for the hikers on the tile (1, 2, 3, then 4 or more). Fewer
       * hikers, better finds (Wyatt's rule); a 0 never rolls.
       */
      tierShift: {
        shifts: [-1, 0, 1, 2] as const,
        rows: [
          [0, 0, 40, 60],
          [0, 30, 50, 20],
          [0, 55, 40, 5],
          [20, 65, 15, 0],
        ] as const,
      },
      /** The window on the phone stage: the capsules' scale, and names at least this big. */
      phone: { scale: 0.62, namePx: 14 },
    },
  },

  /**
   * Extreme challenge spaces (49-tutorial-gallery-and-rewards.md, section 7):
   * at least `minTiers` above the biome's tier, then each chance in turn adds
   * one more (the next only if the last hit), up to `cap`.
   */
  extreme: {
    minTiers: 2,
    /** TODO(wyatt): first guesses. */
    moreChances: [0.25, 0.1] as const,
    cap: 5,
    /** Dark crimson. TODO(wyatt): Claude's pick. */
    color: '#6E0F1A',
  },

  /**
   * The Woods Monster (53-dec-7-fixes-games-and-dodge-weather.md, section 17;
   * 84-woods-monster-entrance-gift-and-song.md): when a hiker lands on a tile
   * whose card nobody has seen, he may be waiting instead. With Abundance at
   * `challengeUpTo` or below he takes a challenge (Dodge's boss, one tier
   * higher); from `gift.from` up he takes an opportunity and gives the party
   * a gift. The level scales the challenge's chance (`woodsMonsterMultiplier`).
   */
  woodsMonster: {
    /** TODO(wyatt): a challenge: [4%] by day and [12%] at night… */
    chance: { day: 0.04, night: 0.12 },
    /** …times this with Abundance at `lowUpTo` or below, and with none. TODO(wyatt): [×1.5], [×2.5]. */
    byAbundance: { lowUpTo: 5, low: 1.5, empty: 2.5 },
    /** The most Abundance he takes a challenge at: where each biome starts (Claude's call). */
    challengeUpTo: 15,
    /** His gift: from this Abundance, rising evenly to the top of the bar. TODO(wyatt): [3%] to [12%]. */
    gift: { from: 16, chance: [0.03, 0.12] as const },
    /** Days before he can come again, either version, counted from the day he came. TODO(wyatt): [3]. */
    restDays: 3,
    /** Tiers he plays above the card he took (never above Tier V). */
    tierUp: 1,
    /** How long his Dodge is, times Dodge's length: with no Abundance, and at `challengeUpTo`. TODO(wyatt): [×1.5], [×1]. */
    clock: { atEmpty: 1.5, atTop: 1.0 },
    /**
     * Abundance becomes his clock (84, section 3.2), in seconds from the
     * static clearing: the bar drops in, its empty part glows, flies into the
     * time meter, the meter fills, and the count-in starts. TODO(wyatt): the
     * mock-up's times.
     */
    clockIntro: {
      drop: [0.45, 0.75] as const,
      glow: [1.0, 1.7] as const,
      fly: [1.9, 2.6] as const,
      fill: [2.5, 3.0] as const,
      endSec: 3.2,
    },
    /** The Abundance each hiker who fails his Dodge gives back. */
    perFail: 4,
    /**
     * The burst into nature, back on the trail (84, section 3.3): after
     * `startSec`, each hiker who failed bursts `everySec` after the last. The
     * bits fly out for `outSec` and to the Abundance bar in `flySec`; the
     * hiker forms again from `backSec` over `formSec`. TODO(wyatt): [0.6] is
     * the spec's; the rest are Claude's guesses.
     */
    burst: {
      startSec: 0.5,
      everySec: 0.6,
      outSec: 0.4,
      flySec: 0.6,
      backSec: 1.1,
      formSec: 0.5,
      bits: 22,
      bitsLighter: 10,
    },
    /** What his tomes hold (84, section 4.2). TODO(wyatt): [3] days, these five, Tier IV, every weight [1]. */
    gifts: {
      conditionDays: 3,
      conditions: ['inspired', 'lucky', 'happy', 'refreshed', 'full'] as const,
      itemTier: 4 as const,
      weights: { appetite: 1, energy: 1, morale: 1, heal: 1, condition: 1, item: 1 },
    },
  },

  /** Opportunities (Nov 6 update). TODO(wyatt): first guesses where the doc gives no number. */
  opportunities: {
    /** How long Mysterious Berries' random negative condition lasts. */
    conditionDays: 1,
    /**
     * Predator's Den (47-opportunities-and-new-challenges.md, section 7.6):
     * each press gives a random 1–4 Appetite (Wyatt), up to 3 presses a hiker.
     */
    predatorsDen: { appetite: [1, 4] as const, presses: 3 },
    /**
     * Hot Springs (47, section 7.8; Wyatt, Dec 4 evening): a soak is the
     * hiker's action for the phase and gives 2 Energy, 3 Morale and
     * Refreshed for `refreshedDays`; the spring has 3–8 soaks in all, rolled
     * when it's found, by these weights (4 the most likely, 8 rare).
     * TODO(wyatt): Refreshed's [1 day], and the weights [15, 35, 20, 15, 10, 5].
     */
    hotSprings: {
      energy: 2,
      morale: 3,
      refreshedDays: 1,
      soaks: { 3: 15, 4: 35, 5: 20, 6: 15, 7: 10, 8: 5 } as Readonly<Record<number, number>>,
    },
    /**
     * An item of the card's tier (Hiker Dice's, 49-tutorial-gallery-and-rewards.md,
     * section 5.3) is Tier IV at most: item tiers stop there (80, section 4).
     */
    itemTierMax: 4,
  },

  /** Wonders (Nov 6 update, 3). TODO(wyatt): first guesses (approved Nov 6). */
  wonders: {
    /** Each biome after the first multiplies a goal's X by this (an "at most" X divides). */
    biomeScale: 1.5,
    /** "Gain a lot of XP": about one level's worth. */
    lotOfXp: 100,
    /** "Gain a lot of caps": about one good shop item. */
    lotOfCaps: 15,
    /** Pittock Mansion: "The party has X caps" (X[?+] in the doc). */
    pittockCaps: 10,
  },

  luck: {
    /** Luck is clamped to this range. */
    min: -5,
    max: 5,
    /**
     * Morale sets a base Luck (Wyatt, Nov 5): this at Morale 0 and at Morale
     * 10, in even steps between (−2 → 0 at Morale 5 → +2, 0.4 per point).
     */
    fromMorale: { atZero: -2, atTen: 2 },
  },

  /** One Abundance bar for the whole biome (Nov 14 update; it was a meter per node). */
  abundance: {
    /** The bar runs 0 to max. TODO(wyatt): [20]. */
    max: 20,
    /** It starts each biome here. TODO(wyatt): [15]. */
    start: 15,
    /** Each night it recovers this much. TODO(wyatt): [+1]. */
    nightRecovery: 1,
    /** Cards from a Bounty node drain this much extra. TODO(wyatt): first guess. */
    bountyExtraDrain: 1,
    /** Tend raises it this much (day only). TODO(wyatt): [+2]. */
    tend: 2,
    /** Tend costs this much Energy (29-core-loop.md, section 1: work costs Energy). TODO(wyatt): [1]. */
    tendEnergy: 1,
    /** Returning a resource to nature raises it this much. */
    returnToNature: 1,
    /**
     * Each resource card dealt comes up Empty with this chance: `atFull` with
     * the bar full, rising evenly to `atZero` with it empty. Caps and item
     * cards are never Empty. TODO(wyatt): [5%] and [40%].
     *
     * The scavenger's Luck changes it by `perLuck` of itself for each point,
     * both ways (Wyatt, Nov 14): Luck +5 halves it, Luck −5 makes it half as
     * much again.
     */
    emptyChance: { atFull: 0.05, atZero: 0.4, perLuck: 0.1 },
  },

  inventory: {
    /** Items: 4 bag slots + 3 equipped (Body, Feet, Gear). A Backpack adds 2. */
    bagSlots: 4,
    equipSlots: 3,
    /** Resources per hiker. */
    resourceLimit: 10,
    /**
     * A new run gives each hiker this many random resources (Nov 13 update).
     * It stands in for the start-of-hike rules coming later.
     */
    startingResources: 4,
  },

  /**
   * The packing screen (docs/design/27-packing-screen.md, Phase 10.9): a slot
   * machine for the starting items, then each hiker's resource bundles. It
   * replaces `inventory.startingResources` in real runs.
   */
  packing: {
    /** The party takes this many items: `base` plus `perHiker` for each hiker (Wyatt). */
    picks: { base: 2, perHiker: 1 },
    /** The item reels: five side by side. */
    itemReels: 5,
    /** The item type each reel lands on, by weight (Wyatt). */
    itemTypeOdds: { tool: 40, food: 30, clothes: 20, shelter: 10 },
    /** Each item reel's chance to land on a Tier II item of its type instead (39, section 25). TODO(wyatt): [10%]. */
    tier2Chance: 0.1,
    /** Respins the party has for the items. TODO(wyatt): [3]. */
    itemRespins: 3,
    /** The resource reels: three side by side (Wyatt). */
    bundleReels: 3,
    /** A bundle's size, by weight: ×5 is rare (Wyatt). TODO(wyatt): [35/40/22/3]. */
    bundleOdds: { 1: 35, 2: 40, 3: 22, 5: 3 } as Readonly<Record<number, number>>,
    /**
     * Caps in the bundles (39-phase-12c.md, #1). A caps-only bundle holds
     * `capsOnly.caps` caps and no resources; any other bundle of 2 or more can
     * swap one resource for 1 cap. Chances per rolled bundle. Caps-only went
     * from 1 in 6 to 1 in 30 (41-phase-12d.md, section 8).
     * `allThreeBonus`: caps into the party purse when all 3 resource reels
     * show at least 1 cap, once per spin (41, section 8; the amount is
     * Claude's call).
     * TODO(wyatt): [3] caps, [1 in 30] caps-only, [1 in 4] a cap swap, [5] the cap bonus.
     */
    caps: { capsOnly: { caps: 3, chance: 1 / 30 }, swapChance: 1 / 4, allThreeBonus: 5 },
    /** Bundles each hiker takes (Wyatt). */
    bundlesEach: 2,
    /** Each hiker's own respins on their turn (leftovers don't carry over). TODO(wyatt): [2]. */
    bundleRespins: 2,
    /**
     * What a row pays (Wyatt): the same type (or bundle size) on lit reels
     * side by side. Only the longest row pays. Every row also gives
     * `respins` (Wyatt's "bonus spin" and "free respin" read as the same:
     * +1 respin). TODO(wyatt): +1 respin is my reading.
     */
    bonuses: {
      respins: 1,
      /**
       * Items (39-phase-12c.md, section 25): a row of 3 turns this many of its
       * Tier I reels Tier II, a row of 4 turns all four; the jackpot turns all
       * five this tier.
       */
      rowUpgrades: { 3: 1, 4: 4 } as Readonly<Record<number, number>>,
      jackpotTier: 3 as 2 | 3,
      /** Bundles (all 3 reels lit): ×2 ×2 ×2 grows one to ×3; ×3 ×3 ×3 grows one to ×5. */
      grow: { 2: 3, 3: 5 } as Readonly<Record<number, number>>,
    },
    /** Animation timings (ms), kept close to the prototypes. TODO(wyatt): every one is a first guess. */
    anim: {
      /** The first reel's spin; each next reel stops this much later (items, then bundles). */
      firstStopMs: 650,
      itemStopGapMs: 300,
      bundleStopGapMs: 420,
      /** A tease (two in a row so far) spins that reel this much longer: the cabinet, TrailMate. */
      teaseMs: 1000,
      teaseTrailMateMs: 1100,
      /** The squirrel's two leg frames swap this often. */
      squirrelLegMs: 75,
      /** The wheel speeds up to full in this long, and slows over this long. */
      wheelUpMs: 350,
      wheelDownMs: 700,
      /** The squirrel pants this long after the reels stop. */
      pantMs: 1300,
      /** TrailMate boots in about this long; a new party skips most of it. */
      bootMs: 2500,
    },
    /**
     * Dec 10 (59-injuries-slots-and-black-diamond.md, sections 7 to 9).
     * `sheets`: the pre-made greens and thumbnails sheets, cells a row, and
     * the cabinet's thumbnail size (px).
     * `claim`: how long the plate says a bag is full; how far and how long a
     * full hiker's card shakes; how long dark reels take to light up again
     * before a spin rolls.
     * TODO(wyatt): [16] cells a row, [96 px] thumbnails; [1600 ms], [7 px for 380 ms], [260 ms].
     */
    sheets: { columns: 16, thumbPx: 96 },
    claim: { fullNoteMs: 1600, shakePx: 7, shakeMs: 380, relightMs: 260 },
    /**
     * Simple reels (67-simple-reels.md, section 3), TrailMate only. While a
     * reel spins it flicks through its symbols: each flick lasts
     * `flickMs.start` at first, slowing to `flickMs.end` at the end
     * (start + (end − start) × t², t the share of the spin gone); an item
     * flick is its type's icon, `iconPx` big. Landing, the real symbol drops
     * in from `landing.upPx` above, goes past by `landing.pastPx` and
     * settles, over `landing.ms`. The TV static is plain, at
     * `staticOpacity`. A spin should run at `targetFps` or more (section 5).
     * TODO(wyatt): [60] → [160] ms, [44] px, up [10] px past by [4] px over [160] ms, [0.35], [20] fps.
     */
    simpleReels: {
      flickMs: { start: 60, end: 160 },
      iconPx: 44,
      landing: { upPx: 10, pastPx: 4, ms: 160 },
      staticOpacity: 0.35,
      targetFps: 20,
    },
  },

  /** XP and levels (01-design-doc.md, "XP"; Wyatt, Nov 20). Hikers start at level 0. */
  xp: {
    /** Total XP to reach levels 1–6: each level needs 10 more than the last. */
    levelAt: [20, 50, 90, 140, 200, 270],
    /** Past level 6, each level keeps needing this much more than the one before. TODO(wyatt). */
    stepGrowth: 10,
    /**
     * Milestones (no row rule): a checkpoint is station.checkInXp, a challenge
     * passed is challenges.passXpPerTier × its tier.
     *
     * Party objectives: 10 × their tier. TODO(wyatt): first guess; objectives come in Phase 13.
     */
    objectivePerTier: 10,
    /**
     * Action XP (the row rule): crafting by the item's tier (I–V), a lucky
     * draw, the fire. TODO(wyatt): crafting [1 / 2 / 3 / 5 / 8].
     */
    craft: [1, 2, 3, 5, 8],
    luckyDraw: 2,
    fire: 1,
  },

  /**
   * Skill Trails and party XP (09-hikers.md; Phase 10.7). Every hiker's XP
   * fills one party bar, on the xp.levelAt curve above for now.
   * TODO(wyatt): every number here is a first guess.
   */
  trails: {
    /**
     * Each party level gives a roll for skill points (44-phase-12g.md, section
     * 14.1). TODO(wyatt): every number here is a first guess.
     */
    levelRoll: {
      /**
       * The points a roll can give by the level just reached (up to `upTo`):
       * weights among the point outcomes.
       */
      bands: [
        { upTo: 2, points: { 1: 70, 2: 22, 3: 8 } },
        { upTo: 4, points: { 1: 35, 2: 45, 3: 17, 4: 3 } },
        { upTo: 6, points: { 2: 35, 3: 42, 4: 18, 5: 5 } },
        { upTo: 999, points: { 3: 45, 4: 38, 5: 17 } },
      ] as readonly { upTo: number; points: Readonly<Record<number, number>> }[],
      /**
       * The least a level-up's points roll gives (58-hikers-unlocks-and-crafters.md,
       * section 12.1): `perLevel` for each level reached, up to `upTo` ("At level 5
       * and onward, cap the minimum at 5"). A roll that lands lower gives this instead.
       * TODO(wyatt): 1 a level, up to 5 (Wyatt's numbers).
       */
      least: { perLevel: 1, upTo: 5 },
      /** Bonus XP + roll again, at every level. */
      bonusXp: 0.06,
      /** Free trinket + roll again, at every level. */
      trinket: 0.015,
      /** Bonus XP: this share of the XP the next level needs. */
      bonusShare: 0.2,
      /** The free trinket's Quality. */
      trinketQuality: 3,
      /** Every bag full: caps instead of the trinket (Claude's call). */
      fullBagCaps: 5,
    },
    /**
     * What a step costs, unless the step sets its own: Tier 2, Tier 3, and
     * another tree's Tier 1. `levelByTier`: pressing a learned step again for
     * its next level (26-fixes-and-wyatt-trees.md, section 5.1) costs its
     * step's tier since Dec 21 (80, section 3; Wyatt's numbers). Tier II and
     * III cost more since Phase 12g (44-phase-12g.md, section 14.2). Tier 4
     * since Dec 5 (48-hikers-games-and-gallery.md, section 2).
     * TODO(wyatt): [2], [3], [4] and [2]; a level [1/2/3/4].
     */
    cost: {
      tier2: 2,
      tier3: 3,
      tier4: 4,
      openTree: 2,
      levelByTier: { 1: 1, 2: 2, 3: 3, 4: 4 },
    },
    /**
     * The party level each tier needs (Tier 1: any). Tier 4 at level 6:
     * Wyatt's answer, Dec 5 (he first said 4, which Tier 3 already needs).
     */
    unlockLevel: { 2: 2, 3: 4, 4: 6 },
    /**
     * The steps' own numbers (38-hiker-trees.md). An array is a step's value
     * at its levels 1, 2, 3…; every bracketed number is a first guess.
     * TODO(wyatt): every number from here to the end of `trails`.
     */
    leashPuller: {
      /** On: Finn's Move All costs him this much Energy at Leash Puller's levels 1–2 (3: a coin flip). */
      energy: [3, 2] as readonly number[],
      /** Level 3's coin flip: this much Energy, or `flipLow`. */
      flipHigh: 1,
      flipLow: 0,
      /** II off: each hiker brought along costs no extra Appetite and keeps their action, at II's levels. */
      offChance: [0.25, 0.5, 0.75, 1] as readonly number[],
      /** III: each hiker who'd already acted gets their action back, at III's levels 2–3. */
      actionBack: [0, 0.25, 0.5] as readonly number[],
    },
    /** Whatcha Up To?: the mover's chance to become Sated, at its levels 2–5, for this many phases. */
    whatchaUpTo: { sated: [0, 0.15, 0.25, 0.35, 0.45] as readonly number[], phases: 2 },
    /** Never Alone level 2: Motivated for this many phases. */
    neverAlone: { motivated: 1 },
    copydog: { cards: 2 },
    /** Garbage Connoisseur: Quality change for food made with a stand-in, at its levels 1–4. */
    garbage: {
      quality: [-2, -1, 0, 1] as readonly number[],
      /** II: more flips with the Garbage recipe, at II's levels. */
      flips: [1, 2] as readonly number[],
      /** III: the food tier the Garbage recipe reaches, at III's levels. */
      tier: [2, 3] as readonly number[],
    },
    /** Furrager: how much likelier Fur is, at its levels 1–3. */
    furrager: { weight: [2, 3, 4] as readonly number[] },
    /** Fur Trade: Fur for 1 resource of Ellie's choice, at its levels. */
    furTrade: { fur: [5, 4, 3] as readonly number[] },
    /** Furrager II: the chance of 1 more Fur on top of the +1, at its levels. */
    furragerII: { extra: [0, 0.25, 0.5] as readonly number[] },
    /** Singer at its levels 1–4: its Energy cost and the Morale it gives. */
    singer: {
      energy: [2, 2, 1, 0] as readonly number[],
      morale: [1, 2, 2, 2] as readonly number[],
      /** II level 2: Luck for a phase for everyone it reaches. */
      luck: 1,
    },
    /**
     * Mom's new paths (42-phase-12e.md, section 20). TODO(wyatt): every number
     * here is a first guess. Dog Mom: the chance, at its levels. Agility Class:
     * its Energy at its levels; II: Mom's Luck while a Dog is on her tile, and
     * Agility Class at its learned level's Energy (73, section 2).
     */
    dogMom: { chance: [0.5, 0.75, 1] as readonly number[] },
    agilityClass: { energy: [2, 1, 0] as readonly number[] },
    agilityClassII: { luck: [1, 2, 3] as readonly number[] },
    /**
     * MBA: Caps cards ×this likely at its levels; at its last level each Caps
     * card rolls its caps twice and keeps the higher (Claude's call). MBA II:
     * Caps cards give this many more. MBA III: at level 2, each Caps card kept
     * draws this many more cards.
     */
    mba: { capsWeight: [2, 3, 3] as readonly number[], rollTwiceFrom: 3 },
    mbaII: { capsBonus: [1, 2, 3] as readonly number[] },
    mbaIII: { draws: [0, 1] as readonly number[] },
    /**
     * Travel Planner: random resources when the party enters a new biome (the
     * first too, at the start); II: the chance of a random item and the lowest
     * tier it can be; III: the chance it happens on a tile Mom enters for the
     * first time this section.
     */
    travelPlanner: { resources: [2, 3, 4] as readonly number[] },
    travelPlannerII: {
      itemChance: [0.5, 1, 1, 1] as readonly number[],
      minTier: [1, 1, 2, 3] as readonly number[],
    },
    travelPlannerIII: { tileChance: [0.05, 0.1, 0.2] as readonly number[] },
    /**
     * Gdog's Chef Path and Wink's Architect Path: the Quality limit at each
     * step's levels 1–3 (37-item-tiers.md, section 3): "2 or less", "3 or
     * less", any.
     */
    qualityLimit: [2, 3, 5] as readonly number[],
    /** Efficient Crafter: the chance crafting costs no Energy, at its levels 1–4. */
    efficientCrafter: {
      free: [0.25, 0.5, 0.75, 1] as readonly number[],
      /** II: more flips, at II's levels. */
      flips: [1, 2] as readonly number[],
      /** III: Quality added, at III's levels. */
      quality: [1, 2] as readonly number[],
    },
    /** Lead the Way: Appetite off the whole Move All, at its levels. */
    leadTheWay: { discount: [1, 2] as readonly number[] },
    /**
     * Just Around the Next Corner (53-dec-7, section 19): a tile this many
     * steps from the checkpoint or fewer; the Morale for moving onto one (Wink
     * at level 1, every hiker at level 2) and Wink's Luck while he's on one
     * (level 3). TODO(wyatt): [2] steps; level 2 read as every hiker who moves
     * onto one, however they move (Claude's reading).
     */
    justAroundTheNextCorner: { steps: 2, morale: 1, luck: 1 },
    /** Rain Lover: Luck and cards in weather, at its levels 1–3. */
    rainLover: {
      luck: [1, 2, 2] as readonly number[],
      cards: [1, 1, 2] as readonly number[],
      /** II: XP ×(1 + this) in weather, at II's levels (level 3: the whole party's). */
      xpPercent: [50, 100, 100] as readonly number[],
    },
    /**
     * Wyatt's Challenger Path, once the Daredevil Loop (26-fixes-and-wyatt-trees.md, section 5.2).
     * Rule Changer: uses per biome, and how many minigame challenges to pick
     * from at its levels 1–3 (1: a random one). Rule Changer II: free Prepare
     * slots at its levels 1–2. TODO(wyatt): [1] use.
     */
    ruleChanger: {
      uses: 1,
      picks: [1, 2, 4] as readonly number[],
      freeSlots: [1, 2] as readonly number[],
    },
    /**
     * Minigame Master (26, section 5.2): Wyatt's Energy and the uses per
     * biome at its levels 1–3. TODO(wyatt): [4], [3], [2] Energy.
     */
    minigameMaster: {
      energy: [4, 3, 2] as readonly number[],
      uses: [1, 1, 2] as readonly number[],
    },
    /**
     * Game Sight (58-hikers-unlocks-and-crafters.md, section 7): each phase's
     * chance to reveal a minigame challenge, at Game Sight's levels 1–2, then
     * Game Sight III's levels 1–2 (`chanceIII`), and the reach in tiles (Game
     * Sight; Game Sight II at its levels 1–2). TODO(wyatt): 58 §24, 25/50%,
     * 2/3 tiles, 75/100%.
     */
    gameSight: {
      chance: [0.25, 0.5] as readonly number[],
      reach: [1, 2, 3] as readonly number[],
      chanceIII: [0.75, 1] as readonly number[],
    },
    // ── Cody ──
    /** Alpha Dog: Appetite off a Move All onto a challenge, at its levels. */
    alphaDog: { discount: [1, 2, 3] as readonly number[] },
    /** Alpha Dog II on: each hiker brought onto a challenge skips it this often (levels 1–3); level 4 Cody faces it alone for `aloneEnergy`. */
    alphaDogII: { skip: [0.15, 0.25, 0.4] as readonly number[], aloneEnergy: 2 },
    /** Food Fiend: Appetite added to a double bite, at its levels; level 3 adds `lastBite` on a food's last bite. */
    foodFiend: { bonus: [1, 2, 2] as readonly number[], lastBite: 2 },
    /** Bigger Belly: maximum Appetite added, at its levels. */
    biggerBelly: { max: [1, 2, 4] as readonly number[] },
    /** Water Dog: Luck on a River tile, and (level 2) cards. */
    waterDog: { luck: 1, cards: 1 },
    // ── Grandpa Sherman ──
    /** Tank Butt: each hiker brought who already acted costs this much more, free this often at its levels 1–5. */
    tankButt: { appetite: 1, free: [0, 0.25, 0.5, 0.75, 1] as readonly number[] },
    /** Tank Butt III: each acted hiker brought gets another action this often, at its levels. */
    tankButtIII: { action: [0.15, 0.25, 0.5] as readonly number[] },
    /** Trespasser: extra Appetite to cross without a line, at its levels 1–4. */
    trespasser: { appetite: [3, 2, 1, 0] as readonly number[] },
    /** Trespasser II: the chance not to set off a challenge he lands on alone, at its levels. */
    trespasserII: { skip: [0.15, 0.25, 0.5] as readonly number[] },
    /** Day Napper: Energy from a Morning nap at its levels; II: an Afternoon nap, +more at II's level 2. */
    dayNapper: { energy: [1, 2] as readonly number[], afternoonExtra: [0, 1] as readonly number[] },
    /** Day Napper III: Refreshed for this many phases after a day nap, at its levels. */
    dayNapperIII: { phases: [1, 2] as readonly number[] },
    // ── Pearl ──
    /** Wanderer: how much less likely night events hit Pearl alone, at its levels (100: never). */
    wanderer: { shield: [25, 50, 100] as readonly number[], discount: 1 },
    /** Pirate: percentage points added to each card's chance to be an Item find, at its levels. */
    pirate: { points: [5, 10, 25] as readonly number[] },
    /** Pirate III: the Quality of items Pearl finds by scavenging, at its levels. */
    pirateIII: { quality: [4, 5] as readonly number[] },
    /** Pharaoh: the other hikers needed on Pearl's tile for its Luck, at its levels (0: always). */
    pharaoh: { others: [3, 2, 1, 0] as readonly number[], luck: 1, luckII: 2, cards: 1 },
    // ── Scarlet ──
    /** Fiery: the chance everyone by the fire gets more Morale when Scarlet sits, and how much, at its levels. */
    fiery: {
      chance: [0.45, 0.75, 1, 1] as readonly number[],
      morale: [1, 1, 1, 2] as readonly number[],
    },
    /** Beggar: the chance and the gain when another hiker on Scarlet's tile eats, at its levels. */
    beggar: {
      chance: [0.25, 0.5, 1, 1] as readonly number[],
      gain: [1, 1, 1, 2] as readonly number[],
    },
    /** The Proper Way's extra tool use (its step is gone since Phase 12c; the hook stays for others). */
    properWay: { uses: 1 },
    /** Red Pack: Appetite off being brought by Cody or Duke; II's conditions last a phase (Motivated: a day). */
    redPack: { discount: 1 },
    // ── Duke (42-phase-12e.md, section 20). TODO(wyatt): first guesses. ──
    /**
     * Delicate: the chance Abundance doesn't drop when Duke scavenges; II:
     * it rises this much instead; III: Duke's Luck while Abundance is above
     * this share of full.
     */
    delicate: { keep: [0.25, 0.5, 0.75] as readonly number[] },
    delicateII: { rise: [1, 2, 3] as readonly number[] },
    delicateIII: {
      above: [0.75, 0.5, 0.5] as readonly number[],
      luck: [1, 1, 2] as readonly number[],
    },
    /**
     * Nose for Trouble: each phase, each tile near Duke with no challenge is
     * marked safe this often; II: up to this many tiles away; III: moving onto
     * a marked tile costs this much less Appetite.
     */
    noseForTrouble: { chance: [0.1, 0.15, 0.25, 0.35] as readonly number[] },
    noseForTroubleII: { reach: [2, 3] as readonly number[] },
    noseForTroubleIII: { discount: 1 },
    /**
     * Middle Red: item slots at its levels; II: room for this many more
     * resources (Wyatt's "+3 additional" read as 3 on top of 2); III: more
     * scavenge cards.
     */
    middleRed: { slots: [1, 2, 2, 2] as readonly number[] },
    middleRedII: { resources: [2, 5, 5, 5] as readonly number[] },
    middleRedIII: { cards: [1, 2, 2, 2] as readonly number[] },
    // ── Brutus ──
    /**
     * Chaotic Crafter: Quality off what he crafts, and the chance each card in
     * his deal is a random item of another type; II: that chance; III: a
     * changed card's Quality and tiers added (never above Quality 5 or Tier IV).
     */
    chaoticCrafter: { quality: [2, 1, 0] as readonly number[], chance: 0.1 },
    chaoticCrafterII: { chance: [0.15, 0.2, 0.25, 0.3] as readonly number[] },
    chaoticCrafterIII: {
      quality: [1, 1, 2, 2] as readonly number[],
      tiers: [0, 1, 1, 2] as readonly number[],
    },
    /**
     * Lost: the chance each scavenge card comes from a random node; II: more
     * cards; III: what a switched card becomes, at its levels.
     */
    lost: { chance: [0.15, 0.25, 0.35, 0.45] as readonly number[] },
    lostII: { cards: [1, 2] as readonly number[] },
    lostIII: {
      becomes: ['choice', 'pickOfTheWild', 'pairOfTheWild', 'bundleOfTheWild'] as const,
    },
    /**
     * Confused: the chance Brutus gains a random stat at the start of each day;
     * II: every phase, and this much; III shares it.
     */
    confused: { chance: [0.05, 0.1, 0.15, 0.25] as readonly number[] },
    confusedII: { amount: [1, 2] as readonly number[] },

    /**
     * The five new hikers (44-phase-12g.md, section 13): Wyatt's numbers, or
     * first guesses where he gave none. Arrays are by the step's level.
     * TODO(wyatt): every number here.
     *
     * Hershal. Guard Dog: [3] Appetite at night for a [15/25/50/75]% shield on
     * his tile; II: [2] / [1] Appetite / always on; III: [1] / [2] tiles next to
     * his, then every hiker (II and III at Guard Dog's learned shield). Wise:
     * [1/2/3] more XP (no Level 4 since Dec 21); II gives Wise's at its learned
     * level (73-wise-and-the-night-reel.md, section 1); III doubles XP (77,
     * section 5.1). Peacekeeper: a Dog's
     * Morale loss on his tile [50/75/100]% not to happen at 10 Morale; II: at
     * [8] / [5] Morale or more / always / any hiker, at Peacekeeper's learned
     * chance (73, section 2). Uplifting: [25/50]% for
     * +1 Morale each phase at 10 Morale.
     */
    guardDog: {
      appetite: 3,
      shield: [0.15, 0.25, 0.5, 0.75] as readonly number[],
    },
    guardDogII: { appetite: [2, 1, 0] as readonly number[] },
    guardDogIII: { tiles: [1, 2] as readonly number[] },
    // Dec 21 (77-new-hikers-citro-tub-and-sounds.md, section 5.1): Wise stops at Level 3,
    // and Wise III doubles the XP of Hershal, then also a Dog's on his tile, then any
    // hiker's on his tile (Wyatt's).
    wise: { xp: [1, 2, 3] as readonly number[] },
    wiseIII: { who: ['hershal', 'dogs', 'tile'] as readonly ('hershal' | 'dogs' | 'tile')[] },
    peacekeeper: { chance: [0.5, 0.75, 1] as readonly number[] },
    peacekeeperII: { atLeast: [8, 5, 0, 0] as readonly number[] },
    uplifting: { chance: [0.25, 0.5] as readonly number[] },
    /**
     * Sinjon. Fluff Armor II: back on [3] / [2] days after it's used (or at the
     * next biome); III: [2] Fur. Doghouse: +[1] / +[2] Luck; II and III give
     * Doghouse's at its learned level (73, section 2). Pillow: [25/35/45/50]%
     * for +1 Energy; II: [2] / [3] Energy at Pillow's learned chance; III: Energized
     * (and Motivated) for [1] phase.
     */
    fluffArmorII: { days: [3, 2] as readonly number[] },
    fluffArmorIII: { fur: 2 },
    doghouse: { luck: [1, 2] as readonly number[] },
    pillow: { chance: [0.25, 0.35, 0.45, 0.5] as readonly number[] },
    pillowII: { energy: [2, 3] as readonly number[] },
    pillowIII: { phases: 1 },
    /**
     * Erin and Catie. Artist: +[1] / +[2] flips; II: +[1] / +[2] Quality; III:
     * [20%] / [30%] for a card a tier higher (was 10%).
     */
    artist: { flips: [1, 2] as readonly number[] },
    artistII: { quality: [1, 2] as readonly number[] },
    artistIII: { higher: [0.2, 0.3] as readonly number[] },
    /**
     * Erin's Support path (58-hikers-unlocks-and-crafters.md, section 9).
     * Recycler: resources back each time she uses a tool, and more on a
     * tool's last use (level 2); Recycler II on, at its level 2: more again.
     * TODO(wyatt): 58 §24, 1 a use, +1 on a last use, +1 when on.
     */
    recycler: { resources: 1, lastUse: 1, onMore: 1 },
    /** Instructor: the Morale it costs at its levels 1–3, once a day. TODO(wyatt): 58 §24, 4/3/2. */
    instructor: { morale: [4, 3, 2] as readonly number[] },
    /**
     * Anni. Wine Expert: [25/50/75]% for a food card to be a drink; II: +[1]
     * / +[2] flips crafting food (levels 2 and 3); III: +[1] Quality / +1
     * Quality and +[1] tier / +[2] Quality and +1 tier. Traveller: [4/3/2]
     * Energy; Plane Ticket: [3/2] Energy.
     */
    wineExpert: { chance: [0.25, 0.5, 0.75] as readonly number[] },
    wineExpertII: { flips: [0, 1, 2] as readonly number[] },
    wineExpertIII: {
      quality: [1, 1, 2] as readonly number[],
      tiers: [0, 1, 1] as readonly number[],
    },
    traveller: { energy: [4, 3, 2] as readonly number[] },
    planeTicket: { energy: [3, 2] as readonly number[] },
    /**
     * Catie. Nugget Puker: [1/2/3] bites; II: +[1] Morale (and +[1] Energy).
     * Language Teacher: +[1/2/3] XP sitting by the fire with her; II: Inspired
     * for [1/2/3] phases. Family Gathering: Motivated for [1] phase.
     */
    nuggetPuker: { bites: [1, 2, 3] as readonly number[] },
    nuggetPukerII: { morale: 1, energy: [0, 1] as readonly number[] },
    languageTeacher: { xp: [1, 2, 3] as readonly number[] },
    languageTeacherII: { phases: [1, 2, 3] as readonly number[] },
    familyGathering: { phases: 1 },

    // ── Kai (48-hikers-games-and-gallery.md, section 4). TODO(wyatt): every number. ──
    kai: {
      /** Hyper: the Appetite it costs at each level; Energized for this many days, 1 stack (II: 2 / 3). */
      hyper: { appetite: [3, 2, 1], days: 1, stacks: 1, stacksII: [2, 3] },
      /** Carrier Dog: more resources at each level; II: more items. */
      carrierDog: { resources: [1, 2, 3, 5], itemsII: [1, 2] },
      /**
       * Commander: Kai pays the move's Appetite plus this at each level
       * (level 3: nothing). II level 3: they're Motivated this many phases.
       * III: once every this many phases, at each level.
       */
      commander: { extra: [1, 0], freeAt: 3, motivatedPhases: 1, everyPhasesIII: [2, 1] },
    },
    // ── Boss & Gracie (48-hikers-games-and-gallery.md, section 4). TODO(wyatt): every number. ──
    bossGracie: {
      /** Boss Mode, on: scavenging costs this much more Energy and shows more cards at each level. */
      bossMode: { energy: 2, cards: [1, 2, 3] },
      /** Boss Mode II: on costs this much more instead; off, a chance scavenging costs no Energy. */
      bossModeII: { energy: [1, 0], freeChance: [0.25, 0.5] },
      /** Boss Mode III, on: more flips when crafting. */
      bossModeIII: { flips: [1, 2, 3] },
      /**
       * Gracie Mode, on: scavenging costs this much Appetite at each level, with
       * this chance it costs 1 less, and keeps 1 more card.
       */
      gracieMode: { appetite: [3, 3, 3, 2, 2], cheaper: [0, 0.25, 0.5, 0, 0.25], keep: 1 },
      /** Gracie Mode II, off: Wild and Choice cards this many times as likely, at each level. TODO(wyatt): guesses. */
      gracieModeII: { wild: [1.5, 2, 2, 2], choice: [1, 1, 1.5, 2] },
      /** Gracie Mode III, on: item cards and Choice item cards this many times as likely. TODO(wyatt): guesses. */
      gracieModeIII: { items: [1.5, 1.5, 1.5], choiceItems: [1, 1.5, 2] },
      /** Double Trouble, both modes on: more cards, and more kept. */
      doubleTrouble: { cards: 1, keep: 1 },
    },
    // ── Loki (48-hikers-games-and-gallery.md, section 4). TODO(wyatt): every number. ──
    loki: {
      /** Boss Cat: Energy for leading a Move All at each level, and a chance of 1 more. */
      bossCat: { energy: [1, 1, 1, 2, 2], more: [0, 0.25, 0.5, 0.25, 0.5] },
      /**
       * Thunder God: Energized in this weather at each level (level 3: any but
       * Clear); II: stacks, Luck while Energized, Motivated from level 3 for
       * this many days; III: how far it reaches (level 3: everywhere).
       */
      thunderGod: {
        weather: [['rain'], ['rain', 'snow'], ['rain', 'snow', 'wind', 'heatwave']],
        stacksII: 2,
        luckII: [0, 1, 1, 2],
        motivatedFromII: 3,
        motivatedDays: 1,
        reachIII: [0, 1],
      },
      /** Garfield: the chance of 1 more Appetite from food; II: Morale, then Luck at max Morale; III: the last bite. */
      garfield: {
        chance: [0.25, 0.5, 0.75, 1],
        appetite: 1,
        moraleII: 1,
        luckII: 1,
        lastBiteIII: [1, 2],
      },
    },

    // ── Melissa (48-hikers-games-and-gallery.md, section 4). TODO(wyatt): every number. ──
    melissa: {
      /** Bossy: the Energy it costs, by level. */
      bossy: { energy: [1, 0] },
      /**
       * Bossy II, by level: what the hiker she gives her turn gets. The Luck
       * lasts that phase (Claude's call). TODO(wyatt).
       */
      bossyII: { luck: [1, 1, 1, 2], energy: [0, 1, 1, 1], appetite: [0, 0, 1, 1] },
      /** Bossy III level 2: Melissa is Motivated for this many phases after. TODO(wyatt): Claude's call. */
      bossyIII: { motivatedPhases: 1 },
      /** Soccer Mom: the Energy it costs, by level (Wyatt, Dec 5: 3 / 2 / 1). */
      soccerMom: { energy: [3, 2, 1] },
      /** Soccer Mom II, by level: phases from one use to the next (every 2 phases, every phase). */
      soccerMomII: { every: [2, 1] },
      /**
       * Coach, by level: Energized for everyone on her tile after beating a
       * challenge (its time and stacks), and from level 5, Motivated for a
       * day after a challenge of this tier or higher.
       */
      coach: {
        energized: [
          { n: 1, unit: 'phases', stacks: 1 },
          { n: 2, unit: 'phases', stacks: 1 },
          { n: 2, unit: 'phases', stacks: 2 },
          { n: 1, unit: 'days', stacks: 2 },
          { n: 1, unit: 'days', stacks: 2 },
        ] as readonly { n: number; unit: 'phases' | 'days'; stacks: number }[],
        motivatedFrom: { level: 5, tier: 3, days: 1 },
      },
      /** D1 Athlete, by level: Appetite off her Move All in the Morning (level 1: her own move is free). */
      d1Athlete: { moveAllOff: [0, 1, 2] },
      /** D1 Athlete II level 3: Motivated for this many phases after her first Morning move. TODO(wyatt): Claude's call. */
      d1AthleteII: { motivatedPhases: 1 },
      /** D1 Athlete III, by level: Energy every Morning. */
      d1AthleteIII: { energy: [1, 2] },
    },
    // ── Jackson (48-hikers-games-and-gallery.md, section 4). TODO(wyatt): every number. ──
    jackson: {
      /** Archeologist, by level: how many times likelier items are on Mountain nodes (III: every node). TODO(wyatt): first guesses. */
      archeologist: { itemWeight: [1.5, 2, 2.5] },
      /** Archeologist II, by level: Quality and tiers on the items he scavenges. */
      archeologistII: { quality: [1, 1, 2, 2], tiers: [0, 1, 1, 2] },
      /** Paleontologist, by level: more Abundance from his Tending. */
      paleontologist: { tend: [1, 2] },
      /** Paleontologist II, by level: his scavenging takes no Abundance, then adds this much. */
      paleontologistII: { rise: [0, 1] },
      /**
       * Mother Nature, by level: at this share of the Abundance bar or more,
       * Jackson's Luck, cards when scavenging and crafting, and Quality on
       * the items he scavenges or crafts.
       */
      motherNature: {
        atLeast: 0.75,
        luck: [1, 1, 2, 2],
        cards: [0, 1, 1, 1],
        quality: [0, 0, 0, 1],
      },
      /** Mother Nature II, by level: for every hiker, at this share of the bar or more. */
      motherNatureII: { atLeast: [0.75, 0.5, 0.25] },
      /** Survivalist, by level: how many times likelier Meat, Mushrooms and Fish are. TODO(wyatt): first guesses. */
      survivalist: { weight: [1.25, 1.5, 2] },
      /**
       * Survivalist II, by level: on a tile without a Wildlife node, the chance
       * a card is Meat instead; from level 3, each card with Meat shows another
       * card. TODO(wyatt): first guesses ("a small chance", "larger").
       */
      survivalistII: { meatChance: [0.1, 0.2, 0.2], draws: [0, 0, 1] },
      /** Survivalist III, by level: room for more resources. */
      survivalistIII: { resources: [3, 5, 7] },
    },
    // ── Nosework Ellie (48-hikers-games-and-gallery.md, section 4). TODO(wyatt): every number. ──
    noseworkEllie: {
      /** Truffle Hunter, by level: on a tile without a Forest node, the chance a card is Mushrooms instead. TODO(wyatt): first guesses. */
      truffleHunter: { chance: [0.1, 0.15, 0.2, 0.25] },
      /** Truffle Hunter II, by level: how many times likelier Mushrooms are on Forest nodes; from level 3, Appetite after taking Mushrooms. TODO(wyatt): first guesses. */
      truffleHunterII: { weight: [1.5, 2, 2], appetite: [0, 0, 1] },
      /**
       * Truffle Hunter III, by level: the chance a card of only Mushrooms comes
       * as more, and the share of those that come as 3 (level 3); from level
       * 2, taking Mushrooms lets her keep 1 more card. TODO(wyatt): first guesses.
       */
      truffleHunterIII: { chance: [0.25, 0.25, 0.25], threes: [0, 0, 0.5], keep: [0, 1, 1] },
      /** Truffle Food (Tier I), by level: Meat or Fish, Mushrooms and Oil it takes, and the Quality added. */
      truffleFood: {
        meatOrFish: [2, 1, 1, 0],
        mushroom: [1, 2, 2, 3],
        oil: 1,
        quality: [1, 1, 2, 2],
      },
      /** Truffle Food II (Tier II), by level: the same. */
      truffleFoodII: {
        meatOrFish: [3, 2, 2, 1],
        mushroom: [2, 3, 3, 4],
        oil: 1,
        quality: [1, 1, 2, 2],
      },
      /** Truffle Food III, by level: more Quality on both recipes. */
      truffleFoodIII: { quality: [1, 2] },
    },
    // ── Agility Finn (48-hikers-games-and-gallery.md, section 4). TODO(wyatt): every number. ──
    agilityFinn: {
      /** Dogility, by level: the chance of another move after a challenge, and how many a phase at most. */
      dogility: { chance: [0.25, 0.5, 0.75, 1], perPhase: [1, 2, 3, 3] },
      /** Heel, by level: the Appetite it costs. */
      heel: { appetite: [3, 2, 1] },
      /** Speed Racer, by level: how much faster in Dodge (0.1: a tenth). TODO(wyatt): first guesses. */
      speedRacer: { faster: [0.1, 0.2, 0.3] },
      /** Speed Racer III: free Prepare slots in a Dodge challenge. */
      speedRacerIII: { slots: 1 },
      /** Be Sexy, by level: the Energy it costs. It earns 1 cap. */
      beSexy: { energy: [3, 2, 1], caps: 1 },
      /** Be Sexy II, by level: the caps. */
      beSexyII: { caps: [2, 3] },
      /** Be Sexy III, by level: more caps below this much Energy (level 3: at this much too). */
      beSexyIII: { below: 5, more: [1, 2, 2], atOrAbove: 10, atFrom: 3 },
    },

    // ── Madeline (48-hikers-games-and-gallery.md, section 4). TODO(wyatt): every number. ──
    madeline: {
      /**
       * Therapist (58-hikers-unlocks-and-crafters.md, section 6): each phase,
       * each hiker on her tile, her too, has this chance (at its levels 1–4)
       * not to lose Morale to their Morale type. One roll a hiker a phase
       * does everything she has learned. TODO(wyatt): 58 §24, 15/25/35/45%.
       */
      therapist: { chance: [0.15, 0.25, 0.35, 0.45] as readonly number[] },
      /**
       * Therapist II: a hit gives this much Morale; its levels 2 and 3 raise
       * the chance to these (never lowering it); from `inspiredFrom`, a hit
       * makes them Inspired for `inspiredPhases`. TODO(wyatt): 58 §24, +1
       * Morale, 55/65%, Inspired [1] phase.
       */
      therapistII: {
        morale: 1,
        chance: [0.55, 0.65] as readonly number[],
        inspiredFrom: 4,
        inspiredPhases: 1,
      },
      /**
       * Therapist III: a hit takes this many phases (at its levels 1–2) off
       * each bad condition on them but Bleeding. TODO(wyatt): 58 §24, 1/2
       * phases; a condition counted in days counts in phases from then.
       */
      therapistIII: { phases: [1, 2] as readonly number[] },
      /** Psychologist: once a day, this much Energy and her action: this much XP for each hiker on her tile. */
      psychologist: { energy: 3, xp: [2, 3, 4] as readonly number[] },
      /** Psychologist II: its Energy at levels 1–3; from `freeFrom` it doesn't use her action. */
      psychologistII: { energy: [2, 1, 1] as readonly number[], freeFrom: 3 },
      /** Psychologist III: Inspired for 1 phase / 2 phases / a day. */
      psychologistIII: {
        inspired: [
          { n: 1, unit: 'phases' },
          { n: 2, unit: 'phases' },
          { n: 1, unit: 'days' },
        ] as readonly { n: number; unit: 'phases' | 'days' }[],
      },
      /** Family Trip: brought in a Move All with this many others or more (levels 1–2), the mover pays `discount` less Appetite. */
      familyTrip: { others: [3, 2] as readonly number[], discount: 1 },
      /** Family Trip II: the others brought along gain `appetite`, with this chance of 1 more (levels 1–3). */
      familyTripII: { appetite: 1, more: [0, 0.25, 0.5] as readonly number[] },
      /** Family Trip III: once a day (level 1) or once a phase (level 2), the leader keeps their action. */
      familyTripIII: { perPhaseFrom: 2 },
    },
    // ── Ben (48-hikers-games-and-gallery.md, section 4). TODO(wyatt): every number. ──
    ben: {
      /**
       * Dare Devil: after passing a challenge of this tier or higher, this
       * chance (levels 1–3) of Motivated for `motivatedDays`. It happens once
       * a day (II: another turn too); Dare Devil IV makes it this many times
       * a phase (levels 1–2). Each pass that sets it off counts, Motivated or
       * not (Claude's call).
       */
      dareDevil: { minTier: 3, chance: [0.5, 0.75, 1] as readonly number[], motivatedDays: 1 },
      dareDevilIII: { freeSlots: 1 },
      dareDevilIV: { perPhase: [1, 2] as readonly number[] },
      /**
       * Brat: at the start of each phase (Claude's call: when it happens), on a
       * tile with this many others or more, they each lose `loss` Morale and
       * Ben gains `gain` (levels 1–4). Brat II: with 2 others, then 1.
       */
      brat: {
        others: 3,
        loss: [2, 2, 1, 1] as readonly number[],
        gain: [1, 2, 2, 3] as readonly number[],
      },
      bratII: { others: [2, 1] as readonly number[] },
      /** Willpower: once a phase, this much Morale for this much Energy and Appetite (levels 1–5). */
      willpower: {
        morale: [4, 4, 3, 3, 3] as readonly number[],
        energy: [1, 1, 1, 2, 2] as readonly number[],
        appetite: [0, 1, 1, 1, 2] as readonly number[],
      },
      /**
       * Willpower II: this much Luck (levels 1–4) at `atMorale` Morale or more;
       * from level 2, Motivated for `motivatedPhases` after Willpower; from
       * level 4, everyone on his tile too.
       */
      willpowerII: {
        atMorale: 10,
        luck: [1, 1, 2, 2] as readonly number[],
        motivatedPhases: 1,
        motivatedFrom: 2,
        everyoneFrom: 4,
      },
    },
    // ── Coco (48-hikers-games-and-gallery.md, section 4). TODO(wyatt): every number. ──
    coco: {
      /** Nocturnal: this much Luck at night (levels 1–2). */
      nocturnal: { luck: [1, 2] as readonly number[] },
      /** Nocturnal II: the chance a night without sleep costs her no Energy (levels 1–4). */
      nocturnalII: { chance: [0.25, 0.5, 0.75, 1] as readonly number[] },
      /** Nocturnal III: Motivated at the start of the night, for this many phases. */
      nocturnalIII: { phases: 1 },
      /** Mouser III: it also guards hikers this many lines from her. */
      mouserIII: { reach: 1 },
      /** Mouser IV: when Mouser stops one, Coco gains `energy` and the hiker it saved `saved` (levels 1–3). */
      mouserIV: { energy: [1, 1, 2] as readonly number[], saved: [0, 1, 2] as readonly number[] },
    },
    // ── Muffin (52-gallery-dodge-biome-games-and-muffin.md, sections 8 and 11). ──
    // The unbracketed numbers are Wyatt's (section 8); the bracketed ones are TODO(wyatt).
    muffin: {
      /** TODO(wyatt): 52 §8 and §11, his difficulty, kept at [3] for now. Never shown in the game. */
      difficulty: 3,
      /**
       * Early Cat Gets the Bird: this much Luck in the Morning, and this much
       * Morale at the start of each Morning (its levels 1–3).
       */
      earlyCat: { luck: 1, morale: [0, 1, 2] as readonly number[] },
      /** Early Cat Gets the Bird II: this many more cards in the Morning, and this many more kept (levels 1–3). */
      earlyCatII: { cards: [1, 2, 2] as readonly number[], keep: [0, 0, 1] as readonly number[] },
      /**
       * Early Cat Gets the Bird III: percentage points added to each card's
       * chance to be an Item find in the Morning, like Pirate (TODO(wyatt): 52
       * §8 and §11, [5]); its level 2 raises the Morning's Luck to `luck`.
       */
      earlyCatIII: { itemPoints: 5, luck: 2 },
      /**
       * Food Finished: when another hiker on Muffin's tile eats a food's last
       * bite, he gains that bite's Appetite. From level `firstFrom` their first
       * bite gives him `bite` Appetite; from `everyFrom`, every bite but the last.
       */
      foodFinished: { bite: 1, firstFrom: 2, everyFrom: 3 },
      /**
       * Restless: night events can't happen to Muffin while his Energy is full
       * (level 1), or at this much or more (levels 2–4). TODO(wyatt): 52 §8,
       * Wyatt's 9, 8 and 7 stay as written if his maximum is ever not 10.
       */
      restless: { atLeast: [9, 8, 7] as readonly number[] },
    },
    /**
     * Pepper, "The Troublemaker" (55-medium-fixes-caps-and-the-shop.md,
     * section 31): Trekker (Shifty, Hidden, Teleport) and Hardy
     * (Troublemaker, Always Awake). The words are in 55-game-text.md.
     */
    pepper: {
      /** TODO(wyatt): 55 §26, his difficulty, kept at [9] for now. Never shown in the game. */
      difficulty: 9,
      /**
       * Shifty: how many lines away his move reaches, with Shifty II at its
       * levels 1–3 after Shifty's 1. TODO(wyatt): 55 §33, [1, 2, 3, 4].
       */
      shifty: { range: [1, 2, 3, 4] as readonly number[] },
      /**
       * Troublemaker: what each night chance is multiplied by. Alone, his own
       * (`alone`); hikers on the tiles next to his (`nextTo`); Troublemaker II
       * at its levels 1–3, everyone on his tile (`tile`). TODO(wyatt): 55 §33,
       * [0.5], [1.1] and [0.75, 0.5, 0.25].
       */
      troublemaker: {
        alone: 0.5,
        nextTo: 1.1,
        tile: [0.75, 0.5, 0.25] as readonly number[],
      },
      /** Always Awake, level 2: Luck at Night. TODO(wyatt): 55 §33, [2]. */
      alwaysAwake: { luck: 2 },
      /**
       * Teleport: its Stuffing and how often, by level. TODO(wyatt): 55 §33,
       * [3, 2, 2] Stuffing, once a day, then once a phase at level 3.
       */
      teleport: {
        stuffing: [3, 2, 2] as readonly number[],
        per: ['day', 'day', 'phase'] as readonly ('day' | 'phase')[],
      },
    },
    /**
     * Goldie, "The Golden" (55, section 32): Support (Golden Child, Golden
     * Hand) and Crafter (Golden Crafter, Super Golden Crafter).
     */
    goldie: {
      /** TODO(wyatt): 55 §26, his difficulty, kept at [6] for now. Never shown in the game. */
      difficulty: 6,
      /**
       * Golden Child: Luck for every hiker on his tile at levels 1–3, while
       * his Morale is at least `atMorale` (0: always); the Luck falls back to
       * the first number below it. Golden Child II: Quality at its levels 1–2.
       * TODO(wyatt): 55 §33, [1, 2, 2], [0, 10, 8] and [1, 2].
       */
      goldenChild: {
        luck: [1, 2, 2] as readonly number[],
        atMorale: [0, 10, 8] as readonly number[],
        quality: [1, 2] as readonly number[],
      },
      /**
       * Golden Hand at levels 1–3: more flips when he crafts, more cards when
       * he scavenges. TODO(wyatt): 55 §33, [1, 1, 2] and [0, 1, 1].
       */
      goldenHand: {
        flips: [1, 1, 2] as readonly number[],
        cards: [0, 1, 1] as readonly number[],
      },
      /**
       * Golden Crafter and Super Golden Crafter: what levels 2–4 cost, and the
       * Quality limit of the tier's rolled types (then with the II upgrade at
       * levels 1 and 2). TODO(wyatt): 55 §33, [1, 2, 3] and [2, 3, 5].
       */
      crafter: {
        levelCost: [1, 2, 3] as readonly number[],
        qualityLimit: [2, 3, 5] as readonly number[],
      },
    },
    /**
     * Mindy (55-medium-fixes-caps-and-the-shop.md, section 28): Leader (Best
     * Friend), Smith (First Aid, Seen Some Things, Field Medic) and Support
     * (Live Laugh Love). The words are in 55-game-text.md.
     */
    mindy: {
      /** TODO(wyatt): 55 §26, her difficulty, kept at [5] for now. Never shown in the game. */
      difficulty: 5,
      /**
       * Best Friend: the Appetite off a Move All she leads; the Energy she
       * (level 2) and the hiker she brings (level 4) gain; how many others she
       * can bring for it (Best Friend, then Best Friend III at levels 1–2).
       * TODO(wyatt): 55 §33, [1], [1], [1] and [1, 2, 3].
       */
      bestFriend: {
        appetiteOff: 1,
        energy: 1,
        broughtEnergy: 1,
        maxBrought: [1, 2, 3] as readonly number[],
      },
      /**
       * Medical tools: how much likelier in her tool deals (Seen Some Things,
       * then level 3), the Quality they get (level 2), the cards revealed
       * (level 4), and Field Medic's extra use. TODO(wyatt): 55 §33, [3, 6],
       * [1], [2] and [1].
       */
      medical: { weight: [3, 6] as readonly number[], quality: 1, flips: 2, uses: 1 },
      /**
       * Live Laugh Love: the chance at each phase's start (levels 1–4), and
       * what it gives (then Live Laugh Love III at levels 1–2). TODO(wyatt):
       * 55 §33, [0.1, 0.2, 0.3, 0.4] and [1, 2, 3].
       */
      liveLaughLove: {
        chance: [0.1, 0.2, 0.3, 0.4] as readonly number[],
        amount: [1, 2, 3] as readonly number[],
      },
    },
    /**
     * Wywee (55, section 29): Trekker (Trooper, Super Trooper) and Controller
     * (Dictator, LAH!); Scout (Hike and Seek, Seeker) from 58, section 5.
     */
    wywee: {
      /** TODO(wyatt): 55 §26, his difficulty, kept at [2] for now. Never shown in the game. */
      difficulty: 2,
      /** Trooper, level 2: Morale for each special line he crosses. TODO(wyatt): 55 §33, [1]. */
      trooper: { morale: 1 },
      /**
       * Trooper II: the Morale he needs for a line to change (levels 1, then
       * 2–4). TODO(wyatt): 55 §33, [10, 8].
       */
      trooperII: { atMorale: [10, 8] as readonly number[] },
      /** Super Trooper: paved crossings a phase that keep a turn. TODO(wyatt): 55 §33, [3]. */
      superTrooper: { perPhase: 3 },
      /**
       * Dictator: its Energy by level, the cards and flips it gives, the Luck
       * (level 3), and its uses a phase (then with Dictator III). TODO(wyatt):
       * 55 §33, [3, 2, 2, 1], [2], [2], [1] and [1, 2].
       */
      dictator: {
        energy: [3, 2, 2, 1] as readonly number[],
        cards: 2,
        flips: 2,
        luck: 1,
        uses: [1, 2] as readonly number[],
      },
      /** LAH!: its Appetite by level, and its uses a phase. TODO(wyatt): 55 §33, [3, 2, 1] and [1, 2]. */
      lah: { appetite: [3, 2, 1] as readonly number[], uses: [1, 2] as readonly number[] },
      /**
       * Hike and Seek (58-hikers-unlocks-and-crafters.md, section 5): what
       * slipping away from the others gives him, at its level 2 (Energy) and
       * level 3 (Appetite too). TODO(wyatt): 58 §24, +1 Energy, +1 Appetite.
       */
      hikeAndSeek: { energy: 1, appetite: 1 },
      /** Seeker: once a day, then (level 3) once a phase. TODO(wyatt): 58 §24, a day → a phase. */
      seeker: { per: ['day', 'day', 'phase'] as readonly ('day' | 'phase')[] },
    },
    /**
     * Graduate Mom (55, section 30): Academic (Academic Weapon), Moneymaker
     * (Supply and Demand, Insider Trading) and Packer (Surplus Seller, Long
     * Distance Logistics).
     */
    graduateMom: {
      /** TODO(wyatt): 55 §26, her difficulty, kept at [5] for now. Never shown in the game. */
      difficulty: 5,
      /**
       * Academic Weapon: its Energy, and how long its Inspired lasts (then
       * with Academic Weapon II at levels 1–2). TODO(wyatt): 55 §33, [1], and
       * 1 phase, 2 phases, 1 day.
       */
      academicWeapon: {
        energy: 1,
        lasts: [
          { n: 1, unit: 'phases' },
          { n: 2, unit: 'phases' },
          { n: 1, unit: 'days' },
        ] as readonly { n: number; unit: 'phases' | 'days' }[],
      },
      /**
       * Supply and Demand: the caps an in-demand resource pays her (levels
       * 1–2); Supply and Demand II: more in demand (levels 1–2). TODO(wyatt):
       * 55 §33, [1, 2] and [1, 2].
       */
      supplyAndDemand: {
        caps: [1, 2] as readonly number[],
        moreInDemand: [1, 2] as readonly number[],
      },
      /** Insider Trading: its Energy by level. TODO(wyatt): 55 §33, [5, 4, 3]. */
      insiderTrading: { energy: [5, 4, 3] as readonly number[] },
      /**
       * Surplus Seller: how many of the ones over count each time (levels
       * 1–4), the caps for each (then Surplus Seller II), and II's chance at
       * levels 1–3 for one to pay `three`. TODO(wyatt): 55 §33, [3, 4, 5, 6], [1, 2],
       * [0, 0.25, 0.5] and [3].
       */
      surplusSeller: {
        max: [3, 4, 5, 6] as readonly number[],
        caps: [1, 2] as readonly number[],
        threeChance: [0, 0.25, 0.5] as readonly number[],
        three: 3,
      },
      /** Long Distance Logistics: the caps less than the sell price (levels 1–2). TODO(wyatt): 55 §33, [1, 0]. */
      logistics: { less: [1, 0] as readonly number[] },
    },

    // ── Dec 9: Nathan, Mitchell, Leah and Prepared Wink ──────────────────────
    // 58-hikers-unlocks-and-crafters.md, sections 1 to 4 (numbers in section
    // 24). Wyatt's numbers and Claude's [guesses] alike are TODO(wyatt).
    // "once" lists how often a usable step works, by level: 'day',
    // 'twoPhases' (every `everyPhases` phases) or 'phase'.

    /** Nathan (58, section 1): Entertainer (Singer), Hardy (Strong Starter), Smith (Software Engineer). */
    nathan: {
      /**
       * Singer: its Energy and how often, by level (then Choir and Singer III
       * read it), and the Morale each hiker gains. TODO(wyatt): 58 §1, 2 → 1
       * → 0 Energy; once a day → every 2 phases → a phase; 1 Morale.
       */
      singer: {
        energy: [2, 1, 1, 0, 0] as readonly number[],
        once: ['day', 'day', 'twoPhases', 'twoPhases', 'phase'] as readonly (
          'day' | 'twoPhases' | 'phase'
        )[],
        everyPhases: 2,
        morale: 1,
      },
      /**
       * Choir: the Morale for each human on the tile, and (level 2) Happy for
       * this many phases when Nathan has `happyAt` Morale or more. TODO(wyatt):
       * 58 §1, 1 a human, 10 Morale, 1 phase.
       */
      choir: { perHuman: 1, happyAt: 10, happyPhases: 1 },
      /**
       * Singer III: how far it reaches (lines from Nathan), and the Luck it
       * gives for a phase by level. TODO(wyatt): 58 §1, the next tiles; +0, +1, +2.
       */
      singerIII: { reach: 1, luck: [0, 1, 2] as readonly number[] },
      /** Strong Starter: max Energy and Appetite by level. TODO(wyatt): 58 §1, +2/+3 and 0/+2/+3. */
      strongStarter: {
        energy: [2, 2, 3, 3] as readonly number[],
        appetite: [0, 2, 2, 3] as readonly number[],
      },
      /**
       * Strong Starter II: Quality on what he crafts or scavenges, and points
       * on the chance of a tier higher, by level. TODO(wyatt): 58 §1, +1/+2
       * Quality; [+10] then [+20] points.
       */
      strongStarterII: {
        quality: [1, 2, 2, 2] as readonly number[],
        higher: [0, 0, 0.1, 0.2] as readonly number[],
      },
      /**
       * Strong Starter III: the last biome (from 0) whose mornings count, at
       * levels 1–2, and the level it works all day everywhere. TODO(wyatt):
       * 58 §1, the second biome's, then the third's; level 3.
       */
      strongStarterIII: { morningsThrough: [1, 2] as readonly number[], everywhereAt: 3 },
      /** Software Engineer: more flips on tool deals, and tools' Quality by level. TODO(wyatt): 58 §1, +2; +0/+1/+2. */
      softwareEngineer: { flips: 2, quality: [0, 1, 2] as readonly number[] },
      /** Software Engineer II: the chance one card turned over is a tool a tier up. TODO(wyatt): 58 §1, 35/50/75/100%. */
      softwareEngineerII: { chance: [0.35, 0.5, 0.75, 1] as readonly number[] },
      /**
       * Software Engineer III: a tool card's chance to be a tier higher, and
       * (level 2 on) the chance such a card is two tiers up. TODO(wyatt): 58
       * §1, [25%], [25%], [40%]; [30%] from level 2.
       */
      softwareEngineerIII: {
        higher: [0.25, 0.25, 0.4] as readonly number[],
        twoUp: [0, 0.3, 0.3] as readonly number[],
      },
    },

    /** Mitchell (58, section 2): Challenger (Soccer Player), Moneymaker (Customer Service Voice), Chef (Wine Tasting). */
    mitchell: {
      /** Soccer Player: Appetite and Energy for beating a challenge, by level. TODO(wyatt): 58 §2, 1/1/2/2 and 0/1/1/2. */
      soccerPlayer: {
        appetite: [1, 1, 2, 2] as readonly number[],
        energy: [0, 1, 1, 2] as readonly number[],
      },
      /** Soccer Player II: the lowest tier that gives another action, by level. TODO(wyatt): 58 §2, III then II. */
      soccerPlayerII: { fromTier: [3, 2] as readonly number[] },
      /** Customer Service Voice: caps off by level (never below 1). TODO(wyatt): 58 §2, 1/2/3/5. */
      customerService: { less: [1, 2, 3, 5] as readonly number[] },
      /**
       * Knows a Guy: free items a biome, and free refreshes at a merchant by
       * level. TODO(wyatt): 58 §2, 1; 0/1/2.
       */
      knowsAGuy: { perBiome: 1, refreshes: [0, 1, 2] as readonly number[] },
      /**
       * Wine Tasting: his Wine's Quality by level, and the Morale that makes
       * it `topQuality` (0: not at that level). TODO(wyatt): 58 §2, +1/+2; 10, then 8; 5.
       */
      wineTasting: {
        quality: [1, 2, 2, 2] as readonly number[],
        fiveAtMorale: [0, 0, 10, 8] as readonly number[],
        topQuality: 5,
      },
      /**
       * Wine Tasting II (77-new-hikers-citro-tub-and-sounds.md, section 5.2;
       * II and III swapped on Dec 21): caps added when his Wine sells, by
       * level. Wyatt's: +2, then +1 a level.
       */
      wineTastingII: { caps: [2, 3, 4, 5] as readonly number[] },
      /**
       * Wine Tasting III (the old II): his Wine's chance of Lucky (else
       * Unlucky), and the Morale and Energy each sip gives, by level.
       * TODO(wyatt): 58 §2, 75%/100%; +2/+3 Morale; +1/+2 Energy.
       */
      wineTastingIII: {
        lucky: [0.75, 1, 1, 1] as readonly number[],
        morale: [2, 2, 3, 3] as readonly number[],
        energy: [0, 1, 1, 2] as readonly number[],
      },
    },

    /** Leah (58, section 3): Follower (Short, Tiny), Support (Chiropractic Assistant), Entertainer (Acts of Service). */
    leah: {
      /** Tiny: the chance she sits a challenge out, by level. TODO(wyatt): 58 §3, 15/25/35/50%. */
      tiny: { chance: [0.15, 0.25, 0.35, 0.5] as readonly number[] },
      /** Short II, level 3: another action after being brought, this often a phase. TODO(wyatt): 58 §3, once. */
      shortII: { freeActions: 1 },
      /** Chiropractic Assistant: its Energy by level, and how often (then Chiropractic Assistant II's). TODO(wyatt): 58 §3, 4/3/2/1; a biome → a day → 2 phases → a phase. */
      chiropractic: {
        energy: [4, 3, 2, 1] as readonly number[],
        once: ['day', 'twoPhases', 'phase'] as readonly ('day' | 'twoPhases' | 'phase')[],
        everyPhases: 2,
      },
      /**
       * Acts of Service: its Energy and Morale by level, how often with Acts
       * of Service II, and III's chance of Morale for the others. TODO(wyatt):
       * 58 §3, 2/2/1/1 Energy, 1/2/2/3 Morale; a day → a phase; 50% of 1.
       */
      actsOfService: {
        energy: [2, 2, 1, 1] as readonly number[],
        morale: [1, 2, 2, 3] as readonly number[],
        once: ['day', 'phase'] as readonly ('day' | 'twoPhases' | 'phase')[],
        othersChance: 0.5,
        othersMorale: 1,
      },
    },

    /** Prepared Wink (58, section 4): Leader (Coming Prepared), Scout (Always Prepared), Crafter (Follows the Instructions). */
    preparedWink: {
      /**
       * Coming Prepared: Energy for moving onto a revealed challenge, and
       * Appetite back from a Move All onto a challenge, by level.
       * TODO(wyatt): 58 §4, 2; 0/1/2/3.
       */
      comingPrepared: { energy: 2, appetite: [0, 1, 2, 3] as readonly number[] },
      /** Coming Prepared II: free Prepare costs by level. TODO(wyatt): 58 §4, 1/2/3. */
      comingPreparedII: { free: [1, 2, 3] as readonly number[] },
      /**
       * No One Left Behind: what a fail loses less of, by level (it isn't
       * sent back from level 1). TODO(wyatt): 58 §4, 1 Energy, then 1 Appetite, then 1 resource.
       */
      noOneLeftBehind: {
        energy: [0, 1, 1, 1] as readonly number[],
        appetite: [0, 0, 1, 1] as readonly number[],
        resources: [0, 0, 0, 1] as readonly number[],
      },
      /** No One Left Behind II: the share of the XP a fail still gets. TODO(wyatt): 58 §4, half, then all. */
      noOneLeftBehindII: { xpShare: [0.5, 1] as readonly number[] },
      /**
       * Always Prepared: its Energy by level; how often with Always Prepared
       * II (twice a day at level 2); III's reach in lines; IV's chance to
       * lower a challenge a tier. TODO(wyatt): 58 §4, 2 → 1; a day → twice →
       * a phase; the next tiles → 2 tiles; 15/25/35/45%.
       */
      alwaysPrepared: {
        energy: [2, 1] as readonly number[],
        once: ['day', 'day', 'phase'] as readonly ('day' | 'twoPhases' | 'phase')[],
        uses: [1, 2, 1] as readonly number[],
        reach: [1, 2] as readonly number[],
        lower: [0.15, 0.25, 0.35, 0.45] as readonly number[],
      },
      /**
       * Follows the Instructions: Quality on what he crafts from a blueprint
       * (I, II, III; IV makes it Quality 5), the last resources a blueprint's
       * recipe drops (II, III), and how many repeat levels each of I–III has.
       * TODO(wyatt): 58 §4, +1/+2/+3, 5; 1 and 2; [15] repeats, as Tinkerer.
       */
      followsInstructions: {
        quality: [1, 2, 3] as readonly number[],
        topQuality: 5,
        drops: [0, 1, 2] as readonly number[],
        repeats: 15,
      },
    },

    /**
     * Showqueen Gdog (77-new-hikers-citro-tub-and-sounds.md, section 1):
     * Academic (Showgirl), Chef (We’ll Split It), Entertainer (Table Dancer).
     * Wyatt's numbers, by the step's level.
     */
    showqueenGdog: {
      /** Showgirl: her XP for passing a challenge is times this. */
      showgirl: { times: [1.5, 1.75, 2] as readonly number[] },
      /**
       * Victory Dance: the lowest challenge tier, and Inspired's phases (0:
       * the rest of the day), by level.
       */
      victoryDance: {
        fromTier: [3, 3, 2, 2, 1] as readonly number[],
        phases: [1, 2, 2, 0, 0] as readonly number[],
      },
      /** Showgirl II: who gets Showgirl's bonus, by level. */
      showgirlII: { reach: ['tile', 'party'] as readonly ('tile' | 'party')[] },
      /** Showgirl III: the bonus becomes this, with Showgirl II's reach. */
      showgirlIII: { times: [2.5, 3] as readonly number[] },
      /**
       * We’ll Split It (food, Appetite) and II (drinks, Energy): how many
       * others on her tile share (0: every one), under this much of the stat,
       * for this much each.
       */
      splitIt: { count: [1, 2, 0] as readonly number[], below: 10, gain: 1 },
      splitItII: { count: [1, 2, 0] as readonly number[] },
      /**
       * We’ll Split It III: if the food or drink gave her more than `over`,
       * each share gets `extra` more; the best that applies counts (−1: always).
       */
      splitItIII: {
        bonus: [
          [{ over: 1, extra: 1 }],
          [
            { over: 1, extra: 1 },
            { over: 2, extra: 2 },
          ],
          [{ over: 1, extra: 2 }],
          [{ over: -1, extra: 2 }],
        ] as readonly (readonly { over: number; extra: number }[])[],
      },
      /** Table Dancer: when she drinks, everyone on her tile under this Morale gains `morale`. */
      tableDancer: { below: [6, 7, 8] as readonly number[], morale: 2 },
      /** Table Dancer II: the Morale they gain, by level. */
      tableDancerII: { morale: [3, 4] as readonly number[] },
      /** Lady Yummy Luck: each morning, at this Morale or more, a chance of this Appetite. */
      ladyYummyLuck: { atLeast: 10, chance: 0.25, appetite: [1, 2] as readonly number[] },
      /** Lady Yummy Luck II: the chance, by level. */
      ladyYummyLuckII: { chance: [0.5, 0.75, 0.85] as readonly number[] },
    },

    /**
     * Grammy Clause (85-holiday-hikers-skill-trails.md, sections 3 and 7).
     * Wyatt's numbers but where it says TODO. Each list is a value a level.
     */
    grammyClause: {
      /** Red Present: resources of one type, and the Quality added on every tier. */
      red: { cost: [5, 4, 4, 3, 3], quality: [0, 0, 1, 1, 2] },
      /** Red Present II and III: the cost at Tier II and III, and the highest Quality. */
      redII: { cost: [6, 5, 4, 3], limit: [2, 3, 4, 5] },
      redIII: { cost: [7, 6, 5, 4], limit: [2, 3, 4, 5] },
      /** Red Present IV: how many of the deal's outer rows are another type. */
      redIV: { rows: [1, 2] },
      /** Yellow Present: how many of the same resource, and pairs for Tiers II and III. */
      yellow: {
        same: 3,
        /** An item's chance to be a tier higher. TODO(wyatt): [25%], [50%]. */
        higherChance: [0, 0.25, 0.25, 0.5],
        /** The opener's Morale it takes. */
        atMorale: [10, 10, 8, 8],
      },
      yellowII: { pairs: 2, atMorale: [10, 8] },
      yellowIII: { pairs: 3, atMorale: [10, 8] },
      /** Yellow Present IV: the deal's cards are one type, then a type a row. */
      yellowIV: { grid: ['one', 'rows'] },
      /** Purple Present: different resources, the Quality added, and the flips that don't lose any. */
      purple: {
        cost: [5, 5, 5, 4, 4],
        quality: [0, 1, 1, 1, 1],
        keep2nd: [false, false, true, true, true],
        keep3rd: [false, false, false, false, true],
      },
      purpleII: { cost: [6, 6, 5, 5, 4], limit: [3, 4, 4, 5, 5] },
      purpleIII: { cost: [7, 7, 6, 6, 5], limit: [3, 4, 4, 5, 5] },
      /** Purple Present IV: how long the opener's good condition lasts. */
      purpleIV: {
        last: [
          { n: 1, unit: 'phases' },
          { n: 2, unit: 'phases' },
          { n: 1, unit: 'days' },
        ],
      },
    },
    /** Lelf (85, sections 4 and 7). Wyatt's numbers but where it says TODO. */
    lelf: {
      /** Present Peeker: the Energy to open one, her Morale, and her tile's. */
      peeker: { energy: [1, 0, 0, 0, 0], morale: [0, 0, 1, 2, 2], tile: [0, 0, 0, 0, 1] },
      peekerII: { xp: [5, 10, 15] },
      peekerIII: { flips: [1, 2, 3] },
      peekerIV: { keeps: 1 },
      /** Little Labourer: Choice cards are this much likelier. TODO(wyatt): [×2], [×3]. */
      labourer: { choiceWeight: [2, 3, 3], pickOfTheWild: [false, false, true] },
      /** Little Labourer II, off: what she picks comes doubled, or tripled. TODO(wyatt): the chances. */
      labourerII: { times: 2, tripleChance: [0, 0.25, 0.5, 0.75] },
      /** Wittle Workshop: the Quality a Green Present loses, and the resources it saves. */
      workshop: { qualityDrop: [2, 1, 1, 0], lessCost: [0, 0, 1, 1] },
      labourerIII: { resources: [1, 2] },
      /** Advent Calendar: a Quality 1, 2 and 5 chocolate's Appetite. */
      advent: { q1: [0, 1, 2, 2], q2: [1, 1, 2, 2], q5: [1, 1, 1, 2] },
      /** Advent Calendar II: 1 more bite, and how long a chocolate's condition lasts. */
      adventII: {
        bites: 1,
        last: [
          { n: 1, unit: 'phases' },
          { n: 2, unit: 'phases' },
          { n: 1, unit: 'days' },
        ],
      },
      /** Advent Calendar III: who gets no bad conditions from them. */
      adventIII: { who: ['self', 'tile', 'party'] },
      /** Advent Calendar IV: who else gets one each morning. */
      adventIV: { who: ['tile', 'party'] },
    },
    /** Redolph (85, sections 5 and 7). Wyatt's numbers but where it says TODO. */
    redolf: {
      /** Sleigh Puller: Appetite off a Move All with this many others. */
      sleigh: { less: [1, 2], with: 3 },
      /** Sleigh Puller III: whether the move again costs no Appetite, and how far it goes. */
      sleighIII: { free: [false, true, true], reach: [1, 1, 2] },
      /** Sleigh Puller IV: how far the ride goes, and how often. */
      sleighIV: { reach: 2, per: ['biome', 'day'] },
      /** Red Nose: a tile's chance each phase. TODO(wyatt): [45%] to 100%. */
      noseChance: [0.45, 0.55, 0.65, 0.75, 1],
      /** Red Nose II: a red ! tile's chance to show its challenge. TODO(wyatt): [25%] to [85%]. */
      noseIIChance: [0.25, 0.45, 0.65, 0.85],
      /** Stuffed Stocking: more items and resources. */
      stocking: { items: [1, 1, 2, 2], resources: [0, 2, 2, 5] },
      /** Express Delivery: 1 tile, then Express Delivery III's. */
      express: 1,
      expressReach: [2, 3, Infinity],
    },
    /** The Grinch (85, sections 6 and 7). Wyatt's numbers but where it says TODO. */
    grinch: {
      feaster: { appetite: 2, energy: [0, 1] },
      /** Feaster II: more from food of Quality 1; III: up to this Quality. */
      feasterII: { appetite: [1, 1, 2], energy: [0, 1, 1], upTo: 1 },
      feasterIII: { upTo: [2, 3] },
      /** Feaster IV: the chance a bite isn't used up. TODO(wyatt): [15%], [25%], [35%]. */
      feasterIV: { quality: 1, keepBite: [0, 0.15, 0.25, 0.35] },
      slop: { quality: [3, 4, 5] },
      slopII: { morale: [1, 2, 3] },
      black: { quality: [1, 2, 3] },
      grouch: { atLeast: [10, 9, 8] },
      grouchII: { atMost: [0, 1, 2] },
      /** Rotten: Luck at Morale 0 and at 10. TODO(wyatt): Levels 3 and 4 (85, section 6.5). */
      rotten: {
        atZero: [2, 3, 3, 3],
        atTen: [-2, -2, -1, -1],
        floorFromFive: [false, false, false, true],
      },
      pheromones: { morale: [0, 1, 2, 2], energy: [0, 0, 0, 1] },
    },
    /**
     * Modern Art Erin (77, section 2): Scout (Beautiful View), Moneymaker (Art
     * Gallery), Crafter (Up to Interpretation). Wyatt's numbers but where it
     * says TODO.
     */
    modernArtErin: {
      /** Her place in the hidden difficulty. TODO(wyatt): 77 §2, [5]. */
      difficulty: 5,
      /**
       * Beautiful View: how many challenges Binoculars show when she uses
       * them, by level (0: as the Binoculars say). TODO(wyatt): 77 §2.1, [2] then [1].
       */
      beautifulView: { options: [0, 2, 1] as readonly number[] },
      /** Beautiful View II: more uses on the Binoculars she crafts. */
      beautifulViewII: { uses: [1, 2, 3, 4] as readonly number[] },
      /** Gorgeous View: the Linescan recipe's last spaces she drops, by level. */
      gorgeousView: { drops: [0, 1, 2, 3] as readonly number[] },
      /** Gorgeous View II: more uses on the Linescans she crafts. */
      gorgeousViewII: { uses: [1, 2, 3] as readonly number[] },
      /** Art Gallery: each dealt card's chance to start face up. */
      artGallery: { chance: [0.15, 0.25, 0.35, 0.45, 0.5] as readonly number[] },
      /** Art Gallery II: face-up cards' Quality, and chance on top of Art Gallery's. */
      artGalleryII: {
        quality: [1, 1, 2, 2, 3, 3] as readonly number[],
        chance: [0, 0.15, 0.15, 0.3, 0.3, 0.5] as readonly number[],
      },
      /** Art Auction: the types that sell for more, one more a level, and for this much. */
      artAuction: {
        types: ['clothes', 'shelter', 'food', 'tool'] as readonly (
          'clothes' | 'shelter' | 'food' | 'tool'
        )[],
        caps: 1,
      },
      /** Art Auction II: the caps, by level. */
      artAuctionII: { caps: [2, 3, 5] as readonly number[] },
      /** Up to Interpretation: the changed card's Quality change, by level. */
      upToInterpretation: { quality: [-2, -1, 0] as readonly number[] },
      /** Up to Interpretation II: how many cards change, by level. */
      upToInterpretationII: { count: [2, 3, 4] as readonly number[] },
      /** Up to Interpretation III: more chance of a tier higher for the cards that didn't change. */
      upToInterpretationIII: { higher: [0.25, 0.5, 0.75] as readonly number[] },
      /** Up to Interpretation IV: changed cards' tiers up, and Quality 5 from level 2. */
      upToInterpretationIV: { tiers: 1, quality5: [false, true] as readonly boolean[] },
    },
  },

  /**
   * Phone mode (60-phone-controls.md). Sizes are CSS px unless they say
   * otherwise.
   */
  phone: {
    /**
     * How are you playing? (§1) in the split look (62-posters-covers-and-colors.md,
     * section 3; prototype docs/mockups/dec11/tools/zzPick.tsx). Shares of
     * the window, as the screen sizes to the window, not the stage.
     */
    pick: {
      /**
       * The dashed line between the halves runs from this share of the height
       * to this one (held upright, of the width). TODO(wyatt): [16%] and [84%], Wyatt's.
       */
      lineFrom: 0.16,
      lineTo: 0.84,
      /** While one half is lit (hovered, or reached with the arrow keys), the other dims to this. TODO(wyatt): [50%], Wyatt's. */
      dim: 0.5,
      /** The lit half's icon grows this much and lifts this share of the height. TODO(wyatt): 1.07 and 1%, the prototype's. */
      grow: 1.07,
      lift: 0.01,
      /**
       * Held upright, sized by the width as well (Claude's call): the icon at
       * most this share of the height or of the width tall, the name at most
       * this share of the width, and this share of the height kept free
       * under the halves for the bottom line. TODO(wyatt): 0.16, 0.34, 0.11 and 0.09, Claude's call.
       */
      upright: { iconHeight: 0.16, iconWidth: 0.34, name: 0.11, footRoom: 0.09 },
    },
    /** Settings → Controls' Stick size: Big draws the sticks this much bigger (§2). TODO(wyatt): [1.25], Claude's call. */
    bigStick: 1.25,
    /**
     * Lighter effects (63-phone-patch.md, sections 1–3): Settings → Controls,
     * AUTO on in Phone mode.
     */
    lighter: {
      /** The swirl and the Trading Post's rays draw at most this many frames a second (every other frame). TODO(wyatt): [30]. */
      fps: 30,
      /**
       * A frame comes due this share of a frame's time early, so a 60 Hz
       * screen draws every other frame however its frames jitter. TODO(wyatt): 0.2, Claude's call.
       */
      frameSlack: 0.2,
      /** Opening a pack: the dust and light canvases at this share of their size (800 × 500), scaled up by CSS. TODO(wyatt): ½, the spec's. */
      canvasScale: 0.5,
      /** Opening a pack: this share of the dust motes, and of the sparks. TODO(wyatt): [½] and [½]. */
      motes: 0.5,
      sparks: 0.5,
      /** Opening a pack: this many fewer ribbons (Common then has none). TODO(wyatt): [2]. */
      ribbonsFewer: 2,
    },
    /** Turn your phone sideways: the phone outline turns once per this long (s, §3). TODO(wyatt): 2.4, Wyatt's. */
    turnLoopSec: 2.4,
    /**
     * PLAY SIDEWAYS ANYWAY (63-phone-patch.md, section 16), with motion
     * allowed: the game turns to the phone's top once the phone leans this
     * far that way (`deviceorientation`'s gamma, degrees from flat); flatter
     * than that it keeps the way it was. TODO(wyatt): 30, Claude's call.
     */
    sideways: { gammaDeg: 30 },
    /** Typing: the focused field scrolls into view once the keyboard is up, this long after (ms, §4). TODO(wyatt): [300], Claude's guess. */
    keyboardWaitMs: 300,
    /**
     * The phone layer (§5): the scene as tall as the screen allows, a strip
     * each side for the thumbs. A strip is never under this many px usable:
     * the scene shrinks first (an iPhone SE). TODO(wyatt): [112], Wyatt's.
     */
    minStripPx: 112,
    /** The scene's hint, at the top of the left strip (CSS px, §5). TODO(wyatt): [11], Wyatt's. */
    hintPx: 11,
    /**
     * The trail and the menus by touch (§9–§11). The long-press itself is
     * `BALANCE.ui.longPressMs` ([0.45 s], today's card preview), and a double
     * tap in Hiker Select is `gesture` below ([320 ms], [30] px).
     */
    trail: {
      /** A press becomes a drag past this far (screen px, §9). The computer stays at 6. TODO(wyatt): [8], Wyatt's. */
      dragStartPx: 8,
      /** A drop spot takes a drop this far outside where it's drawn (screen px, §9). TODO(wyatt): [12], Wyatt's. */
      dropSlopPx: 12,
      /** A long-press: the finger may drift this far and still count (screen px). TODO(wyatt): [10], today's card preview. */
      holdSlopPx: 10,
      /** The stack handle (§11): drawn this big, and this big to touch (stage px). TODO(wyatt): [20] and [36], Wyatt's. */
      handlePx: 20,
      handleTouchPx: 36,
      /** A pinch zooms only once the fingers are this far apart (screen px). TODO(wyatt): [24], Claude's guess. */
      pinchMinPx: 24,
    },
    /**
     * The stick (§6). TODO(wyatt): every number here is in brackets in spec 60,
     * and the smoother stick's in 63-phone-patch.md, sections 9 and 10.
     */
    stick: {
      /** The ring and the knob across (px, before Stick size). */
      ringPx: 104,
      knobPx: 46,
      /** Fixed: this far up from the bottom of its strip (px). */
      upPx: 18,
      /**
       * The middle that does nothing (share of the reach), every stick.
       * TODO(wyatt): [0.08] (63, §9.2; was 0.12).
       */
      deadZone: 0.08,
      /** The push that counts as all the way (share of the reach). */
      allTheWay: 0.9,
      /** Let go: the knob springs back this fast (s). */
      springSec: 0.08,
      /** A game built on keys, eight ways or left and right only: an axis past this push holds its key. */
      keyAxis: 0.4,
      /**
       * Four-way games (Berry Patch, Corral): the bigger axis past this push
       * holds its way. TODO(wyatt): [0.25] (63, §9.2; was the eight-way 0.4).
       */
      keyAxisFour: 0.25,
      /**
       * Four ways, no flicker: the way held changes only once the thumb is
       * this far past the diagonal into the new way (degrees). TODO(wyatt): [10] (63, §9.3).
       */
      turnDeg: 10,
      /**
       * Early turns (Berry Patch, Corral): a way pushed this long before the
       * hiker can turn into it still turns them (s, game time). TODO(wyatt): [0.2] (63, §9.4).
       */
      earlySec: 0.2,
      /**
       * Float: the area that takes the thumb reaches this share of the game's
       * width into the game, on its side (not with gestures on the game).
       * TODO(wyatt): [20%] (63, §10).
       */
      floatReach: 0.2,
    },
    /**
     * AIM: TAP · STICK (63-phone-patch.md, section 11): Hailstorm, Ember Watch
     * and Squirrel Theft. STICK: the left strip's AIM stick moves an aim mark,
     * the right strip's tall THROW (Rafting's paddle size) throws where it is.
     */
    aim: {
      /** All the way, the mark moves this fast (scene units a second). TODO(wyatt): [180]. */
      speed: 180,
      /**
       * Hailstorm aims by angle: with the mark this close to the hiker the
       * angle stays as it was (scene units). TODO(wyatt): 6, Claude's call.
       */
      hailNearPx: 6,
      /** Squirrel Theft's mark starts here (scene units; the gallery's middle). TODO(wyatt): Claude's call. */
      squirrelStart: { x: 160, y: 110 },
    },
    /** Bigger buttons on a phone (63-phone-patch.md, section 13). */
    bigger: {
      /** Broken Trail Signs (Traildle): each sign's ▲, ▼ and digit this much bigger. TODO(wyatt): [1.5]. */
      traildleSigns: 1.5,
      /**
       * Traildle: the digit strip (with ENTER, BACK and the legend) moves
       * down to this far under the bigger signs (scene units), never higher
       * than the computer's. TODO(wyatt): 2, Claude's call.
       */
      traildleStripGap: 2,
      /** Campfire Sing-Along: each lane's pad along the bottom, this share of the height. TODO(wyatt): [30%]. */
      singAlongPad: 0.3,
      /** Campfire Sing-Along: a tapped pad stays lit this long (s, real time). TODO(wyatt): 0.15, Claude's call. */
      singAlongLitSec: 0.15,
    },
    /** The buttons across (px, §6). TODO(wyatt): every number here is in brackets in spec 60. */
    button: {
      roundPx: 66,
      jumpPx: 78,
      catchPx: 82,
      /** Rafting's paddles: wide and tall. */
      tallPx: [96, 150] as const,
    },
    /** What a finger on the game did (§6). TODO(wyatt): every number here is in brackets in spec 60. */
    gesture: {
      /** A tap: less movement than this (px), shorter than this (ms). */
      tapPx: 10,
      tapMs: 250,
      /** A swipe: at least this far (px) within this long (ms). */
      swipePx: 24,
      swipeMs: 300,
      /** A double tap: two taps this close in time (ms) and place (px). */
      doubleMs: 320,
      doublePx: 30,
      /**
       * The ranger stations' double tap, and Abandoned's double-click on a
       * computer (64-touch-reworks.md, section 5): two within this long (ms)
       * run there (Abandoned only; in Bountiful a second tap walks as the
       * first). Was Abandoned's own; its clicks also count within this many
       * cells of each other. TODO(wyatt): [350] ms, [1] cell (today's).
       */
      stationDoubleMs: 350,
      stationDoubleCells: 1,
      /** A hold: pressed past this long (ms). */
      holdMs: 150,
    },
    /** The challenge pop-up on a phone (§7). TODO(wyatt): every number here is in brackets in spec 60. */
    popup: {
      /** Body text and labels (CSS px). */
      textPx: 15,
      labelPx: 12,
      /** Buttons at least this tall (CSS px). */
      buttonPx: 44,
      /** The demo's screen: this share of the sheet's height (4:3). Spec 60 gives 60%. */
      demoShare: 0.6,
      /** The demo's controls under it, drawn this much smaller (Claude's call). */
      demoControls: 0.45,
    },
    /** Screens on a phone, and no blank moments (63-phone-patch.md, sections 6–8). */
    screens: {
      /**
       * Prepare (§6): the list of cards fades out over this much at the bottom
       * while there's more below (CSS px). TODO(wyatt): 28, Claude's call.
       */
      prepareFadePx: 28,
      /** PLAY on a phone (§8): the phone layer fades in over this long (s). TODO(wyatt): [0.18]. */
      layerFadeSec: 0.18,
      /** Anything that can take a moment to show fades in over this long (s, §8). TODO(wyatt): [0.2]. */
      fadeSec: 0.2,
      /** Still not ready this long after it opens, it shows the loading mark (s, §8). TODO(wyatt): [0.4]. */
      markAfterSec: 0.4,
      /**
       * The loading mark (§8): three pixel dots, each lit in turn for this long
       * (s), this big and this far apart (CSS px, whatever the stage's scale).
       * With reduced motion they stay lit. TODO(wyatt): 0.3, 7 and 5, Claude's call.
       */
      mark: { dotSec: 0.3, dotPx: 7, gapPx: 5 },
    },
    /** The Search and Puzzle games on a phone (§8, §8.1, §8.2, §8.6). */
    search: {
      /** The flashlight games (§8.1): Spooky Ghost!, Find the Object, Resource Memory, Safari. */
      light: {
        /** FINGER: the light's middle sits this far above the finger (scene px). TODO(wyatt): [28], Claude's call. */
        abovePx: 28,
        /** FINGER: the light glides there in about this long (s; 95% of the way). TODO(wyatt): [0.06], Claude's call. */
        glideSec: 0.06,
        /** STICK: all the way moves the light this fast (scene px a second; the field in about 2 s). TODO(wyatt): [140], Claude's call. */
        stickSpeed: 140,
        /**
         * FINGER (63-phone-patch.md, section 14): the light moves only once
         * the finger has been held this long (s) or moved this far (screen
         * px from where it came down), so a quick tap leaves it where it
         * was. TODO(wyatt): [0.15] and [8].
         */
        holdSec: 0.15,
        movePx: 8,
      },
      /** Minefield, Thin Ice and Trail Map (§8.6): the toggle springs back to its first half after this many taps. TODO(wyatt): [1], Claude's call. */
      toggleTaps: 1,
      /** Trail Map: a press held this long turns a tile back (s; Minefield and Thin Ice have their own). TODO(wyatt): [0.4], Claude's guess (as theirs). */
      longPressSec: 0.4,
    },
    /** Dodge on a phone (§8.3). */
    dodge: {
      /** DRAG: the heart moves this much more than the finger (like a trackpad). TODO(wyatt): [1.2], Claude's call. */
      dragGain: 1.2,
      /** DRAG: at most this many seconds of movement wait to catch up with a quick finger. TODO(wyatt): 0.25, Claude's guess. */
      dragCatchUpSec: 0.25,
    },
    /** The Move games on a phone (§8, "Move"; §8.7, §8.9). */
    move: {
      /** Train!: the RUN stick pushed up or down past this hops a track, once per push (§8). TODO(wyatt): [0.6], Wyatt's. */
      train: {
        hopPush: 0.6,
        /** It can hop again once the stick comes back under this. TODO(wyatt): [0.3], Claude's call. */
        rearm: 0.3,
      },
      /** Hailstorm: after a tap's throw, the aim line flashes this long (s, §8.7). TODO(wyatt): [0.2], Claude's call. */
      hailstorm: { flashSec: 0.2 },
      /**
       * Leaf Raker: the RAKE stick aims the rake as a pointer this far from the
       * screen's middle (scene units; past the aim's dead middle). TODO(wyatt): [60], Claude's call.
       */
      leafRaker: { rakeFar: 60 },
    },
    /** The Reaction and rhythm games on a phone (60-phone-controls.md, section 8). */
    reaction: {
      incomingBike: {
        /**
         * The share of bikes whose bubble asks for a double tap, Tiers I to V
         * (§8.4). `two` and `twoKeys` are the shares of two and three swipes
         * in a row on a phone. TODO(wyatt): [0, 0.3, 0.25, 0.2, 0.2], Wyatt's.
         */
        doubleTap: [0, 0.3, 0.25, 0.2, 0.2] as const,
        /**
         * Each swipe of a combo comes within this of the last (s, §8.4); later,
         * the combo starts over. TODO(wyatt): [0.6], Wyatt's; starting over is Claude's call.
         */
        comboGapSec: 0.6,
        /** The demo bot's next swipe of a combo comes this soon after its last (s). TODO(wyatt): [0.15, 0.35], Claude's call. */
        botComboSec: [0.15, 0.35] as const,
      },
      /**
       * Fallen Branch: a back-and-forth swipe is a stroke at each change of
       * direction, once the finger has come back this far (scene units) from
       * the farthest it went, so a shake isn't a stroke (§8.8). TODO(wyatt):
       * [10], the swipe's number until now (it was in the component).
       */
      fallenBranch: { strokeTravel: 10 },
      /** In the pop-up's demo, the strip's button the bot just pressed stays lit this long (s). TODO(wyatt): [0.15], Claude's call. */
      mirrorSec: 0.15,
    },
    /**
     * The touch reworks (64-touch-reworks.md, Part C): new picks on the
     * pop-up's switch. Berry Patch and Corral's SWIPE and Leaf Raker's DRAG
     * use the gestures' own numbers (`gesture` above) and the games' own
     * (Leaf Raker's `walk` [70] and `reach` [26]).
     */
    touch: {
      /** Cocoa Counter's TAP (§6). */
      cocoa: {
        /**
         * A tap this close to a brewer's box (scene units) picks it, and a tap
         * this far above or below a counter picks the counter (the nearest
         * one where they overlap). TODO(wyatt): [10].
         */
        reach: 10,
        /** Swipes made on the way to a spot, kept and done on arrival, in order: at most this many. TODO(wyatt): [3]. */
        keep: 3,
      },
      /**
       * Bigger pieces, lifted (§11, phone only): Pack It Up, Snagged Pack,
       * Picture Puzzle and Cracked Pots. Screen px are turned into scene
       * units by the phone layer's px a scene unit (about 1.55 on an iPhone 15).
       */
      pieces: {
        /** While a finger drags a piece, it's drawn this far above the finger (screen px). TODO(wyatt): [30]. */
        liftPx: 30,
        /** A finger on no piece picks the nearest one within this (screen px). TODO(wyatt): [12]. */
        pickPx: 12,
        /** Pack It Up: the tray. */
        packItUp: {
          /** The tray's pieces at this share of the pack's cell. TODO(wyatt): [¾]. */
          cell: 0.75,
          /** Packed by shape in rows, this far apart (scene units). TODO(wyatt): [6]. */
          gap: 6,
          /**
           * The title on top takes this much of the tray (scene units), and
           * the pieces keep this far inside its edges. TODO(wyatt): 12 and 6, Claude's call.
           */
          titleRoom: 12,
          inset: 6,
          /**
           * The tray's cell is a whole number of units (¾ of the pack's,
           * rounded down) so the pixel art stays crisp. If a tray's pieces
           * can't all fit, it shrinks a unit at a time until they do, never
           * under this. TODO(wyatt): 6, Claude's call.
           */
          smallest: 6,
          /** With the biggest piece in the sack, the tray's pieces stop above its line (scene y). TODO(wyatt): 172, Claude's call. */
          sackLine: 172,
        },
        /** Snagged Pack: the board. */
        snaggedPack: {
          /** The board as big as the scene allows, aiming for cells this big (screen px). TODO(wyatt): [40]. */
          cellPx: 40,
          /** The cell under the finger gets a ring this many cells across, round the fingertip. TODO(wyatt): [1.5]. */
          ringCells: 1.5,
          /**
           * The board's top, and the room kept under it for its line (two
           * lines when every cell needs a rope), above the hikers' bar at
           * 203 (scene units). TODO(wyatt): 23, 9 and 13, Claude's call.
           */
          top: 23,
          under: 9,
          underFill: 13,
        },
        /** Cracked Pots: the box of shards on a phone. */
        crackedPots: {
          /**
           * The box takes all the room between the two pots (the left pot ends
           * at 98, the right one starts at 222) and down to the hikers' bar
           * (scene units). TODO(wyatt): Claude's call.
           */
          box: { left: 101, top: 34, right: 219, bottom: 199 },
          /** The shards lie this far apart in their rows (scene units). TODO(wyatt): 2, Claude's call. */
          gap: 2,
        },
      },
      /** The pop-up's demo: the bot's input in the new picks (§13). */
      demo: {
        /** A tap ring or a swipe arrow shows this long (s, real time). TODO(wyatt): 0.6, Claude's call. */
        markSec: 0.6,
        /** At most this many show at once (the oldest go first). TODO(wyatt): 4, Claude's call. */
        marks: 4,
        /** A swipe arrow's length (scene units). TODO(wyatt): 22, Claude's call. */
        arrow: 22,
        /**
         * Trails: the bot's aim this far (scene units) or more to one side of
         * the hiker lights that side's button. TODO(wyatt): 3, Claude's call.
         */
        trailsBand: 3,
      },
      /** The ranger stations' TAP (§5). */
      station: {
        /**
         * The thing nearest a tap within this many cells counts as tapped: a
         * piece of furniture, a door or stairs, the open back door. TODO(wyatt): [1.5].
         */
        pick: 1.5,
        /** The piece the hiker's headed for blinks its outline this many times a second. TODO(wyatt): [2]. */
        blinkHz: 2,
        /**
         * A floor target's ring fades over the hiker's last this many cells
         * to it (Claude's call). TODO(wyatt): [2].
         */
        ringFadeCells: 2,
      },
    },
    /**
     * The phone stage (70-phone-hike.md, section 2): in Phone mode with the
     * Phone layout setting on NEW, the hike is laid out on a stage this tall,
     * as wide as the safe area allows, in place of the 1600 × 1000 stage.
     * Stage px. The rules for the phone layout's own parts are here too.
     */
    layout: {
      /** The phone stage's height. TODO(wyatt): [440], spec 70 §2. */
      stageHeight: 440,
      /** Its width follows the safe area's, kept between these. TODO(wyatt): [760] and [1000], spec 70 §2. */
      minWidth: 760,
      maxWidth: 1000,
      /** Text at least this big; body text this big. TODO(wyatt): [13] and [15], spec 70 §2. */
      textPx: 13,
      bodyPx: 15,
      /** Anything tapped is at least this big on its short side. TODO(wyatt): [48], spec 70 §2. */
      tapPx: 48,
      /** The gap between tapped neighbours. TODO(wyatt): [6], spec 70 §2. */
      gapPx: 6,
      /** The gap from the stage's edge. TODO(wyatt): [8], spec 70 §2. */
      edgePx: 8,
    },
    /** The hike on the phone stage (70-phone-hike.md, sections 3–12). Stage px. */
    hike: {
      /**
       * The free area (§8): the stage less the strip, the top row and the
       * bottom row, x from `left` to the stage's width less `rightGap`, y from
       * `top` to `bottom`. The camera frames it (§10) and the wheel opens in
       * it. TODO(wyatt): 122, 68, 64 and 376, spec 70 §8.
       */
      free: { left: 122, rightGap: 68, top: 64, bottom: 376 },
      /**
       * The zoom on the phone layout (§10): the phone stage draws the map
       * about 2.15× bigger than the old stage at the same zoom, so these are
       * 0.65×, 1.4× and 3× today's phone. TODO(wyatt): [0.3], [0.64] and [1.4], spec 70 §10.
       */
      zoom: { min: 0.3, start: 0.64, max: 1.4 },
      /**
       * While a gesture moves the map (74-stamps-daily-and-pass-and-play.md,
       * section 5.2): the world gets `will-change` on the first move and
       * loses it `gestureEndMs` after the gesture (or its fling) ends, on
       * every device; on the phone stage the water skips its frames and
       * starts again `waterResumeMs` after. TODO(wyatt): [500] and [300],
       * spec 74 §5.2.
       */
      gestureEndMs: 500,
      waterResumeMs: 300,
      /**
       * A quick one-finger touch pan coasts after the finger lifts (Wyatt,
       * Dec 20; spec 74 §5.2): its speed is read from the moves in the last
       * `sampleMs` (a lift slower than `minPxPerSec` doesn't coast), capped
       * at `maxPxPerSec` stage px a second, halving every `halfLifeMs`, and it
       * stops under `stopPxPerSec` or at the sheet's edge. A mouse drag
       * doesn't coast. TODO(wyatt): [3000] is spec 74's; [100], [200], [150]
       * and [20] are Claude's.
       */
      fling: {
        maxPxPerSec: 3000,
        sampleMs: 100,
        minPxPerSec: 200,
        halfLifeMs: 150,
        stopPxPerSec: 20,
      },
      /**
       * The top row (§3): the party chip at left 8, the day pill centred, the
       * caps chip with its right edge `capsRightGap` from the stage's right,
       * the trail log's book `logRightGap` from it, ☰ at right 8; all `height`
       * tall. The extra chips (Black Diamond's party injuries, Endless rows,
       * the Perfection tracker) sit centred at `extrasTop`, `extrasHeight`
       * tall, only when they apply; the turn note and ✕ CANCEL sit at
       * `toastTop`, or `toastUnderExtras` under them. The caps chip's
       * Abundance bar is `capsBar` wide (the mock's). Spec 70 §3's table.
       */
      top: {
        height: 48,
        partyWidth: 200,
        dayWidth: 244,
        capsWidth: 136,
        capsBar: 52,
        capsRightGap: 114,
        logRightGap: 60,
        extrasTop: 62,
        extrasHeight: 36,
        toastTop: 64,
        toastUnderExtras: 104,
      },
      /**
       * The bottom row (§3): GROUP at left 8, top `groupTop` (`groupWidth` ×
       * `groupHeight`); zoom + and − at right 8, tops `zoomTops`, `zoomSize`
       * square; the map tools from `toolsLeft` at `rowTop`, `toolsStep` apart,
       * `toolWidth` × `toolHeight`; the next step centred between the tools
       * and END, up to `nextMaxWidth` × `nextHeight`, `nextGap` from each; the
       * encounter buttons at `encountersTop` while the next step shows (else
       * in its place); END at right 8, top `endTop`, `endWidth` × `endHeight`.
       * TODO(wyatt): the tools' [70] apart, spec 70 §3; the rest from §3's table,
       * but `nextGap` (10, the room each side of the next step) isn't in the spec.
       */
      bottom: {
        groupTop: 362,
        groupWidth: 106,
        groupHeight: 52,
        zoomTops: [260, 316],
        zoomSize: 52,
        toolsLeft: 124,
        rowTop: 380,
        toolsStep: 70,
        toolWidth: 64,
        toolHeight: 52,
        nextMaxWidth: 300,
        nextHeight: 52,
        nextGap: 10,
        encountersTop: 320,
        endTop: 376,
        endWidth: 212,
        endHeight: 56,
      },
      /**
       * The party strip (§4): paper tags at left `left` from `top`, `tileWidth`
       * × `tileHeight`, `gap` apart; the portrait `portrait` square on the
       * party color, three upright bars `barWidth` wide beside it. Selected,
       * a tag slides `selectedSlide` right. More than 4 hikers share `top` to
       * `bottom`: min(tileHeight, (bottom − top − gap × (n − 1)) / n) tall, the
       * portrait `portraitLess` less; under `scrollUnder` tall the strip
       * scrolls (at that height). A tap on a hiker off screen glides the map
       * to them in `glideMs`.
       * TODO(wyatt): [106] × [68], [6] apart, portrait [56], bars [8], slide [6],
       * scrolls under [48], glide [250] ms, spec 70 §4.
       */
      strip: {
        left: 8,
        top: 64,
        bottom: 356,
        tileWidth: 106,
        tileHeight: 68,
        gap: 6,
        portrait: 56,
        portraitLess: 12,
        barWidth: 8,
        selectedSlide: 6,
        scrollUnder: 48,
        glideMs: 250,
      },
      /**
       * The turn card (§5): right 8, top `top`, `width` × `height`; the
       * portrait a `portrait` px circle; the name `namePx`, shrunk down to
       * `nameMinPx` for long names. Spec 70 §5's numbers.
       */
      turnCard: { top: 64, width: 236, height: 76, portrait: 54, namePx: 16, nameMinPx: 13 },
      /**
       * Online co-op (87-online-co-op.md, section 6): the players' chips stack
       * under the turn card from `playersTop`, where the wheel never covers
       * them, and zoom − sits `zoomGap` left of zoom +, so END fits over DONE.
       * TODO(wyatt): [146] and [6]; the spec doesn't place them on a phone.
       */
      online: { playersTop: 146, zoomGap: 6 },
      /**
       * The drawers (§5–§7). The bag, log and menu drawers come from the right,
       * `width` wide plus the bleed to the screen's edge, from the top down to
       * `bottom`; the details drawer slides out beside the strip at `details`.
       * Each slides by transform in `slideMs` (none under reduced motion), and
       * a swipe of `swipePx` toward its side closes it. The header is
       * `headerHeight` tall. In the bag drawer: cards `bagCard` wide, resource
       * chips `resourceChip`, equipped slots `equippedSlot`. The details
       * drawer's portrait is `detailsPortrait`; the log's faces `logFace`.
       * TODO(wyatt): [400] wide, [200] ms, swipe [60] px, details left [130]
       * and [404] wide, cards [84], chips [64], slots [84], portrait [92],
       * spec 70 §5–§7.
       */
      drawer: {
        width: 400,
        bottom: 368,
        slideMs: 200,
        swipePx: 60,
        headerHeight: 60,
        details: { left: 130, top: 8, width: 404, height: 424 },
        bagCard: 84,
        resourceChip: 64,
        equippedSlot: 84,
        detailsPortrait: 92,
        logFace: 30,
      },
      /**
       * The action wheel on the phone stage (§8): the ring's `radius`; the
       * buttons big, normal and small (`sizes`); its labels' `labelPx` (the
       * CSS's 13 px in ActionWheel.module.css: keep them in step). When it
       * opens, the camera glides in `glideMs` so the hiker sits at the free
       * area's middle across, `targetTop` px below its top.
       */
      wheel: {
        // TODO(wyatt): radius [122], spec 70 §8.
        radius: 122,
        // TODO(wyatt): buttons [60] / [52] / [44] (big, normal, small), spec 70 §8.
        sizes: { big: 60, normal: 52, small: 44 },
        // TODO(wyatt): labels at [13] px, spec 70 §8.
        labelPx: 13,
        // TODO(wyatt): the glide [250] ms, spec 70 §8.
        glideMs: 250,
        // TODO(wyatt): the hiker [172] px below the free area's top, spec 70 §8.
        targetTop: 172,
      },
      /**
       * A confirmation on the phone stage (§9.1): a paper card `width` wide,
       * centred across at `top`, its buttons `buttonHeight` tall, an option
       * row `optionHeight`, Don't ask again's box `checkPx` (the CSS's 56 and
       * 36 in ConfirmDialog.module.css: keep them in step).
       */
      confirm: {
        // TODO(wyatt): [540] wide, spec 70 §9.1.
        width: 540,
        top: 96,
        buttonHeight: 56,
        optionHeight: 56,
        checkPx: 36,
      },
      /**
       * Scavenging on the phone stage (§9.1), a full-screen sheet: the header
       * `headerHeight` tall (its bonuses chip `chipHeight`, its book button
       * `bookPx`); the cards at size `card`, `gap` apart, from `cardsTop`,
       * shrinking to fit the width down to `minCard` (past that the row
       * scrolls sideways); the choice chips from `chipsTop`, `pickHeight`
       * tall; the footer `footerHeight` tall with TAKE `takeHeight` tall
       * (the CSS's sizes in ScavengeWindow.module.css: keep them in step).
       */
      scavenge: {
        headerHeight: 58,
        chipHeight: 44,
        bookPx: 48,
        // TODO(wyatt): the cards at [150], spec 70 §9.1.
        card: 150,
        // TODO(wyatt): 5 or 6 cards shrink down to [104], spec 70 §9.1.
        minCard: 104,
        // TODO(wyatt): [12] apart, spec 70 §9.1.
        gap: 12,
        cardsTop: 70,
        // TODO(wyatt): the chips at top [304], spec 70 §9.1.
        chipsTop: 304,
        pickHeight: 48,
        footerHeight: 72,
        takeHeight: 56,
      },
      /**
       * Pop-ups on the map (§3): a card preview taller than the stage less
       * `previewRoom` is scaled down to fit; the area banner, if wider than
       * the stage less `bannerRoom`, too. Spec 70 §3's numbers.
       */
      popups: { previewRoom: 16, bannerRoom: 32 },
    },
    /**
     * The held-card preview in Phone mode (71-phone-select-and-audit.md,
     * section 9), in CSS px at the phone's own size: a half of the safe area,
     * `insetPx` in from each edge; the rest of the screen dims to `dim`; a
     * `ringPx` gold ring on the held card; the trait window scaled up to
     * `traitMax`; `Tap anywhere to close` at `hintPx`. The notes go beside
     * the card when they don't fit under it and at least `notesBesideMinPx`
     * is left beside it. TODO(wyatt): [10], [0.45], [3], [1.8] and [12] are
     * the spec’s; [96] is mine.
     */
    preview: {
      insetPx: 10,
      dim: 0.45,
      ringPx: 3,
      traitMax: 1.8,
      hintPx: 12,
      notesBesideMinPx: 96,
    },
    /**
     * Hiker Select on the phone stage (71-phone-select-and-audit.md, section
     * 10), in phone-stage px:
     *
     * - The title shows from a stage `titleFromWidth` wide; the top row's
     *   buttons are `buttonGap` apart, the party tiles `tileGap`.
     * - A tile's portrait is `portraitPx` round.
     * - List cards at `cardScale` (156 × 218), `colGap` across and `rowGap`
     *   down, at least `minColumns` across.
     * - A lifted card dims the screen to `liftDim`.
     * - The SORT drawer is `sortWidth` wide (it slides in the hike drawers'
     *   `drawer.slideMs`, [200] ms too).
     *
     * TODO(wyatt): all the spec’s [brackets].
     */
    select: {
      titleFromWidth: 820,
      buttonGap: 6,
      tileGap: 6,
      portraitPx: 42,
      cardScale: 0.52,
      colGap: 12,
      rowGap: 14,
      minColumns: 3,
      liftDim: 0.72,
      sortWidth: 420,
    },
  },
  /**
   * Online co-op: one hike on 2 to 4 devices (87-online-co-op.md). The links
   * and rooms are `together`'s.
   */
  online: {
    /** Players in a room, the host too (87, section 2). TODO(wyatt): [4]. */
    players: 4,
    /**
     * Hikers each, by how many players (87, section 1): the host's first; with
     * 3 the host can give the second hiker away. Wyatt's table.
     */
    spots: { 2: [0, 0, 1, 1], 3: [0, 0, 1, 2], 4: [0, 1, 2, 3] } as Readonly<
      Record<2 | 3 | 4, readonly number[]>
    >,
    /** The lobby's pings go out to every device this often (s). TODO(wyatt): 2, Claude's call. */
    lobbyEverySec: 2,
    /**
     * Extra rounds in a phase, for hikers who still have their action after
     * everyone's moves (87, section 4.5). TODO(wyatt): [3].
     */
    extraRounds: 3,
    /** Every device sends the host its hike's fingerprint after this many actions (87, section 5.2). TODO(wyatt): [20]. */
    fingerprintEvery: 20,
    /**
     * The whole hike goes over the network in parts this long (characters): PeerJS
     * drops a message over 16,300 bytes, and quotes and accents take more than one.
     */
    partChars: 7000,
    /** A joiner whose host is gone tries the room again this often (s, 87 section 5.3). TODO(wyatt): 3, Claude's call. */
    rejoinEverySec: 3,
    /** A reopened room asks for its old code again this often, while the room server still holds it (s). TODO(wyatt): 3, Claude's call. */
    keepCodeEverySec: 3,
    /** A joiner's device keeps the room's code and their spot this long (h, 87 section 7). TODO(wyatt): [24]. */
    rejoinHours: 24,
    /** The host can nudge a player this often at most (s, 87 section 5.4). TODO(wyatt): [15]. */
    nudgeEverySec: 15,
    /** How clearly another player's spots and trays show in Hiker Select and packing (87, sections 3.1 and 3.2). TODO(wyatt): [35%]. */
    theirOpacity: 0.35,
    /**
     * The most items one player picks while packing (87, section 10). null: the
     * party's picks are split, however few players share them. TODO(wyatt):
     * [none]; 2 caps two players at 2 each, 4 items in all.
     */
    maxPicksEach: null as number | null,
    /** Packing, everyone at once (87, section 3.2). */
    packing: {
      /** Every item is in: the resources come by themselves this long after ALL PACKED (s). TODO(wyatt): [2]. */
      moveOnSec: 2,
      /** `MOM GOT IT FIRST` stays this long (s). TODO(wyatt): 2.4, Claude's call. */
      firstSec: 2.4,
    },
    /** TURN TIMER's choices (s a round; 0 is OFF, how it starts; 87 section 5.4). TODO(wyatt): [60]; 30, 90 and 120 are Claude's. */
    timers: [0, 30, 60, 90, 120] as const,
    /** HERE WE GO shows this long as the moves start (s). TODO(wyatt): 1.6, Claude's call. */
    hereWeGoSec: 1.6,
    /**
     * The Trailhead, the lobby (87, section 2.3), in its 320 x 240 pixels:
     * the prototype's numbers. Where everything stands is
     * content/trailheadMap.ts. TODO(wyatt): every one of them.
     */
    trailhead: {
      /** Walking (px a second), and how wide a walker is against things (px). */
      speed: 62,
      radius: 4,
      /** Places go over the network this often (times a second): [15]. */
      sendPerSec: 15,
      /**
       * The pinecone: how close is a touch (px; a follower's a little less),
       * the kick's speed (px a second; a follower's is a share of it), how much
       * of its speed is left after a second, what a bounce keeps, and how long
       * a goal shows before it's back in the middle (s).
       */
      touch: 7,
      followerTouch: 6,
      kick: 72,
      followerKick: 0.8,
      coneDrag: 0.05,
      coneRadius: 3,
      bounce: 0.6,
      goalSec: 0.9,
      /** How fast the kicker's own pinecone eases to the host's (a second's share). Claude's call: 8. */
      coneEase: 8,
      /** The marshmallow: GOOEY under [2] s, GOLDEN under [4.5], TOASTY under [6.5], then BURNT!. */
      roast: [2, 4.5, 6.5],
      /** A stone skips up to this many times, low counts most often: [7]. */
      skips: 7,
      /** Finds at each spot for the whole room, how long one takes to come back (s), and how often a find is 2. */
      finds: 3,
      findBackSec: 6,
      twoChance: 0.25,
      /** The most of each resource a pouch holds: [9]. */
      pouchMax: 9,
      /** Fishing: the wait for a bite (s, from and to), and how long it holds on (s). */
      biteSec: [1.5, 4],
      biteWindowSec: 0.8,
      /** A player's other hikers follow this far apart (px): [11]. */
      followGap: 11,
      /** Handing something over works this near (px): [28]. */
      giveReach: 28,
      /** Everyone stands under the arch this long, and the hike starts (s): [3]. */
      archSec: 3,
      /** How long things show (s): a saying, a find floating up, a picture held up, a toast, GOAL!. */
      saySec: 2.2,
      findSec: 1.2,
      showSec: 2.5,
      toastSec: 2.4,
      goalShowSec: 1.4,
      /** A tent pops up, or folds away, in this long (s). */
      tentSec: 0.35,
      /** A player who left fades out in this long (s). TODO(wyatt) */
      fadeSec: 0.5,
      /** The kitchen steams this long after cooking (s). */
      steamSec: 3,
      /**
       * The sound: the fire's crackle beside it, and how far it carries (px);
       * your own steps; what the others do, against your own; and how far left
       * and right things sit. TODO(wyatt): all five, Claude's calls.
       */
      audio: { fire: 0.8, fireReach: 110, steps: 0.25, others: 0.6, pan: 0.5 },
    },
    /** Minigames online (88-minigames-online.md). */
    minigames: {
      /**
       * A result that hasn't come: the host waits this long after a game with
       * a clock ends, or after a player is gone, then the game's bot plays
       * for their hikers (s, 88 section 1). TODO(wyatt): [10].
       */
      lateSec: 10,
      /** Line up: how long it says who's on the cameras to a second one who asks (s). TODO(wyatt): 2, Claude's call. */
      takenSec: 2,
      /** Each device sends its hiker's place this many times a second (88 section 2). TODO(wyatt): [15]. */
      posPerSec: 15,
      /** The other players' hikers are drawn this see-through (88 section 2). TODO(wyatt): [0.55]. */
      otherOpacity: 0.55,
      /**
       * One map, the others see-through (96-online-movement-games.md, section
       * 1): a ghost's opacity and its name's, and how long after the last
       * word from its device it stays (s). TODO(wyatt): [0.4]; 0.9 and 2,
       * Claude's calls. (They're drawn `together.smoothBehindMs` behind.)
       */
      ghost: { opacity: 0.4, nameOpacity: 0.9, lostSec: 2 },
      /**
       * Games everyone's in run on every device, and only what players do is
       * sent. Every device checks its copy against the host's this often (s),
       * and takes the host's if it has drifted (88 sections 3 and 6).
       * TODO(wyatt): 1, Claude's call (the spec's way sent the world [15] times a second).
       */
      checkEverySec: 1,
      /**
       * Two players going for the same thing: the earlier press wins, even if
       * its message comes this much later (s, 88 section 2). TODO(wyatt): 0.3, Claude's call.
       */
      lateActSec: 0.3,
      /** How much of the game each device keeps, to play again from (s). */
      keepSec: 2,
      /** A shared puzzle: where each player's pointer is goes out this many times a second (88 section 6). TODO(wyatt): 15, Claude's call. */
      cursorPerSec: 15,
      /** A stick, or a tool that follows the pointer, in a game everyone's in: at most this many changes a second. TODO(wyatt): 20, Claude's call. */
      heldPerSec: 20,
      /** Whaccoon! on one board: this many more raccoons up at once for each player after the first. TODO(wyatt): 1, Claude's call. */
      whackoon: { moreUp: 1 },
      /**
       * Minefield: a hiker mows this many squares, then it's the next player's
       * turn (stepping in a pile ends it too). For a player who's gone, the
       * host's bot mows one this often (s). TODO(wyatt): 1 and 1.5, Claude's calls.
       */
      minefield: { mowsPerTurn: 1, botSec: 1.5 },
      /**
       * Safari: for a player who's gone, the host's bot answers after this long
       * (s), and picks the right sign this often. TODO(wyatt): 2.5 and 0.6, Claude's calls.
       */
      safari: { botSec: 2.5, botRight: 0.6 },
      /**
       * Find the Object: a press that comes this soon after someone else found
       * what was there costs nothing (s): it was still up on their screen.
       * TODO(wyatt): 0.6, Claude's call.
       */
      findObject: { justFoundSec: 0.6 },
      /**
       * Remember the Path: for a player who's gone, the host's bot takes a
       * step this often (s), and it's the right one this often.
       * TODO(wyatt): 0.6 and 0.93, Claude's calls.
       */
      rememberPath: { botStepSec: 0.6, botRight: 0.93 },
      /**
       * Trail Blocks, a board each (88 section 2): the others' play on small live
       * copies along the top, `scale` of full size and `x` in from the edges, by
       * how many there are (left, right, then beside the left one, `gap` apart).
       * They miss the Rockslide's power bar, and Clearing Animals' rings keep
       * clear of them. TODO(wyatt): Claude's call.
       */
      trailBlocks: {
        copies: {
          1: { scale: 0.25, x: 30 },
          2: { scale: 0.25, x: 30 },
          3: { scale: 0.16, x: 5 },
        } as Readonly<Record<number, { scale: number; x: number }>>,
        top: 22,
        gap: 3,
      },
      /**
       * Train!, a runner each on the same tracks: this many more pieces of gear out
       * for each player after the first who's still running, and the runners start
       * this far apart (scene units). TODO(wyatt): 1 and 40, Claude's call.
       */
      train: { moreGear: 1, apart: 40 },
      /** Camp Cleanup and Line-Off, a line each on one board: the board's area grows by this share (88 section 2). TODO(wyatt): [25%]. */
      biggerBoard: 0.25,
      /** Line-Off: this many more crumbs out for each player after the first. TODO(wyatt): 2, Claude's call. */
      lineOff: { moreFood: 2 },
      /**
       * Picture Puzzle, Cracked Pots and Pack It Up: for a player who's gone, the
       * host's bot holds a piece this long before it puts it down (s).
       * TODO(wyatt): 0.5, Claude's call.
       */
      botHoldSec: 0.5,
      /**
       * Picture Puzzle: the host's bot picks a piece up this often (s), and puts
       * it in its own spot this often. TODO(wyatt): 1.4 and 0.85, Claude's calls.
       * At Tiers IV and V it turns the piece in its hand first, a quarter this
       * often (s; 94, section 3.5). TODO(wyatt): 0.35, Claude's call.
       */
      picturePuzzle: { botSec: 1.4, botRight: 0.85, botTurnSec: 0.35 },
      /**
       * Fake Trail Signs: a round has a fake for each player, and at least this
       * many real ones. The host's bot takes this long to read and to answer (s),
       * and judges by its own rules right this often. TODO(wyatt): 2, 1.5 and 0.9,
       * Claude's calls.
       */
      fakeSigns: { reals: 2, botSec: 1.5, botRight: 0.9 },
      /** Trail Map: the host's bot turns a tile this often (s). TODO(wyatt): 0.6, Claude's call. */
      trailMap: { botSec: 0.6 },
      /**
       * Fallen Branch: at a saw for two, the host's bot starts the rhythm itself
       * if the one who should hasn't for this long (s). TODO(wyatt): 1.2, Claude's call.
       */
      fallenBranch: { waitSec: 1.2 },
      /**
       * Bountiful Ranger Station, everyone in one station: for each hiker after
       * the first, this share more furniture in every room (and a footlocker
       * each), and they start this far apart (cells).
       * TODO(wyatt): 0.5 and 0.5, Claude's calls.
       */
      abandonedStation: { moreFurniture: 0.5, apart: 0.5 },
      /**
       * Abandoned Ranger Station, searchers and camera players (88 section 3,
       * Wyatt Dec 11).
       * - `light`: with someone on the cameras, the searchers' small circle of
       *   light (cells), in place of the headlamp.
       * - `apart`: how far apart they come in, side by side (cells).
       * - `out`: a camera goes out this often (s, from-to, by tier), at most `most`
       *   at once; holding on it for `fixSec` puts it right.
       * - `honey`: the lure draws the area's bears to its room for `sec`, at this
       *   many times their walk, and can be put out again `coolSec` after.
       * - `sound` (96, section 3.2): a noise in the room the camera player looks at.
       *   Bears within `rooms` rooms of it (through doors) that aren't chasing walk
       *   there, at `speed` times their walk, and stop there `confusedSec`. It can be
       *   made again `coolSec` after, by tier. Searchers within `hearRooms` rooms
       *   hear it, at `volume` in the next room and less farther off.
       * - `safeSec`: bears don't notice a hiker who comes in while someone else is
       *   still searching for this long.
       * - The host's bot is on the cameras for someone who's gone: it does something
       *   this often (`botSec`), and makes a noise with a bear this close to a
       *   searcher (`botNear`, cells).
       * TODO(wyatt): all Claude's calls.
       */
      creepyStation: {
        light: 2.2,
        apart: 0.9,
        out: {
          everySec: {
            1: [16, 22],
            2: [14, 19],
            3: [12, 16],
            4: [10, 14],
            5: [8, 12],
          } as Readonly<Record<MgTier, readonly [number, number]>>,
          most: 3,
          fixSec: 1.5,
        },
        honey: { sec: 7, coolSec: 20, speed: 1.3 },
        sound: {
          rooms: 2,
          confusedSec: 1,
          coolSec: { 1: 5, 2: 6, 3: 7, 4: 8.5, 5: 10 } as Readonly<Record<MgTier, number>>,
          speed: 1.3,
          hearRooms: 3,
          volume: 0.5,
        },
        safeSec: 3,
        botSec: 0.7,
        botNear: 6,
      },
      /** Corral, a hiker out for each player: they start this many cells apart along the bottom fence. TODO(wyatt): 14, Claude's call. */
      corral: { apart: 14 },
      /**
       * Ember Watch, one camp: for each player after the first, this many more
       * tents (evenly spaced between these, scene units) and this share more
       * embers. TODO(wyatt): 1, 45 to 275 and 0.75, Claude's calls.
       */
      emberWatch: { moreTents: 1, tentsBetween: [45, 275] as const, moreEmbers: 0.75 },
      /**
       * Hailstorm, one clearing (96-online-movement-games.md, section 2): the
       * hikers stand this far `apart` (scene units), each one after the first
       * brings this many more big stones, and the storm is this much `longer`
       * with that many hikers or more. 2 more stones is Wyatt's pick (Dec 25).
       * TODO(wyatt): [36], and [4] s with 3 or 4.
       */
      hailstorm: { apart: 36, moreStones: 2, longer: { from: 3, sec: 4 } },
      /**
       * Campfire Sing-Along, everyone at once: a press counts from when its
       * player pressed, up to this long ago (s), and the others' instruments
       * play this loud. TODO(wyatt): 1 and 0.35, Claude's calls.
       */
      campfireSingAlong: { lateSec: 1, otherVolume: 0.35 },
      /**
       * Leaf Raker, one yard: this share more plain leaves for each player after
       * the first, and the rakers start this far apart (scene units).
       * TODO(wyatt): 1 and 34, Claude's calls.
       */
      leafRaker: { morePlain: 1, apart: 34 },
      /**
       * Spooky Ghost!, everyone looking: with 2 players or more, each light is
       * this share of the usual size. TODO(wyatt): 0.75, Claude's call.
       */
      spookyGhost: { lightShare: 0.75 },
      /** Floor Is Lava, a climber each: they start this far apart (scene units). TODO(wyatt): 18, Claude's call. */
      floorIsLava: { apart: 18 },
      /**
       * Cocoa Counter, everyone in one kitchen: patrons come in this share
       * more often for each player after the first, and the hikers start this
       * far apart (scene units). TODO(wyatt): 0.1 and 20, Claude's calls.
       */
      cocoaCounter: { moreOften: 0.1, apart: 20 },
      /** A watched game's state goes out this many times a second (88 section 5). TODO(wyatt): [10]. */
      watchPerSec: 10,
      /** How a player's hikers are doing goes out as it changes, and again this often (s). TODO(wyatt): 2, Claude's call. */
      againSec: 2,
      /**
       * Once everyone's game is up, it starts together this much later (ms), so
       * the word reaches every device first (88 section 1). TODO(wyatt): 400, Claude's call.
       */
      goLeadMs: 400,
      /**
       * Watching another player's practice (97-co-op-changes.md, section 4.2).
       * What changed on their screen goes out `perSec` times a second, only
       * while someone watches. The one watching says so again every
       * `againSec`, and one who hasn't for `goneSec` isn't watching.
       * `startingMs`: how long THE GAME IS STARTING stays up when the game
       * starts for everyone while they watch.
       * TODO(wyatt): [15] a second (the spec's [10] looks jumpy in the fast
       * games), 2 s, 6 s and 900 ms, Claude's calls.
       */
      watchPractice: { perSec: 15, againSec: 2, goneSec: 6, startingMs: 900 },
    },
  },
  /**
   * Co-op games (89-co-op-games.md): the pair tiles they're on, and each
   * game's own numbers. TODO(wyatt): every number here waits for play.
   */
  coopGames: {
    /** Pair tiles (section 1): this share of a section's challenge tiles get a co-op game. TODO(wyatt): [1 in 3]. */
    pairs: { share: 1 / 3 },

    /**
     * Sort Resource (section 3). `bins`: each player's, with 2, 3 and 4 of
     * them. `items` and `sec` are for 2 players. `mistakes`: how many end it
     * (0: a mistake costs `mistakeSec`). TODO(wyatt): every number in it.
     */
    sortResource: {
      tiers: {
        1: {
          bins: [3, 2, 2],
          items: 8,
          sec: 120,
          mistakes: 0,
          colors: 4,
          marks: 2,
          notes: 'plain',
          factsFirst: true,
          useless: 0,
          tools: 'none',
          radio: false,
        },
        2: {
          bins: [3, 2, 2],
          items: 8,
          sec: 130,
          mistakes: 0,
          colors: 4,
          marks: 2,
          notes: 'plain',
          factsFirst: true,
          useless: 0,
          tools: 'same',
          radio: false,
        },
        3: {
          bins: [3, 2, 2],
          items: 10,
          sec: 150,
          mistakes: 0,
          colors: 5,
          marks: 3,
          notes: 'mixed',
          factsFirst: false,
          useless: 1,
          tools: 'each',
          radio: false,
        },
        4: {
          bins: [3, 3, 3],
          items: 12,
          sec: 170,
          mistakes: 3,
          colors: 5,
          marks: 3,
          notes: 'fourSteps',
          factsFirst: false,
          useless: 0,
          tools: 'all',
          radio: false,
        },
        5: {
          bins: [4, 3, 3],
          items: 14,
          sec: 190,
          mistakes: 3,
          colors: 5,
          marks: 3,
          notes: 'fourSteps',
          factsFirst: false,
          useless: 0,
          tools: 'all',
          radio: true,
        },
      } as Record<MgTier, SortTier>,
      /** Each player past the second. */
      perExtraPlayer: { items: 2, sec: 15 },
      /** Tier II: how many conditions the tool splits in two. */
      toolSplits: 2,
      /** Tiers IV and V: natures × things added, for that many bins. */
      fourSteps: { 6: [3, 2], 8: [4, 2], 9: [3, 3], 12: [4, 3] } as Record<
        6 | 8 | 9 | 12,
        readonly [number, number]
      >,
      mistakeSec: 5,
      /** How long a tool's result shows, and how long the tool then cools down (s). */
      toolShowSec: 3,
      toolCoolSec: 3,
      /**
       * The tools' rack (3.9), in px of the 1600-wide stage: how wide it is, a
       * tool's pixel on its shelf and in the hand, and how far it tilts there
       * (degrees). TODO(wyatt)
       */
      rack: { widthPx: 128, shelfPx: 3.5, handPx: 4.6, handTilt: -24 },
      /** How often the others hear where a dragged item is (a second). TODO(wyatt) */
      dragHz: 10,
      /**
       * What a tool shows is drawn (3.9): the tool swings in for `toolSec`, and
       * the pipette's drop lands after `dropSec` (s). TODO(wyatt)
       */
      draw: { toolSec: 0.9, dropSec: 0.45 },
      /** How long a ring points at an item (s). */
      pointSec: 2.2,
      /** Tier V: the radio comes with this share of the time left. */
      radioAt: 0.5,
      /** Tier V: at least this many things of a kind the radio can change. */
      radioThings: 2,
      /** What a Food card adds to the clock in Prepare (s), [2] at most. TODO(wyatt) */
      foodSec: 10,
      /** Not sorted: where the rest goes shows this long before the end screen (s). */
      answerSec: 7,
      /** A table that breaks a rule isn't used: the most it tries. */
      tries: 40,
      /** The bot: how long it takes over an item, by tier, and between tools (s); how often it moves one first. */
      bot: {
        itemSec: { 1: 4, 2: 4.5, 3: 5, 4: 6, 5: 7 } as Record<MgTier, number>,
        toolSec: 1.5,
        moveChance: 0.2,
      },
    },

    /**
     * Build-a-Tent (section 4). Tiles are 12 px, and distances are in tiles.
     * TODO(wyatt): every number in it.
     */
    buildTent: {
      tiers: {
        1: {
          cols: 11,
          rows: 7,
          pieces: 4,
          gates: 0,
          dark: false,
          forgets: false,
          raccoon: false,
          walk: [10, 18],
        },
        2: {
          cols: 13,
          rows: 8,
          pieces: 5,
          gates: 1,
          dark: false,
          forgets: false,
          raccoon: false,
          walk: [16, 28],
        },
        3: {
          cols: 13,
          rows: 8,
          pieces: 5,
          gates: 1,
          dark: true,
          forgets: false,
          raccoon: false,
          walk: [16, 28],
        },
        4: {
          cols: 15,
          rows: 9,
          pieces: 6,
          gates: 2,
          dark: true,
          forgets: false,
          raccoon: false,
          walk: [26, 42],
        },
        5: {
          cols: 17,
          rows: 10,
          pieces: 7,
          gates: 3,
          dark: true,
          forgets: true,
          raccoon: true,
          walk: [36, 58],
        },
      } as Record<MgTier, TentTier>,
      /** With 3 or 4 players: cells more each way, and pieces more for each player past the second. */
      more: { cells: 2, pieces: 1 },
      /** Walking a tile (s). */
      stepSec: 0.13,
      /** The clock: a player's walking times this (in the light, in the dark), and these on top (s). */
      lookTimes: 1.7,
      lookTimesDark: 2.2,
      baseSec: 10,
      gateSec: 6,
      leastSec: 45,
      /** A gate's button: about this far from it, and at least. */
      buttonAway: 9,
      buttonLeast: 6,
      /** A maze with too much or too little walking isn't used: the most it tries. */
      tries: 150,
      /** A lantern: how far it lights, and how far it sees down the paths. */
      lantern: { light: 2.4, sees: 2.2 },
      campLight: 3.4,
      /** Where a lantern has been stays this bright (of 1). Tier V: it fades out over this long (s). */
      seen: 0.42,
      fadeSec: 4,
      /**
       * The flashlight's beam: how far, and how wide to each side (radians:
       * 50° in all). A piece it has shown stays as an outline this long (s),
       * this faint, and the light on one it's on is this bright (of 1;
       * 97-co-op-changes.md, section 8). TODO(wyatt): the 3 s.
       */
      beam: { far: 9, half: 0.44, pieceSec: 3, pieceFaint: 0.4, pieceGlow: 0.7 },
      /** From this many players there's a second flashlight in camp. */
      secondFlashlight: 4,
      /** The raccoon: a tile (s), and its rest once it's made someone drop a piece (s). */
      raccoon: { stepSec: 0.34, restSec: 1.6 },
      /** What a Food card adds to the clock in Prepare (s), [2] at most. */
      foodSec: 10,
      /** Out of time: what's still out there shows this long before the end screen (s). */
      answerSec: 5,
      /** The bot stands still this long before it goes for something else (s). */
      bot: { thinkSec: 0.35 },
    },
    /** Trail Crew (section 5): a storm buried the trail, and there are more tools than hikers. TODO(wyatt): every number. */
    trailCrew: {
      /**
       * By tier: the clock (s), a rock's hits, logs that roll away when
       * chopped from the side, and when a critter's back on its spot (s; 0:
       * it stays away).
       */
      tiers: {
        1: { sec: 60, rockHits: 1, rolls: false, critterBackSec: 0 },
        2: { sec: 70, rockHits: 1, rolls: false, critterBackSec: 0 },
        3: { sec: 80, rockHits: 2, rolls: false, critterBackSec: 0 },
        4: { sec: 90, rockHits: 2, rolls: true, critterBackSec: 0 },
        5: { sec: 100, rockHits: 3, rolls: true, critterBackSec: 20 },
      } as Record<MgTier, CrewTier>,
      /** Scoops to bail out a puddle. */
      scoops: 2,
      /** Walking a tile (s). */
      stepSec: 0.15,
      /** Between two swings (s), and how long a press waits for a hiker to stop walking (s). */
      swingSec: 0.4,
      keepSec: 0.5,
      /** A log rolls a tile, and a critter runs one, in this long (s). */
      rollSec: 0.22,
      critterStepSec: 0.09,
      /** What a Food card adds to the clock in Prepare (s), [2] at most. */
      foodSec: 10,
      /** Out of time: what's left shows this long before the end screen (s). */
      answerSec: 4,
      /** The bot: a moment before each new thing to do, and when someone who hasn't moved counts as away (s). */
      bot: { thinkSec: 0.35, awaySec: 3 },
    },
    /**
     * Supply Line (section 6): a basket on a line through a canyon, and each
     * player steers their own directions. Distances are in scene units, [4]
     * a meter. TODO(wyatt): the numbers in [brackets].
     */
    supplyLine: {
      /**
       * By tier: the course (m), the clock (s), how far the walls are from
       * the middle (`narrow` on some stretches), how far apart what's in the
       * way is, how many clocks, and what's in the way.
       */
      tiers: {
        1: { m: 300, sec: 60, wall: 32, narrow: 32, apart: 150, clocks: 3, things: ['branch'] },
        2: {
          m: 400,
          sec: 70,
          wall: 27,
          narrow: 22,
          apart: 115,
          clocks: 4,
          things: ['branch', 'bird'],
        },
        3: {
          m: 500,
          sec: 80,
          wall: 26,
          narrow: 21,
          apart: 100,
          clocks: 5,
          things: ['branch', 'bird', 'swing', 'rock', 'waterfall'],
        },
        4: {
          m: 600,
          sec: 90,
          wall: 25,
          narrow: 20,
          apart: 95,
          clocks: 5,
          things: ['branch', 'bird', 'swing', 'rock', 'waterfall', 'gust'],
        },
        5: {
          m: 800,
          sec: 110,
          wall: 22,
          narrow: 18,
          apart: 90,
          clocks: 7,
          things: ['branch', 'bird', 'swing', 'rock', 'waterfall', 'gust'],
        },
      } as Record<MgTier, SupplyTier>,
      /** Scene units in a meter. */
      perM: 4,
      /** The basket: its top speed ([60] units a second), how it speeds up, brakes and slows by itself (units a second, a second). */
      speed: 60,
      accel: 110,
      brake: 170,
      slow: 75,
      /** Half its width and height, for touching things. */
      half: 6,
      /** A bump: [3] and it's back to the last post. Touching again within `againSec` is the same bump; it bounces off at this much of its speed. */
      bumps: 3,
      againSec: 0.5,
      bounce: 0.45,
      /** Going back to a post (s). */
      backSec: 0.9,
      /** About how far apart the posts are (m). */
      postM: 80,
      /** A clock adds this (s). */
      clockSec: 5,
      /** How what's in the way moves: a full turn (s), and how much of it a rock falls or water pours. */
      bird: { sec: 4.4 },
      swing: { sec: 3.6 },
      rock: { sec: 3, falling: 0.4 },
      waterfall: { sec: 4.2, pouring: 0.5 },
      /** A gust: a full turn (s), how much of it blows, how fast it carries a basket (units a second), and how hard it is on one that's steered (units a second, a second). */
      gust: { sec: 4, blowing: 0.4, speed: 30, push: 45 },
      /** What a Food card adds to the clock in Prepare (s), [2] at most. */
      foodSec: 10,
      /** At camp, and out of time: this long before the end screen (s). */
      doneSec: 1.4,
      answerSec: 3,
      /** The bot: how often it looks (s), and how far ahead (s). */
      bot: { lookSec: 0.14, aheadSec: 1.7 },
    },
    lostMaze: {
      /**
       * By tier: the maze (cells each way), the clock (s), how far a player
       * sees (tiles) and how much the fog hides past that (of 1), how many
       * hedges are cut for another way round, how long a holler's rings show
       * (s), how many steps apart two players start, and how many things each
       * hiker has to find. TODO(wyatt): the clocks from Tier III on are longer
       * than spec 89's (70, 80 and 90 s), for the finding.
       */
      tiers: {
        1: {
          cells: 6,
          sec: 60,
          sees: 3,
          fog: 0.8,
          loops: 1,
          rings: 2.2,
          apart: [34, 60],
          finds: 1,
        },
        2: {
          cells: 8,
          sec: 70,
          sees: 2.5,
          fog: 0.88,
          loops: 1,
          rings: 2.2,
          apart: [56, 100],
          finds: 1,
        },
        3: {
          cells: 8,
          sec: 80,
          sees: 2,
          fog: 0.95,
          loops: 1,
          rings: 2.2,
          apart: [56, 100],
          finds: 2,
        },
        4: {
          cells: 9,
          sec: 100,
          sees: 2,
          fog: 1,
          loops: 3,
          rings: 2.2,
          apart: [64, 116],
          finds: 2,
          gardener: true,
        },
        5: {
          cells: 10,
          sec: 120,
          sees: 2,
          fog: 1,
          loops: 3,
          rings: 1.2,
          apart: [76, 140],
          finds: 2,
          gardener: true,
          alike: true,
        },
      } as Record<MgTier, LostTier>,
      /** Walking a tile (s). */
      stepSec: 0.24,
      /** Between a player's hollers (s). */
      hollerSec: 3,
      /** Everyone this close (tiles) has met. */
      metTiles: 1,
      /**
       * What's lost (97-co-op-changes.md, section 9): the wild ones in a maze,
       * with another from this many players; how far a hiker's own are from
       * their gate (steps), and how far any two are apart (tiles). GOT IT and
       * NOT YET show this long (s). TODO(wyatt): these, and `finds` above.
       */
      finds: { wild: 1, moreWildFrom: 4, fromGate: 12, apart: 5, gotSec: 1.2, notYetSec: 2.4 },
      /** The gardener: a tile (s), how close is a meeting (tiles), his rest after one (s), how near a gate he goes (tiles), and how far his lantern shows (tiles). */
      gardener: { stepSec: 0.4, meets: 0.7, restSec: 2, gate: 4, glow: 4.5 },
      /** What a Food card adds to the clock in Prepare (s), [2] at most. */
      foodSec: 10,
      /** Everyone met, and dark: this long before the end screen (s). */
      doneSec: 1.6,
      answerSec: 4,
      /** The bot: how long it stands at a turn (s), and how often it hollers: at least this, and up to this much more (s). */
      bot: { thinkSec: 0.25, hollerSec: 5, hollerMore: 4 },
    },
    mapCompass: {
      /**
       * By tier: the trail's turns and its length (tiles, about), how many
       * landmarks, the clock (s), Tier III's look-alike pine, how many ponds
       * the deer wanders between, and how far the walker sees at dusk (tiles).
       * TODO(wyatt): every number here.
       */
      tiers: {
        1: { turns: 3, tiles: [16, 22], marks: 5, sec: 60 },
        2: { turns: 5, tiles: [22, 29], marks: 7, sec: 70 },
        3: { turns: 6, tiles: [26, 34], marks: 9, sec: 80, alike: true },
        4: { turns: 7, tiles: [30, 38], marks: 9, sec: 90, alike: true, ponds: 2 },
        5: { turns: 8, tiles: [36, 46], marks: 9, sec: 100, alike: true, ponds: 2, sees: 3.3 },
      } as Record<MgTier, MapTier>,
      /** The forest (tiles). */
      forest: { w: 22, h: 14 },
      /** Two walkers: this many landmarks more. */
      moreMarks: 2,
      /** Walking (tiles a second). */
      speed: 1.6,
      /** This far off the trail (tiles; the trail itself is a tile wide) is lost, and then they stand still this long (s). */
      offTiles: 1,
      lostSec: 0.8,
      /** The flag is reached from here (tiles). */
      flagTiles: 0.8,
      /** How long the deer stays at a pond (s). */
      deerSec: 9,
      /** What a Food card adds to the clock in Prepare (s), [2] at most. */
      foodSec: 10,
      /** At the flag, and out of time: this long before the end screen (s). */
      doneSec: 2.4,
      answerSec: 4.5,
      /** The bot: how long it listens before a turn (s), at least and this much more. */
      bot: { turnSec: 0.7, turnMore: 0.9 },
    },
    canoeCarry: {
      /**
       * By tier: the way's width (units; the canoe's 14 wide), the clock (s),
       * how long the way is, how far it bends to a side, the room between two
       * trees, the gullies rocks roll down, and the logs to lift over.
       * TODO(wyatt): every number here. The times and the logs' [0.5] s are the spec's.
       */
      tiers: {
        1: { gap: 64, sec: 50, long: 760, bend: [30, 60], apart: 16, gullies: 0, logs: 0 },
        2: { gap: 54, sec: 55, long: 900, bend: [40, 75], apart: 10, gullies: 0, logs: 0 },
        3: { gap: 48, sec: 60, long: 950, bend: [45, 85], apart: 7, gullies: 2, logs: 0 },
        4: { gap: 42, sec: 65, long: 1000, bend: [45, 90], apart: 6, gullies: 2, logs: 1 },
        5: { gap: 38, sec: 70, long: 1050, bend: [50, 95], apart: 5, gullies: 3, logs: 2 },
      } as Record<MgTier, CanoeTier>,
      /** The canoe: its length and half its width. */
      long: 60,
      half: 7,
      /** Each end (units a second), and how fast one drags the other along, standing still (times that). */
      speed: 40,
      dragging: 0.55,
      /** Scratches that crack it; no other for this long after one (s), and off a tree this long before it can bump it again. */
      scratches: 5,
      safeSec: 1,
      sameSec: 0.4,
      /** Into the lake this far. */
      lakeIn: 8,
      /** Rocks rolling down a gully: their size, speed (units a second), one every so often by tier (s), and how high a gully is. */
      rolling: { r: 7, speed: 58, everySec: [6, 6, 6, 5.5, 4.8], high: 36 },
      /** A log stops it this far over; everyone's LIFT within this long of each other (s; with 3 or 4 players). */
      logReach: 14,
      liftSec: 0.5,
      liftMoreSec: 0.8,
      /** The middle carrier: how near the canoe's middle has hold of it, and how fast they walk. */
      middleReach: 15,
      middleSpeed: 48,
      /** Four players pulling its sides apart: from how hard, tipping in this long (s), settling in this long, and set down for this long. */
      tip: { from: 0.6, sec: 1.6, settleSec: 1.5, downSec: 1 },
      /** What a card adds to the clock in Prepare (s), [2] at most. */
      foodSec: 5,
      /** In the lake, and lost: this long before the end screen (s). */
      doneSec: 2.4,
      answerSec: 2.6,
    },
    coverMe: {
      /**
       * By tier: the berries to pick, the clock (s), how often a wasp comes
       * (s) and how many there are at most, how fast they come and dive
       * (units a second), how long they hang about before a dive (s), how
       * many of them weave, and when the hornets come (of the clock).
       * TODO(wyatt): every number here. The berries and the times are the spec's.
       */
      tiers: {
        1: {
          berries: 12,
          sec: 45,
          everySec: 4.2,
          most: 2,
          speed: 34,
          dive: 70,
          nearSec: 1.6,
          weave: 0,
          hornets: [],
        },
        2: {
          berries: 16,
          sec: 50,
          everySec: 3.4,
          most: 3,
          speed: 38,
          dive: 78,
          nearSec: 1.4,
          weave: 0,
          hornets: [],
        },
        3: {
          berries: 20,
          sec: 55,
          everySec: 3,
          most: 4,
          speed: 46,
          dive: 90,
          nearSec: 1.2,
          weave: 0.4,
          hornets: [],
        },
        4: {
          berries: 24,
          sec: 60,
          everySec: 2.7,
          most: 4,
          speed: 48,
          dive: 94,
          nearSec: 1.1,
          weave: 0.5,
          hornets: [0.25],
        },
        5: {
          berries: 28,
          sec: 70,
          everySec: 2.4,
          most: 5,
          speed: 52,
          dive: 100,
          nearSec: 1,
          weave: 0.6,
          hornets: [0.15, 0.5],
        },
      } as Record<MgTier, CoverTier>,
      /** Walking (units a second), one berry this often (s), standing this near a bush, and how big a bush is. */
      speed: 62,
      pickSec: 0.6,
      reach: 17,
      bushR: 13,
      /** Bushes, the berries on each, and how long a bare one takes to grow more (s). */
      bushes: 8,
      onBush: [2, 3] as readonly [number, number],
      growSec: 9,
      /** A sting: berries dropped, how near a wasp is, and how long they're safe after (s). */
      sting: 2,
      stingR: 9,
      safeSec: 1.6,
      /** The slingshot: one pinecone this often (s), how fast it flies, and how near a wasp it pops it. */
      fireSec: 0.6,
      coneSpeed: 330,
      hitR: 11,
      /** The first wasp (s); how near they hang about, and how far past a dive goes; a hornet's speed (times a wasp's) and how long a hit leaves it dizzy (s). */
      firstSec: 2.5,
      nearBy: 48,
      past: 46,
      hornetSpeed: 1.1,
      dizzySec: 0.9,
      /** 3 or 4 players: berries and wasps, times this. */
      moreBerries: 1.5,
      moreWasps: 1.6,
      /** What a card adds to the clock in Prepare (s), [2] at most. */
      foodSec: 5,
      /** Pops and stings show this long (s). */
      puffSec: 0.6,
      /** A full basket, and out of time: this long before the end screen (s). */
      doneSec: 2,
      answerSec: 2,
      /** The bot: how long after a pinecone it fires again (s, at least and more), how far off it aims, and how many dives it steps out of. */
      bot: { fireSec: 0.65, fireMore: 0.5, miss: 9, dodges: 0.6 },
    },
    /**
     * Bear Breakfast (98-new-games.md, section 7): a camp kitchen and its
     * bears. TODO(wyatt): every number here. The tiers and the times to chop,
     * wash and cook are the spec's.
     */
    bearBreakfast: {
      /**
       * By tier, for 2 players: the clock (s), orders to serve, a bear's
       * patience (s), how many wait at once at most (the tables, but one at a
       * time at Tier I), plates that come back dirty, food that burns, and how
       * often the serving spot moves (s; 0: never).
       */
      tiers: {
        1: {
          sec: 120,
          orders: 4,
          patienceSec: 60,
          waiting: 1,
          dirty: false,
          burns: false,
          moveSec: 0,
        },
        2: {
          sec: 150,
          orders: 6,
          patienceSec: 55,
          waiting: 9,
          dirty: false,
          burns: false,
          moveSec: 0,
        },
        3: {
          sec: 180,
          orders: 7,
          patienceSec: 50,
          waiting: 9,
          dirty: true,
          burns: false,
          moveSec: 0,
        },
        4: {
          sec: 180,
          orders: 8,
          patienceSec: 45,
          waiting: 9,
          dirty: true,
          burns: true,
          moveSec: 0,
        },
        5: {
          sec: 180,
          orders: 9,
          patienceSec: 35,
          waiting: 9,
          dirty: true,
          burns: true,
          moveSec: 20,
        },
      } as Record<MgTier, BreakfastTier>,
      /** On top for each player after the second: orders, and bears waiting at once. */
      moreOrders: 2,
      moreWaiting: 1,
      /** A new bear every so often (s). A table's free again this long after its bear is fed, or stomps off. */
      bearSec: 8,
      fedSec: 1.4,
      huffSec: 6,
      /** This much of its patience left: it's getting grumpy. */
      grumpyAt: 0.25,
      /** At a stump, at the creek and in the pan (s). */
      chopSec: 2,
      washSec: 3,
      cookSec: 4,
      /** Left in the pan this long after it's cooked: it smokes, then it's burnt (s). */
      smokeSec: 5,
      burnSec: 8,
      /** Plates in the kitchen, by players, and how long until a served one is back (s). */
      plates: { 2: 4, 3: 5, 4: 6 } as Readonly<Record<number, number>>,
      plateSec: 8,
      /** The serving spot moves at least this many tiles along the counter. */
      moveLeast: 4,
      /** Walking a tile (s), and how long a press waits for a hiker to stop walking (s). */
      stepSec: 0.15,
      keepSec: 0.5,
      /** What Prepare's cards add: time, [2] at most, and patience (s). */
      foodSec: 20,
      calmSec: 10,
      /** The last order served, and out of time: this long before the end screen (s). */
      doneSec: 2.4,
      answerSec: 3,
      /** The bot: a moment before each new thing to do (s, at least and this much more), and when someone who hasn't moved counts as away (s). */
      bot: { thinkSec: 0.3, thinkMore: 0.3, awaySec: 4 },
    },
    shadowPuppets: {
      /**
       * By tier: hands for each player, hand shapes to pick from, shapes to
       * make, the clock (s), and whether hands are turned and have spots of
       * their own. All of them fall on the middle of the wall (97, section 6).
       * TODO(wyatt): every number here. The tiers are the spec's.
       */
      tiers: {
        1: { hands: 1, shapes: 4, make: 3, sec: 60, turns: false, spots: false },
        2: { hands: 1, shapes: 8, make: 4, sec: 70, turns: false, spots: false },
        3: { hands: 2, shapes: 8, make: 4, sec: 80, turns: false, spots: false },
        4: { hands: 2, shapes: 8, make: 4, sec: 90, turns: true, spots: false },
        5: { hands: 2, shapes: 8, make: 5, sec: 100, turns: true, spots: true },
      } as Record<MgTier, ShadowTier>,
      /** Hands on the wall at most, with 3 or 4 players. */
      mostParts: 6,
      /**
       * With this many hands, each has a spot of its own at any tier: piled
       * right on each other, one is always hidden. TODO(wyatt): [5].
       */
      spotsFrom: 5,
      /** Four hands need more than Tier I's four shapes to pick from. TODO(wyatt): [6] with 4 players. */
      crowd: { players: 4, shapes: 6 },
      /** Half a hand's width: in the middle, and in spots of their own (at most [72] px wide in all). */
      r: { middle: 32, spots: 28 },
      /** How far off the middle a hand's own spot is, at least and at most. */
      off: [4, 8] as readonly [number, number],
      /** Every hand changes the whole shape by this many pixels at least, so none is hidden. */
      shows: 60,
      /** Right when no more pixels than this are different. */
      differs: 12,
      /** Tiers IV and V: how many hands are turned. */
      turnChance: 0.55,
      /** A shape they've made glows this long, and the clock waits (s). */
      glowSec: 1.4,
      /** What a card adds to the clock in Prepare (s), [2] at most. */
      foodSec: 5,
      /** The last shape, and out of time: this long before the end screen (s). */
      doneSec: 2.2,
      answerSec: 2.8,
      /** The bot: it looks, then picks and turns this often (s), and how many first picks are wrong. */
      bot: { lookSec: 2.4, pickSec: 2.2, turnSec: 0.7, wrong: 0.35 },
    },
  },

  /**
   * Play Together, the multiplayer test (61-play-together-test.md). Nothing
   * here is saved; `src/net/` reads it.
   */
  together: {
    /**
     * Room codes (§3): a word from the list (`ROOM_WORDS` in
     * net/roomCode.ts, this many) and a number from `min` to `max`.
     * TODO(wyatt): [48] words, [10] to [99].
     */
    code: { words: 48, min: 10, max: 99 },
    /** A join asks for a window on this computer this long before trying PeerJS (s, §1, §4). TODO(wyatt): [0.4]. */
    localWaitSec: 0.4,
    /** Joining gives up after this long (s, 65 §4): a relay can take a few seconds more on a phone. TODO(wyatt): [20]. */
    joinGiveUpSec: 20,
    /** The room server has this long to answer a join before "Couldn't reach the room server" (s, 65 §4). TODO(wyatt): [6]. */
    serverWaitSec: 6,
    /** Found the room but not linked for this long: STILL CONNECTING (s, 65 §4). TODO(wyatt): [6]. */
    stillConnectingSec: 6,
    /** Watching a new link: this often until its connection is there (ms, 65 §4). */
    watchEveryMs: 100,
    /**
     * Losing the room server (65 §3): try again after the first, then every
     * second (s). A code the server still holds from before is asked for
     * again for the third, then the room gets a new one.
     * TODO(wyatt): [2], [3], [30].
     */
    reconnectSec: { first: 2, every: 3, keepCode: 30 },
    /** Always asked, to find a direct way between two devices (65 §2). */
    stun: [
      'stun:stun.l.google.com:19302',
      'stun:stun1.l.google.com:19302',
      'stun:stun.cloudflare.com:3478',
    ] as const,
    /** The relay's settings, when they come from an address, get this long (s, 65 §2). TODO(wyatt): [4]. */
    turnFetchSec: 4,
    /** The relay check waits this long for the relay (s, 65 §5). TODO(wyatt): [5]. */
    relayCheckSec: 5,
    /** COPY DETAILS says COPIED for this long (s, 65 §5). TODO(wyatt): [1.5]. */
    copiedSec: 1.5,
    /** No message at all for this long is a lost connection (s, §4). TODO(wyatt): [5]. */
    lostAfterSec: 5,
    /** Each side pings this often (s), and the chip averages the last `pingKeep` (§4). TODO(wyatt): [1] and [5]. */
    pingEverySec: 1,
    pingKeep: 5,
    /**
     * Signal bars (§4): 4 under the first round trip (ms), 3 under the
     * second, 2 under the third, else 1. TODO(wyatt): [40], [80], [150].
     */
    barsUnderMs: [40, 80, 150] as const,
    /** The link's kind is read from the connection's stats again this often (s, §4). TODO(wyatt): [5]. */
    kindEverySec: 5,
    /** The test (§8): each computer sends its hiker's place this many times a second while it moves, and while it stands still. TODO(wyatt): [30] and [4]. */
    sendMovingPerSec: 30,
    sendStillPerSec: 4,
    /** Smoothing (§8): the other hiker's last [10] places, drawn [100] ms behind. TODO(wyatt): [10], [100]. */
    smoothKeep: 10,
    smoothBehindMs: 100,
    /** The other hiker is drawn at this opacity (§8). TODO(wyatt): [55%]. */
    otherOpacity: 0.55,
    /**
     * The test's box (§8): "Dodge's box at Tier I's size". Dodge's boxes go
     * by animal, not tier, so it's the prototype's (zzConnect.tsx: 640 × 560
     * at its 4× scale), in scene units, in the middle of the space between
     * the HUDs, as there's no portrait over it. TODO(wyatt): 160 × 140, the
     * prototype's.
     */
    box: [160, 140] as const,
    /**
     * Where the hikers start in the test (§8): the host's this far left of
     * the box's middle, the joiner's this far right, so the two don't
     * start on top of each other (scene units). TODO(wyatt): 30, Claude's call.
     */
    startFromMiddle: 30,
    /** The `D` box reads its numbers again this many times a second (§8). TODO(wyatt): 4, Claude's call. */
    numbersPerSec: 4,
    /** The pretend player (§9). */
    pretend: {
      /** Its messages arrive this late (ms), give or take `wobbleMs`. TODO(wyatt): [60] and [±20]. */
      lagMs: 60,
      wobbleMs: 20,
      /** This share of its `pos` messages never arrives. TODO(wyatt): [5%]. */
      dropPos: 0.05,
      /** It walks its loop this fast (scene units a second; Dodge's own speed is 80). TODO(wyatt): 30, Claude's call. */
      walkSpeed: 30,
      /** Its loop keeps this far inside the box's walls (scene units). TODO(wyatt): 22, Claude's call. */
      loopInset: 22,
      /** At the Trailhead it looks around this often (ms). TODO(wyatt): 100, Claude's call. */
      thinkMs: 100,
      /** Packing, it does something this often, and looks at a new scan first (ms). TODO(wyatt): Claude's call. */
      packMs: 1800,
      packLookMs: 6000,
    },
  },
  /**
   * Morale types (09-hikers.md; Phase 10.7): checked at the end of every
   * phase for +1, −1 or nothing. Counts include the hiker. TODO(wyatt).
   */
  moraleTypes: {
    change: 1,
    /** Extrovert +1 and Introvert −1 at this many hikers on the tile or more. */
    crowd: 3,
    /** Ambivert: +1 with 2 or 3 on the tile; −1 alone or at this many or more. */
    bigGroup: 4,
    /** Foody (Appetite) and Energetic (Energy): +1 at this or more, −1 at the low mark or less. */
    high: 7,
    low: 3,
  },

  /** Level-up offers (01-design-doc.md, "Leveling"; 02, "Trait rules"). */
  levelUp: {
    /** Levels 1–3 offer this many options; from level 4, one more a level, up to `maxOptions`. */
    options: 3,
    maxOptions: 6,
    /** Options that can come from any class, not just the hiker's own. TODO(wyatt): [1]. */
    anyClass: 1,
    /**
     * Morale traits come up less often: each option is first a type, Trail and
     * Utility at 1 each and Morale at this, then a trait of that type. TODO(wyatt).
     */
    moraleWeight: 0.5,
    /** The chance an option is a new slot instead of a trait. TODO(wyatt): first guess. */
    slotChance: 1 / 8,
    /** A new slot's type: T and U most common, the mixed slots rarer, W rarest. TODO(wyatt). */
    slotWeights: { T: 4, U: 4, 'T/U': 2, 'T/M': 2, 'U/M': 2, W: 1 },
  },

  /**
   * Sleep's Energy. Without a shelter it loses none but gains none
   * (36-phase-12b.md, section 16, Wyatt Nov 28; it was +2); in a shelter it
   * gains `shelteredEnergy` (29-core-loop.md, section 2). Items and traits
   * that add to sleep still add, and a night without sleep still costs
   * night.noSleepEnergy. TODO(wyatt): [0] and [+4].
   */
  sleep: {
    energy: 0,
    /**
     * A shelter's sleep Energy is its own, by Quality (items.shelters; 37,
     * section 6). A campsite has none of its own. TODO(wyatt): a campsite
     * sleeps at [4], today's old sheltered Energy, until you say otherwise.
     */
    campsiteEnergy: 4,
    /** The ranger station's free night (Rest & Go): unchanged by Phase 12c. TODO(wyatt): [4]. */
    stationEnergy: 4,
  },

  /**
   * Sit by the Fire (39-phase-12c.md, section 22; Wyatt): any phase, no
   * Energy or Appetite, but it uses the hiker's action. When `company` or
   * more hikers sit by the fire on a tile in a phase, each gains `morale`
   * (a hiker who joins later gains it too). Its XP is xp.fire.
   */
  sitByFire: { company: 2, morale: 1 },

  chance: {
    /** A "chance" with no number in the trait text. */
    default: 0.25,
  },

  /**
   * Pass and play (72-pass-and-play.md). TODO(wyatt): every number here is
   * a first guess. The handoff: Enter or Space continue after
   * `handoffKeyDelaySec` ([0.5] s, so a key held from the last turn doesn't
   * skip it); on the phone stage its window is `phoneScale` of the computer's
   * (about [0.6]). A `time` minigame's parts (section 7.3): each rounded to
   * `partRoundSec` ([0.5] s) and at least `minPartSec` ([5] s).
   * `turnWaits`: a turn whose hikers have all acted waits for the big
   * DONE · {NEXT}'S TURN (97-co-op-changes.md, section 3.1; Wyatt kept it).
   */
  coop: {
    turnWaits: true as boolean,
    handoffKeyDelaySec: 0.5,
    phoneScale: 0.6,
    partRoundSec: 0.5,
    minPartSec: 5,
  },
  /**
   * Endless (56-custom-black-diamond-and-shop.md, section 15): past Black
   * Diamond's summit, loops of The Blaze. Each loop has `loopRows` middle rows
   * and an end tile (so it adds `loopRows + 1` to the rows climbed), every
   * challenge at `tiers`. TODO(wyatt): [7] rows, all Tier [V].
   */
  endless: {
    loopRows: 7,
    tiers: [5] as readonly number[],
  },

  /**
   * Stamps (74-stamps-daily-and-pass-and-play.md, section 3): each stamp's
   * need for tiers I–V. "All" needs (every minigame, hiker and biome) are
   * read from the content, not written here. Levels go easy < medium < hard
   * < blackDiamond ("Medium or harder").
   */
  stamps: {
    /** TODO(wyatt): the counts for tiers I–V (spec 74, section 3.1). */
    challenger: [10, 25, 50, 75, 100] as readonly number[],
    opportunist: [5, 10, 15, 25, 35] as readonly number[],
    untouchable: [1, 3, 5, 10, 25] as readonly number[],
    crafter: [5, 10, 25, 50, 100] as readonly number[],
    /** Camp Cook, Toolmaker, Tailor and Builder. */
    byType: [3, 5, 10, 25, 50] as readonly number[],
    recipeBook: [5, 10, 20, 30, 50] as readonly number[],
    capCollector: [25, 50, 75, 125, 250] as readonly number[],
    goldenTouch: [10, 50, 150, 300, 600] as readonly number[],
    oldFavorite: [3, 5, 10, 15, 20] as readonly number[],
    noEndInSight: [5, 10, 25, 35, 50] as readonly number[],
    /** Tiers I–IV; V is every minigame (challenges and opportunities, in the catalog). */
    minigameMaster: [10, 25, 40, 55] as readonly number[],
    /** Tiers I–IV; V is every biome. */
    biomePassport: [3, 5, 8, 11] as readonly number[],
    /** Tiers I–IV; V is every hiker who isn't WIP. */
    manyFriends: [4, 10, 20, 30] as readonly number[],
    /** Tiers I–IV; V is every hiker with paths. */
    trailMaster: [1, 5, 10, 20] as readonly number[],
    /** Party Animal: the party's level in one hike. */
    partyAnimal: [5, 10, 12, 15, 20] as readonly number[],
    /**
     * Overcome: this many challenges beaten at this tier or higher (Wyatt,
     * Dec 20: a Tier V win counts toward every lower tier's count too).
     * TODO(wyatt): [10] II+, [10] III+, [10] IV+, [10] V, [25] V.
     */
    overcome: [
      { count: 10, tier: 2 },
      { count: 10, tier: 3 },
      { count: 10, tier: 4 },
      { count: 10, tier: 5 },
      { count: 25, tier: 5 },
    ] as readonly { count: number; tier: number }[],
    /**
     * Master Crafter: this many items of this item tier or higher (read like
     * Overcome). TODO(wyatt): a Tier III, [5] III, [5] IV, [10] IV, [25] IV (a
     * Tier V until Dec 21, when those items went; 80, section 4).
     */
    masterCrafter: [
      { count: 1, tier: 3 },
      { count: 5, tier: 3 },
      { count: 5, tier: 4 },
      { count: 10, tier: 4 },
      { count: 25, tier: 4 },
    ] as readonly { count: number; tier: number }[],
    /**
     * Quick Feet: a summit in at most this many days a biome (days ÷
     * biomes), on this level or harder. Wyatt, Dec 20: 9 / 8 / 7 / 7 / 6.
     */
    quickFeet: [
      { days: 9, level: 'easy' },
      { days: 8, level: 'medium' },
      { days: 7, level: 'medium' },
      { days: 7, level: 'hard' },
      { days: 6, level: 'hard' },
    ] as readonly { days: number; level: DifficultyId }[],
    /**
     * Happy Campers: a summit where no hiker's Morale went this low or
     * lower, on this level or harder. TODO(wyatt): never 0, [2], [3], [5], [7].
     */
    happyCampers: [
      { never: 0, level: 'medium' },
      { never: 2, level: 'medium' },
      { never: 3, level: 'medium' },
      { never: 5, level: 'hard' },
      { never: 7, level: 'hard' },
    ] as readonly { never: number; level: DifficultyId }[],
    /**
     * The feat ladder (Not a Scratch): summits needed on Medium or harder
     * and on Hard or harder for each tier; tier I is once on any level.
     * TODO(wyatt): I once, II once Medium+, III 3 Medium+, IV 1 Hard+ and 5
     * Medium+, V 5 Hard+.
     */
    ladder: [
      { any: 1, medium: 0, hard: 0 },
      { any: 0, medium: 1, hard: 0 },
      { any: 0, medium: 3, hard: 0 },
      { any: 0, medium: 5, hard: 1 },
      { any: 0, medium: 0, hard: 5 },
    ] as readonly { any: number; medium: number; hard: number }[],
    /** Dog Pack and Mixed Bag: the level for each tier, and full length from tier IV. */
    party: [
      { level: 'easy', full: false },
      { level: 'medium', full: false },
      { level: 'hard', full: false },
      { level: 'hard', full: true },
      { level: 'blackDiamond', full: false },
    ] as readonly { level: DifficultyId; full: boolean }[],
    /**
     * What each tier's caps are, collected in the Gallery (section 3.7).
     * TODO(wyatt): [1], [2], [3], [5] golden; [10] golden and [3] prismatic at V.
     */
    rewards: [
      { gold: 1, prism: 0 },
      { gold: 2, prism: 0 },
      { gold: 3, prism: 0 },
      { gold: 5, prism: 0 },
      { gold: 10, prism: 3 },
    ] as readonly { gold: number; prism: number }[],
    /** Stamps on the pass (section 3.9). */
    onPass: 6,
    /** The end-of-hike window: new stamps shown (on the phone stage too), then AND n MORE; Also got closer rows. */
    window: { shown: 3, phoneShown: 2, closer: 4 },
    /** A new stamp's press: ms between stamps (TODO(wyatt): [250]) and the press's length. */
    arriveGapMs: 250,
    pressMs: 160,
  },

  /** The Daily Challenge (74-stamps-daily-and-pass-and-play.md, section 4). */
  /**
   * The booklet (78-the-booklet.md): the page flip's speed and depth, the
   * crossfade with reduced motion, and the secret line's acorn.
   */
  booklet: {
    /** TODO(wyatt): a page turns in [520] ms on a computer and [380] ms on a phone (section 3). */
    flipMs: { computer: 520, phone: 380 },
    /** TODO(wyatt): the flip's perspective, [4200] px. */
    perspective: 4200,
    /** TODO(wyatt): with reduced motion, a [150] ms crossfade in place of the flip. */
    fadeMs: 150,
    /** TODO(wyatt): the secret's acorn, [22] px at [35]% opacity (section 7). */
    acorn: { size: 22, opacity: 0.35 },
  },
  daily: {
    /** TODO(wyatt): each kept theme's weight [1], and no theme twice in [7] days. */
    themeWeight: 1,
    noRepeatDays: 7,
    /** The day's mix: this many challenge games (TODO(wyatt): [12]). */
    mixGames: 12,
    /** Money Talks' opportunities in every biome (TODO(wyatt): [2] a section). */
    opportunitiesPerSection: 2,
    /** Cap Toll: hold this many caps × the biome's number to check in (Wyatt: hold, not pay). TODO(wyatt): [20]. */
    capToll: 20,
    /** Small Party: 2 or 3 hikers. */
    smallParty: [2, 3] as readonly number[],
    /**
     * The first summit of the day's bonus, by level band (section 4.7).
     * TODO(wyatt): Easy [10]; Medium [20]; Hard [30] and [2] prismatic; Very Hard [40] and [5] prismatic.
     */
    bonus: {
      easy: { gold: 10, prism: 0 },
      medium: { gold: 20, prism: 0 },
      hard: { gold: 30, prism: 2 },
      veryHard: { gold: 40, prism: 5 },
    },
    /**
     * Custom's hardness score's bands: Medium from [0.5], Hard from [1.5],
     * Very Hard from [2.5]. TODO(wyatt): Very Hard from 2.1 here, not [2.5]:
     * your Very Hard dials (Hard's, tiers +1, an injury less) score 2.2–2.3,
     * and Hard's own score 1.9.
     */
    bands: { medium: 0.5, hard: 1.5, veryHard: 2.1 },
    /** Very Hard's dials (Wyatt, Dec 20): Hard's, with challenge tiers +1 and an injury limit 1 lower. */
    veryHard: { tierOffset: 1, injuryLimit: -1 },
    /**
     * The hikers' paths (76-daily-paths-geocache-and-gallery.md, sections 1.2,
     * 1.3 and 1.6). TODO(wyatt): the badge [38] px on the computer and [30]
     * on the phone; the pop-up [380] wide on the computer and [640] on the
     * phone; the tests' sample of [60] days.
     */
    paths: {
      badgePx: { computer: 38, phone: 30 },
      popupPx: { computer: 380, phone: 640 },
      /** The computer's pop-up starts this far left of the badge's middle (Claude's call, from the mock-up). */
      arrowFromLeft: 100,
      sampleDays: 60,
    },
  },

  /**
   * The Storm (54-difficulty-storm-and-food.md, section 6): which biomes have
   * it is the hike's own rule (`state.rules.storm`), saved when it's made.
   */
  storm: {
    /** Rows it moves up each morning. TODO(wyatt): [1]. */
    rowsPerDay: 1,
    /**
     * Black Diamond's last third of the trail (`rules.stormFastLastThird`;
     * 56, section 13.1). TODO(wyatt): [2].
     */
    fastRowsPerDay: 2,
    /**
     * After it catches up to a new area's line (Black Diamond; 56, section
     * 13.2), the mornings it waits before it moves again. TODO(wyatt): [1].
     */
    catchUpWaitDays: 1,
    /** Lost the first time a hiker is caught on this hike. TODO(wyatt): [3]. */
    lostFirst: 3,
    /** Lost added each phase after that, in the storm. TODO(wyatt): [1]. */
    lostEachPhase: 1,
    /** The look (section 6.4), in map px and seconds. TODO(wyatt): every number below. */
    look: {
      /** How far above the front line the ragged front strip starts: [100]. */
      frontAbovePx: 100,
      /** The soft shadow on the land just ahead of the front, fading up: [200]. */
      shadowPx: 200,
      /** The field's slow sideways drift: [6] px a second. */
      driftPxPerSec: 6,
      /**
       * The drift by transform (68-hike-lag-and-crashes.md, section 3): the cloud tile sits on a
       * box this much wider than the field, which slides this far and starts over. A whole
       * number of tiles (512 px each), or the loop jumps. TODO(wyatt): [512], spec 68 §3.
       */
      driftWiderPx: 512,
      /**
       * The drift with Lighter effects on (68, section 3): 0 holds it still. The spec offered a
       * crawl of [8] px a second, faster than today's 6, so Wyatt picked stopping it. Above 0, it
       * drifts this fast instead. TODO(wyatt): [0], spec 68 §3.
       */
      lighterDriftPxPerSec: 0,
      /** A faint lightning flash on a patch of cloud, every [8–14] s. */
      flashEverySec: [8, 14] as const,
      /** The front sliding up to its new row at dawn: [1.2] s. */
      slideSec: 1.2,
      /** Hiker tokens in the storm: opacity [0.62], brightness ×[0.62], saturation ×[0.75]. */
      token: { opacity: 0.62, brightness: 0.62, saturate: 0.75 },
    },
  },

  /** Weather (05-nights-and-weather.md, Phase 6). */
  weather: {
    /**
     * The schedule (Phase 10.6): each weather lasts this many days, then the
     * next is drawn from the biome's odds (`biomes.weatherOdds`, Phase 12f).
     * TODO(wyatt): [1–3] days.
     */
    schedule: {
      days: { min: 1, max: 3 },
    },
    /** How many days ahead the forecast shows. */
    forecastDays: 3,
    /** On a tile with the weather's node, its resource cards are this many times as likely. TODO(wyatt): [1.5×]. */
    boost: 1.5,
    /**
     * On any tile, each resource card's chance to be one of the weather's node's
     * resources instead (with a small weather icon). TODO(wyatt): [10%].
     */
    swapChance: 0.1,
  },

  /** Condition numbers from 02-traits-and-conditions.md (Phase 6). */
  conditions: {
    /**
     * Sleepy, Nauseous, Bored, Sated: the stat change while it lasts.
     * Energized has none since Dec 5: its stacks pay Energy costs instead.
     */
    shift: { sleepy: -2, nauseous: -2, bored: -2, sated: 1 },
    /** Energized's stacks on the Energy bar (48-hikers-games-and-gallery.md, section 3). TODO(wyatt): [#E9B44C]. */
    energized: { color: '#E9B44C' },
    /** "Can't go above": Dejected (Morale), Inappetent (Appetite), Buzzed (Energy). */
    caps: { dejected: 5, inappetent: 7, buzzed: 7 },
    /** Strained: extra Energy lost each time. Happy (Inspired before 12g): extra Morale gained each time. */
    strainedExtra: 1,
    /** Food Poisoning: food gives this much less Appetite. */
    foodPoisoning: 2,
    happyExtra: 1,
    /** Sluggish: extra Appetite to move. */
    sluggishAppetite: 1,
    /** Lucky and Unlucky: Luck when scavenging (and crafting, Phase 8). */
    luck: 1,
    /** Weak: item slots lost. Tunnel Vision: cards lost. */
    weakSlots: 1,
    tunnelVisionCards: 1,
    /** Wet (each day), Soaked and Allergies (each phase): Morale lost. */
    moraleLoss: 1,
    /**
     * Ringing Ears: "each phase, a chance to lose 1 Morale (75%), or 1 Energy at
     * night (25%)". TODO(wyatt): read as 75% for Morale in a day phase, 25% for
     * Energy at night.
     */
    ringingEars: { dayMorale: 0.75, nightEnergy: 0.25 },
    /** Shivering: Frozen at this many; an injury and back to 0 at this many. */
    shivering: { frozenAt: 3, injuryAt: 5 },
    /** Burning: −1 maximum Energy a stack; an injury and back to 0 at this many; cools 1 a quiet night. */
    burning: { injuryAt: 5, coolPerNight: 1 },
  },

  /** Numbers used by specific traits (see src/content/traits.ts). */
  traits: {
    /** The most trait slots a hiker can have (02-traits-and-conditions.md). */
    maxSlots: 6,
    leader: { moveAllDiscount: 1 },
    // ── Trail traits (Phase 10a step 2), from 02-traits-and-conditions.md ──
    independent: { discount: 1 },
    glutton: { appetite: 1 },
    strong: { slots: 1 },
    mule: { slots: 2 },
    short: { discount: 1, slots: -1 },
    /** "25% chance to cost no Appetite"; "every food restores 1 less". */
    neverHungry: { chance: 0.25, food: -1 },
    /**
     * "Moving the group costs 1 Energy instead of Appetite." TODO(wyatt): the
     * doc's open question; first guess: a flat 1 Energy in place of all the
     * mover's Appetite for the Move All.
     */
    puller: { energy: 1 },
    manager: { reach: 1 },
    fast: { extraAppetite: 1 },
    hardy: { moraleCost: 2, shorten: 1 },
    lookout: { reach: 1 },
    sherpa: { reach: 1 },
    /** "A chance to restore 1 Energy": the doc's default chance. */
    photosynthesis: { chance: 0.25, energy: 1 },
    splitter: { appetite: 1 },
    soldiersMarch: { discount: 1 },
    // ── Utility traits (Phase 10a step 3), from 02-traits-and-conditions.md ──
    collaborative: { luck: 1 },
    focused: { luck: 1 },
    ecoConscious: { drain: 1 },
    /** "Higher chance of acorn caps." TODO(wyatt): first guess, caps cards twice as likely. */
    squirrely: { capsWeight: 2 },
    /**
     * Lead Stomach and Destroyer spend resources. TODO(wyatt): first guess, the
     * ones the hiker has the most of go first.
     */
    leadStomach: { resources: 2, appetite: 1 },
    destroyer: { resources: 3, gain: 1 },
    charismatic: { caps: 2 },
    frugal: { caps: 1 },
    nonNonProfit: { percent: 50 },
    thumb: { cards: 1, abundance: 1 },
    /** Chances the doc doesn't number use its default (25%). */
    chef: { chance: 0.25, appetite: 1 },
    carefulHands: { min: 0, max: 3 },
    teacher: { percent: -50 },
    pockets: { chance: 0.25 },
    savvy: { chance: 0.25 },
    handy: { cards: 1 },
    proficient: { cards: 2 },
    fortunate: { luck: 1 },
    /**
     * Therapist: 1 Morale to shorten every negative condition on the tile by 1
     * day. TODO(wyatt): a phase-based condition loses a day's worth (3 phases).
     */
    therapist: { morale: 1, days: 1 },
    liberal: { energy: 1 },
    /**
     * Talented: "+1 to the numbers on items this hiker crafts". TODO(wyatt):
     * read as each item's main number: food +1 Appetite, a tool +1 use,
     * clothes +1 day of durability (shelters and trinkets have none).
     */
    talented: { bonus: 1 },
    closer: { luck: 1 },
    lovinglyMade: { morale: 8, luck: 1 },
    dreamAlchemist: { chance: 0.1 },
    alchemist: { resources: 2 },
    singer: { morale: 1 },
    /** Thrill Seeker (Nov 6): losing this much Energy in one phase gives Energized for this many days. */
    thrillSeeker: { energyLost: 3, days: 1 },
    stoic: { moraleCost: 2, gain: 1 },
    extrinsic: { together: 1, alone: -1 },
    // ── Morale traits (Phase 10a step 4), from 02-traits-and-conditions.md ──
    /** The usual Morale a Morale trait gives or takes. */
    morale: 1,
    zen: 2,
    foody: { high: 8, low: 5 },
    dressed: { many: 2 },
    slowAndSteady: { forward: -2 },
    misophonia: { otherEats: -1, craftsFood: 2 },
    rainLover: { extra: 1 },
    showGirl: { extra: 1 },
    // ── Family, special and unique traits (Phase 10a step 5) ──
    /** Fetch reaches the next tile; on Boss's days (Tag Team) 2 tiles, and items too. */
    fetch: { reach: 1 },
    dogWhisperer: { cards: 1 },
    /** Boss & Gracie: Boss's days are odd (TODO(wyatt)); both reach 2 tiles. */
    tagTeam: { reach: 2 },
    fluffy: { fur: 1 },
    nosework: { luck: 3 },
    yodeler: { reach: 2, morale: 1, mountain: 2 },
    stylish: { luck: 1, days: 3 },
    /** Loud gives Ringing Ears at night. TODO(wyatt): for a phase, to the others on the tile. */
    loud: { reach: 1, ringingEarsPhases: 1 },
    rabbitDiet: { appetite: 1 },
    /** The bracketed numbers in 07-characters.md. TODO(wyatt). */
    forgetful: { chance: 0.5 },
    snores: { shield: 50, sleep: -1 },
    lanky: { chance: 0.25 },
    spoiled: { appetite: 1 },
    fluffArmor: { chance: 0.5 },
    hypeDog: { reach: 1, days: 1 },
    luckyCharm: { luck: 1 },
    cuddleBuddy: { morale: 1 },
    justAroundTheNextCorner: { tiles: 3, alone: 0.75, group: 0.25 },
    /** Coach's Motivated, and Good Boy's (his action, given this phase). TODO(wyatt): how long. */
    coach: { days: 1 },
    comedian: { morale: 1 },
    easyMode: { less: 1 },
    // ── XP traits (Phase 10a step 6) ──
    /** Wise: others on the tile gain this share of what this hiker gains (rounded up). */
    wise: { percent: 50 },
    /** Mentor: others on the tile gain this much more each time. TODO(wyatt): [1]. */
    mentor: { extra: 1 },
    /** Storyteller: others on the tile gain this at the fire. TODO(wyatt): [2]. */
    storyteller: { xp: 2 },
    linguist: { perOther: 1 },
    /** Trainer: Pets on the tile gain this much more. */
    trainer: { percent: 50 },
    /** MBA: caps for each level of the new level (3 at level 1, 6 at level 2…). TODO(wyatt). */
    mba: { capsPerLevel: 3 },
    forager: { cards: 1 },
    gambler: { usesPerDay: 1 },
    /** "Higher chance of drawing that node's resources." TODO(wyatt): first guess. */
    finder: { nodeWeight: 1.5 },
    /** "Much higher chance … and of ×2 results." TODO(wyatt): first guess; ×2 means ×2 and Wild ×2 cards. */
    hound: { nodeWeight: 3, doubleWeight: 2 },
    /** "Higher chance of Item find cards." TODO(wyatt): first guess; Choice items aren't included. */
    archaeologist: { itemFindWeight: 2 },
    /**
     * Copier and Copydog: 1 extra resource per hiker who scavenged this tile
     * earlier the same day. TODO(wyatt): the extra is one more of the first
     * resource taken, and cards with no resources (caps, items) get none.
     */
    copier: { appetiteEach: 1 },
  },

  /**
   * Presents (85-holiday-hikers-skill-trails.md, section 2): only the holiday
   * hikers' steps make them, and they're never in a random pool. Their
   * recipes are in `trails.grammyClause` and `trails.lelf`.
   */
  presents: {
    /** Opening one costs the opener's action and this much Energy (Wyatt's 2; Green is Claude's call). */
    openEnergy: 2,
    /** A Black Present's (Wyatt, Dec 22). */
    blackOpenEnergy: 1,
    /** Stations buy Presents. TODO(wyatt): [first guess] they won't. */
    sellable: false,
    /** Opening one with cards: how many are flipped, and how many are kept (crafting's own). */
    flips: 3,
    keeps: 1,
    /**
     * A Green Present: how much Quality it loses from the Present it's made
     * from, never below 1, and what each type takes. TODO(wyatt): the [2].
     */
    green: {
      qualityDrop: 2,
      cost: { food: 2, clothes: 2, tool: 2, shelter: 3 },
    },
    /**
     * Advent Chocolates (section 4.5): each bite's Appetite by Quality 1 to 5
     * before Lelf's levels, and how long its condition lasts before Advent
     * Calendar II. TODO(wyatt): the [1 phase]. `wrappers`: Wyatt's six.
     */
    chocolate: { phases: 1, appetite: [0, 1, 1, 0, 1], bites: 1, wrappers: 6 },
  },

  /**
   * Plush hikers (Nov 20 update, 07-characters.md): Energy and Appetite are one
   * bar, Stuffing. At `low` or less they can't move the group and can only
   * sleep at night; at `veryLow` or less they can only sleep, and their traits
   * are off (56-custom-black-diamond-and-shop.md, section 24); at 0, an injury.
   * TODO(wyatt): [12], [7] and [5] (very low was [3]; Wyatt's "about 5").
   */
  plush: { stuffingMax: 12, low: 7, veryLow: 5 },

  rules: {
    /** Passed-out hikers skip the camp-step drains: they're out cold (Wyatt, Nov 7). */
    passedOutHikersDrainAtCamp: false,
    /** TODO(wyatt): two percentage modifiers multiply in turn (−50% twice = 25%) rather than add. */
    percentModifiersMultiply: true,
    /**
     * Who can be brought along by Move All (Wyatt, Nov 14): anyone who hasn't
     * acted, however tired or hungry, since another hiker moves them. Being
     * brought still uses their action.
     */
    exhaustedOrFatiguedCanBeBrought: true,
    /**
     * TODO(wyatt): once no one but plushes is left on the trail to carry them
     * (everyone else has checked in, or can't act), a plush moves by itself
     * and checks itself in, so a hike can't get stuck. 55 §27 doesn't say.
     */
    strandedPlushMovesAlone: true,
  },

  /** One section's trail: a tree from the trailhead to the checkpoint (Phase 2). */
  trail: {
    /** Rows between the trailhead and the checkpoint (Wyatt, Nov 3: like the mockup). */
    middleRows: 5,
    minWidth: 2,
    maxWidth: 3,
    /** How a row's width changes from the row below. Leans wider so the trail branches out. */
    widthChangeWeights: { grow: 2, same: 1, shrink: 1 },
    /** When a row shifts sideways, how much more likely it is to shift back toward the center. */
    recenterWeight: 2,
    /** Chance to keep each optional line up to the next row (every tile always keeps one). */
    keepUpLineChance: 0.7,
    /** Chance of a sideways line between neighbours in the same row. */
    sidewaysLineChance: 0.35,
    lineKindWeights: LINE_KIND_WEIGHTS,
    /** How many nodes a middle tile has. TODO(wyatt): first guess. */
    nodeCountWeights: { 1: 35, 2: 45, 3: 20 } as Record<1 | 2 | 3, number>,
    /** At most this many nodes of one type on a tile (2 = a double node). */
    maxSameNode: 2,
    /** Chance a node spot is a Cap node instead of a resource node. TODO(wyatt): first guess. */
    capNodeChance: 0.06,
    /** Chance a resource node is a Bounty node. TODO(wyatt): first guess. */
    bountyChance: 0.06,
    /** Chance each node starts revealed (Wyatt, Nov 3: about 1 in 3). */
    nodeRevealedChance: 1 / 3,
    /** Chance a middle tile is a special space (Wyatt, Nov 3: about 1 in 3). */
    specialChance: 1 / 3,
    specialWeights: SPECIAL_WEIGHTS,
    narrowCapacity: { min: 1, max: 3 },
    /**
     * Side features attach to non-special middle tiles, at most one of each per section.
     * The Merchant's roll only counts when the difficulty's `merchantEachBiome`
     * is off; when it's on, every biome has a pop-up anyway (51, section 2.2).
     * TODO(wyatt): first guess at how often.
     */
    sideFeatures: {
      merchant: { chance: 0.12, maxPerSection: 1 },
      trader: { chance: 0.08, maxPerSection: 1 },
    },
    /**
     * The Trail Sign (51-past-hikes-pop-up-shops-and-trail-signs.md, section
     * 6.1): how many tiles it shows, each count equally likely, picked when
     * the biome is made from tiles with a card. TODO(wyatt): 1, 2 or 3.
     */
    trailSign: { picks: [1, 2, 3] as readonly number[] },
  },

  biomes: {
    nodeWeights: BIOME_NODE_WEIGHTS,
    weatherOdds: BIOME_WEATHER_ODDS,
    resourceWeights: BIOME_RESOURCE_WEIGHTS,
    lineKinds: BIOME_LINE_KINDS,
    effects: BIOME_EFFECTS,
  },

  /**
   * The hike's score (43-phase-12f.md, section 11; the prototype's score.js).
   * Every target is per trail row (the hike's middle rows, all sections:
   * Medium 3 × 5 = 15). TODO(wyatt): every number here is from the spec's
   * brackets: P and P+ for each row, the letters' points, the injuries' and
   * abandoned hikers' letters, the letters' points for those two rows, and
   * Hike Abandoned's F++ [80], F+ [60] and F [35].
   */
  score: {
    /** A row's letter from its points (100 is perfect); below D is F. */
    letters: [
      ['A+', 90],
      ['A', 80],
      ['B', 70],
      ['C', 55],
      ['D', 40],
    ] as const,
    /** Challenges: pass rate × Z, Z = faced ÷ the straight route's challenges, at most ×2. */
    challenges: { zCap: 2, perfect: 1.6, plus: 1.9 },
    /**
     * Caps (53-dec-7, section 5): P is `perRow` a trail row, at most `max` for
     * the hike's biomes; P+ is `plus` × P. The packing machine's caps count.
     * 55-medium-fixes-caps-and-the-shop.md, section 5 (Wyatt: "maybe to 25 on
     * Medium for perfect"): Medium normal 25, Easy normal 18, Hard 32, Medium
     * full 38. TODO(wyatt): [1.8], [25], [38], [1.3].
     */
    caps: { perRow: 1.8, max: { 2: 25, 3: 38 } as Readonly<Record<number, number>>, plus: 1.3 },
    /**
     * An Easy or Medium hike at full length adds this to the overall average
     * at the summit (54, section 3.2): it can lift a letter, at most A+, and
     * never makes a P. TODO(wyatt): [5].
     */
    fullLengthBonus: 5,
    /**
     * Items crafted: P is `perfect` a trail row (55, section 5; Wyatt: "around
     * 4–5 items per biome on Medium"), so Medium normal 9, Easy normal 7, Hard
     * 12, Medium full 14; P+ is `plus` × P. TODO(wyatt): [0.65], [1.4].
     */
    crafted: { perfect: 0.65, plus: 1.4 },
    /**
     * Party level: perfect at 3/5 of the rows (was 2/3; 59, section 19: a
     * normal Medium's 15 rows need Level 9), P+ two levels past it.
     * TODO(wyatt): [3/5]; Wyatt will send what level his XP-hiker runs reach.
     */
    level: { perfect: 3 / 5, plusExtra: 2 },
    /** Days, fewer better: perfect within 1.2 a row, P+ within 1. */
    days: { perfect: 1.2, plus: 1.0 },
    /** Injuries per hiker: at most this many for each letter (more is F). */
    injuries: [
      ['P+', 0],
      ['P', 0.5],
      ['A+', 0.75],
      ['A', 1],
      ['B', 1.5],
      ['C', 2],
      ['D', 2.75],
    ] as const,
    /** Hikers who left the hike: 0 is P, 1 B, 2 D, more F. Nothing beats P here. */
    abandoned: ['P', 'B', 'D'] as const,
    /** Each letter's points, for the two rows that count letters. */
    letterPoints: { 'P+': 100, P: 100, 'A+': 95, A: 85, B: 75, C: 62, D: 47, F: 20 },
    /** Hike Abandoned: always F, by the average; below F is F−. */
    failed: [
      ['F++', 80],
      ['F+', 60],
      ['F', 35],
    ] as const,
    /**
     * Black Diamond (54, section 7.4): the pass keeps where this many of its
     * latest tries ended, for the tracker's ✕ marks. TODO(wyatt): [8].
     */
    blackDiamondEnds: 8,
  },

  log: {
    maxEvents: 200,
  },

  /**
   * The hike graph, How the Hike Went (54-difficulty-storm-and-food.md,
   * sections 9 and 11). TODO(wyatt): [4] notes a hiker a phase (the last one
   * "…and {n} more." when there are more), each at most [70] characters;
   * `history` kept on the newest [5] Past Hikes; lines with equal values
   * [1.8] px apart; at most [4] tabs open at once (Claude's call). Lines are
   * 3 px wide over a 5 px parchment casing, with a 5 px dot at every point
   * (55-medium-fixes-caps-and-the-shop.md, section 6), and a party color
   * under 3:1 against the plot's parchment gets a darker step of its hue.
   */
  hikeGraph: {
    notes: 4,
    noteChars: 70,
    keptHikes: 5,
    lineGapPx: 1.8,
    maxTabs: 4,
    lineWidthPx: 3,
    casingPx: 5,
    dotPx: 5,
    inkContrast: 3,
    plotPaper: '#FBF5E6',
  },

  /**
   * Minigames (Phase 10.8, docs/design/10-minigames.md): the party GPS and
   * every game. TODO(wyatt): every number here is a first guess.
   */
  /**
   * The minigames' hiker strip (Dec 6, 50 section 2): a game whose strip clips
   * with 4 (Incoming Bike!) shows this many hikers, the one playing first. TODO(wyatt): [3].
   */
  minigameStrip: { max: 3 },

  minigames: {
    /**
     * A bar that changes all at once (a hit, a plank falling) slides to its
     * new value over this long; one that changes every frame (a timer) has
     * no slide (26-fixes-and-wyatt-trees.md, section 1). TODO(wyatt): [0.25 s].
     */
    barEaseSec: 0.25,
    gps: {
      /**
       * On Start the GPS turns 90° clockwise and zooms in over this long; on
       * Continue it turns back upright and shrinks over this (Nov 24 follow-up).
       */
      turnMs: 700,
      returnMs: 500,
      /** Turned, the 4:3 screen is as large as fits, up to these shares of the window. */
      maxScreenWidth: 0.92,
      maxScreenHeight: 0.86,
      /**
       * On a phone in landscape the screen is this share of the height. The doc
       * says "almost the full height"; 0.95 is my guess.
       */
      phoneScreenHeight: 0.95,
      /** The stage counts as a phone when it's drawn smaller than this. */
      phoneBelowScale: 0.6,
      /** The pop-up behind dims to this brightness. */
      dim: 0.35,
      /** The upright GPS loops its preview of the game about this often. */
      previewLoopMs: 6000,
      /**
       * The scanlines on the GPS glass (gps-greens update): 1-px lines this dark,
       * every this many px; during play they drift sideways this fast, and a
       * soft brighter band this share of the screen wide sweeps across this often.
       */
      scanlines: {
        dark: 0.1,
        everyPx: 3,
        /** Lines are spaced as on the prototype's 288-px-wide screen (section 2.1, version 3). */
        referenceWidth: 288,
        driftPxPerSec: 10,
        bandShare: 0.15,
        bandEveryMs: 6000,
      },
    },
    /** Every game's Hikers setting in the testing tab: how many, and who by default. */
    hikers: { min: 1, max: 4, default: ['finn', 'ellie', 'mom'] as readonly string[] },
    /** The line-up: a press becomes a drag after moving this far (screen px). */
    lineUp: { dragStartPx: 6 },
    /**
     * The challenge pop-up's Prepare and bars (docs/design/20-challenge-popup.md,
     * version 3: cost cards hold at most [3] slots; slots are [54] across with
     * ghost icons at [50%]; a fillable slot's outline turns once every [2.4 s]
     * and breathes down to [55%] every [1.6 s]; up to [4] rule lines under
     * How to play; bar changes slide in over [0.35 s]. TODO(wyatt).)
     * - Level bars have this many segments; the tier sets the start at tier +
     *   this (Tier I is 4/10); each SLOWER slot is one level, this share
     *   slower. TODO(wyatt): the design gives no mapping; these are my guesses.
     * - Time bars: a segment per [5 s], or [10 s] for games over [60 s].
     * - Slots: [52] across, ghost icons at [26%] cycling every [1.3 s].
     * - The demo: the result shows [2.4 s] before the next round; long games
     *   are cut at [30 s]; the bot goes wrong about this often (its own
     *   games say how).
     * - The testing tab's Packs: Made-up gives each hiker this many kinds of
     *   resources (1 to 3 of each) and this many items; Lots gives this many
     *   of every resource and one of every Prepare item. TODO(wyatt).
     */
    prepare: {
      levels: 10,
      levelFromTier: 3,
      levelStep: 0.1,
      segSec: 5,
      longSegSec: 10,
      longGameSec: 60,
      slotPx: 54,
      ghostOpacity: 0.5,
      ghostCycleSec: 1.3,
      cardSlots: 3,
      ringTurnSec: 2.4,
      ringBreatheSec: 1.6,
      ringBreatheLow: 0.55,
      ruleLines: 4,
      barSlideSec: 0.35,
      demo: { resultSec: 2.4, cutSec: 30, mistake: [0.15, 0.25] as const },
      packs: { madeUp: { kinds: [3, 6] as const, items: [1, 3] as const }, lots: 6 },
    },

    /*
     * The puzzle minigames (Phase 10.8 step 2, docs/design/11-minigames-puzzles.md).
     * TODO(wyatt): every number is a first guess, by game and tier. Tiers are I to V.
     */

    /** Traildle: guess hidden digit codes on trail signs, two codes at once at most. */
    traildle: {
      tiers: {
        1: { signs: [3, 4], guesses: 6, repeats: false, timerSec: null },
        2: { signs: [5, 6], guesses: 7, repeats: true, timerSec: 180 },
        3: { signs: [7, 8], guesses: 8, repeats: true, timerSec: 120 },
        // Tiers IV and V (fallback rule, 15-challenge-tiers.md): timer ×0.85 and ×0.7, guesses the
        // same. The codes can't grow past 8 (the board and the Signs setting stop there). TODO(wyatt).
        4: { signs: [8, 8], guesses: 8, repeats: true, timerSec: 102 },
        5: { signs: [8, 8], guesses: 8, repeats: true, timerSec: 84 },
      } as Readonly<
        Record<
          MgTier,
          {
            signs: readonly [number, number];
            guesses: number;
            repeats: boolean;
            timerSec: number | null;
          }
        >
      >,
      /** Two codes at once get this many more guesses. */
      twoCodeExtraGuesses: 1,
      /** The testing tab's Timer "On" on a tier without a timer (Tier I): my guess. */
      timerOnSec: 180,
      /**
       * Fitting the boards (fixes update): small signs up to this wide, rows up
       * to this tall and never shorter than this (the board scrolls instead);
       * the big signs shrink to this for 7 or 8 signs (scene units).
       */
      fit: { maxSign: 16, maxRow: 13, minRow: 9, bigSignScale: 0.85, bigSignsFrom: 7 },
    },

    /** Find the Object: find the named trail snacks in a crowd. */
    findObject: {
      /**
       * By tier: the mode, distractors and overlap; the seconds per target
       * and per round (when Auto), the wind's speed, the flashlight's size,
       * and more targets every round. Tiers I to III use the old single
       * values; IV and V follow the fallback rule (15-challenge-tiers.md):
       * times ×0.85 and ×0.7, speed ×1.15 and ×1.3, the light ×0.85 and ×0.7,
       * +1 and +2 targets. TODO(wyatt).
       */
      tiers: {
        1: {
          mode: 'still',
          distractors: 16,
          overlap: 0,
          secPerTarget: 3,
          extraSecPerRound: 3,
          windSpeed: 12,
          light: 42,
          extraTargets: 0,
        },
        2: {
          mode: 'windy',
          distractors: 22,
          overlap: 0.25,
          secPerTarget: 3,
          extraSecPerRound: 3,
          windSpeed: 12,
          light: 42,
          extraTargets: 0,
        },
        3: {
          mode: 'darkWindy',
          distractors: 26,
          overlap: 0.25,
          secPerTarget: 3,
          extraSecPerRound: 3,
          windSpeed: 12,
          light: 42,
          extraTargets: 0,
        },
        4: {
          mode: 'darkWindy',
          distractors: 26,
          overlap: 0.25,
          secPerTarget: 2.55,
          extraSecPerRound: 2.55,
          windSpeed: 13.8,
          light: 35.7,
          extraTargets: 1,
        },
        5: {
          mode: 'darkWindy',
          distractors: 26,
          overlap: 0.25,
          secPerTarget: 2.1,
          extraSecPerRound: 2.1,
          windSpeed: 15.6,
          light: 29.4,
          extraTargets: 2,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            mode: 'still' | 'windy' | 'dark' | 'darkWindy';
            distractors: number;
            overlap: number;
            secPerTarget: number;
            extraSecPerRound: number;
            windSpeed: number;
            light: number;
            extraTargets: number;
          }
        >
      >,
      /** Rounds in a game (testing tab: 1 to 5); each later round asks for this many more targets. */
      rounds: 3,
      extraTargetsPerRound: 1,
      /**
       * Prepare FLASHLIGHT (24-challenges-reset.md, section 5; dark): the
       * light is this much wider. TODO(wyatt): [+12].
       */
      flashlight: 12,
      /** More distractors for each hiker after the first, and for each round after the first. */
      extraDistractorsPerHiker: 3,
      extraDistractorsPerRound: 4,
      /**
       * How many kinds of snack the targets can be: `start` at first, then
       * `more` from round `fromRound`.
       */
      kinds: {
        1: { start: 1, more: 2, fromRound: 2 },
        2: { start: 2, more: 3, fromRound: 3 },
        3: { start: 2, more: 3, fromRound: 3 },
        4: { start: 2, more: 3, fromRound: 3 },
        5: { start: 2, more: 3, fromRound: 3 },
      } as Readonly<Record<MgTier, { start: number; more: number; fromRound: number }>>,
      /** The testing tab's defaults for the clock each round (0 to 20, and 1 to 8); Auto uses the tier's. */
      extraSecPerRound: 3,
      secPerTarget: 3,
      /** A wrong click costs this many seconds. */
      wrongClickSec: 2,
      /** The card naming each round's targets shows this long before the clock starts. */
      introMs: 1500,
      /** Snacks keep this far from the screen's edges (scene units), except in the windy modes. */
      edgeMargin: 4,
      /** Windy: a small bob (units, every this many ms); the drift speed is the tier's. */
      wind: { bob: 2, bobEveryMs: 1500 },
      /** Dark: the flashlight's soft edge (scene units; its size is the tier's); a touch moving less than this (px) is a tap. */
      light: { softEdge: 8, tapPx: 6 },
    },

    /** Remember the Path: watch the ranger, then walk his path from memory. */
    rememberPath: {
      tiers: {
        1: { cols: 5, rows: 4, length: [5, 6], strikes: 3, stepMs: 500 },
        2: { cols: 6, rows: 5, length: [7, 8], strikes: 2, stepMs: 450 },
        3: { cols: 7, rows: 5, length: [9, 10], strikes: 1, stepMs: 400 },
        // Tiers IV and V (fallback rule): +1 and +2 steps, the ranger ×1.15 and ×1.3 as fast,
        // strikes the same; the grid stays 7 × 5. TODO(wyatt).
        4: { cols: 7, rows: 5, length: [10, 11], strikes: 1, stepMs: 348 },
        5: { cols: 7, rows: 5, length: [11, 12], strikes: 1, stepMs: 308 },
      } as Readonly<
        Record<
          MgTier,
          {
            cols: number;
            rows: number;
            length: readonly [number, number];
            strikes: number;
            stepMs: number;
          }
        >
      >,
      /** Only the ranger's last this many tiles show footprints. */
      footprints: 2,
      /** A wrong step flashes red this long. */
      wrongFlashMs: 400,
    },

    /** Find the Path: take turns guessing a hidden trail, one step at a time. */
    findPath: {
      tiers: {
        1: { cols: 5, rows: 5, fog: false, revealChance: 0.35 },
        2: { cols: 6, rows: 6, fog: false, revealChance: 0.35 },
        3: { cols: 7, rows: 7, fog: true, revealChance: 0.35 },
        // Tiers IV and V (fallback rule, my judgment): a bigger grid doesn't fit the screen, so the
        // chance a wrong pick reveals another tile shrinks like a window, ×0.85 and ×0.7. TODO(wyatt).
        4: { cols: 7, rows: 7, fog: true, revealChance: 0.3 },
        5: { cols: 7, rows: 7, fog: true, revealChance: 0.25 },
      } as Readonly<
        Record<MgTier, { cols: number; rows: number; fog: boolean; revealChance: number }>
      >,
      /** Tries for each hiker, each turn. */
      triesPerTurn: 3,
      /** Group attempts: this many, plus this many for each hiker after the first. */
      attempts: 2,
      attemptsPerExtraHiker: 1,
      /** How long the "!" shows on a tile a wrong pick revealed (the chance is the tier's). */
      revealMarkMs: 1000,
      /** Making a trail: each step goes up about this often, otherwise left or right. */
      upChance: 0.45,
      /** Fog: only the tiles uncovered in the last this many picks stay visible. */
      fogPicks: 2,
      /** The first hiker through gets this much Energy (shown only in test mode for now). */
      energy: 1,
      /** The trail line draws to a new tile over this long. */
      lineDrawMs: 250,
    },

    /** Tinted art (Sleeping Bear's hikers, raccoon masks): the gray parts become the hiker's color at this brightness. TODO(wyatt): [70%]. */
    tintShade: 0.7,

    /**
     * Hikers in their party colors (58-hikers-unlocks-and-crafters.md, section
     * 19), calmer (76-daily-paths-geocache-and-gallery.md, section 4): an
     * animated color goes through its keys once every `cycleSec`, in `steps`
     * steps, each key pulled toward the still shade by `pull` (the weather
     * colors more). A shine color fades `shine.depth` of the way to its light
     * facet for `shine.fadeSec`, every `shine.everySec`.
     * TODO(wyatt): a cycle of [8] s in [24] steps; pulls of [40]% (weather) and
     * [15]% (the rest); a [0.6] s fade to [50]% every [5] s.
     */
    hikerColors: {
      cycleSec: 8,
      steps: 24,
      pull: { weather: 0.4, other: 0.15 },
      shine: { everySec: 5, fadeSec: 0.6, depth: 0.5 },
    },

    /**
     * The end screen every minigame shares (16-challenge-end-screen.md).
     * TODO(wyatt): every number is a first guess.
     * - The title sits this far down, this big; it flashes on and off this
     *   long for this long once the screen is in. CONTINUE takes
     *   input this long after that. Rows start here, this far apart.
     * - Passing: the clock wipe takes this long. Reduced motion: a crossfade.
     * - Failing: drips this wide start this far apart and cover the screen
     *   in about this long; the screen wipes in from the top this fast,
     *   leaving drips this long hanging from about this share of them.
     */
    endScreen: {
      titleY: 40,
      titleSize: 16,
      flash: { onSec: 0.5, offSec: 0.2, forSec: 2.5 },
      inputAfterSec: 0.8,
      rowsTop: 86,
      rowGap: 22,
      tileY: 172,
      /**
       * CONTINUE (97-co-op-changes.md, section 3.2), in scene units: [300] × [64]
       * stage px is [100] × [21]. A phone's is bigger, for a thumb.
       * TODO(wyatt): the phone's 128 × 31, Claude's call.
       */
      button: { width: 100, height: 21, bottom: 14 },
      phoneButton: { width: 128, height: 31, bottom: 8 },
      wipeSec: 0.8,
      fadeSec: 0.3,
      drips: {
        width: [2, 5] as const,
        startSec: [0, 0.25] as const,
        coverSec: 1.0,
        wipeSec: 0.3,
        hang: [6, 24] as const,
        hangShare: 0.55,
      },
    },

    /*
     * New challenges, step 1 (Phase 10.8 step 5, docs/design/14-minigames-trail-blocks.md).
     * TODO(wyatt): every number is a first guess, by game and tier. Tiers are I to V.
     */

    /**
     * Passing challenges: hikers who pass move onto the tile; the rest go
     * back and pay. If nobody passes, everyone loses at least this much
     * energy by tier, and the challenge stays on the tile, face up.
     */
    passing: {
      nobodyEnergy: { 1: 1, 2: 1, 3: 2, 4: 2, 5: 2 } as Readonly<Record<MgTier, number>>,
    },

    /** Trail Blocks: a first-person timing game in four versions, sharing an energy bar of each hiker's chunk. */
    trailBlocks: {
      /** Each hiker's chunk of the energy bar. Running out costs a hiker this much real energy. */
      chunk: 24,
      /** Prepare SNACK (24-challenges-reset.md, section 5): each makes every chunk this share bigger. TODO(wyatt): [20%]. */
      snack: 0.2,
      ranOutEnergy: 1,
      /** A swing costs this; a miss costs this (in all); a perfect swing gives this back. */
      swingCost: 2,
      missCost: 4,
      perfectRefund: 1,
      /** Work to clear: a base and more per hiker, by tier. */
      work: {
        1: { base: 50, perHiker: 25 },
        2: { base: 60, perHiker: 30 },
        3: { base: 70, perHiker: 35 },
        4: { base: 80, perHiker: 40 },
        5: { base: 90, perHiker: 45 },
      } as Readonly<Record<MgTier, { base: number; perHiker: number }>>,
      /** A good swing does this much work by accuracy; a perfect one (the best share of the zone) does this. */
      good: [8, 14] as const,
      perfect: 16,
      perfectShare: 0.15,
      /** Each swing's animation; the marker freezes where it stopped this long (input waits meanwhile). */
      swingSec: 0.35,
      freezeSec: 1,
      /**
       * The tools (Nov 25, Wyatt's sprites, no arm): the active hiker's color
       * laid over the whole tool at this share. A cleared tree tips over this fast.
       */
      wash: 0.3,
      tipSec: 0.6,
      /**
       * Chop Tree's axe (third pass): it slides down out of view after the
       * marker turns, and up on the other side once it crosses the middle;
       * each slide takes this long, or this share of the pass if that's
       * shorter. The chop: raise, chop-1, chop-2 (the hit), then back to ready.
       */
      axeSlideSec: 0.2,
      axeSlideShare: 0.2,
      chopSec: { raise: 0.08, chop1: 0.04, chop2: 0.12, back: 0.15 },
      /**
       * Clearing Animals' whistle (third pass): 160 × 160 frames at (172, 44),
       * the mouthpiece at (138, 140) in every frame. A good whistle leans
       * toward the ring (the closest of these directions, in degrees, 90 up
       * and 180 left) and moves this far toward it for this long, then eases
       * back over `backSec`. A whiff shakes it this far for this long. Each
       * lean frame's chamber end (where the waves start), measured from the art.
       */
      whistle: {
        x: 172,
        y: 44,
        mouth: { x: 138, y: 140 },
        leans: [105, 125, 145, 165] as const,
        chamber: {
          105: { x: 129, y: 3 },
          125: { x: 85, y: 13 },
          145: { x: 47, y: 37 },
          165: { x: 15, y: 77 },
        } as Readonly<Record<105 | 125 | 145 | 165, { x: number; y: number }>>,
        move: 6,
        leanSec: 0.35,
        backSec: 0.2,
        shake: 1,
        shakeSec: 0.2,
      },
      /**
       * Chop Tree (Nov 25, after Wyatt played it): each pass of the marker
       * across the bar takes a random time from the tier's range, picked
       * every time it turns around; each green zone is this share of the bar.
       */
      chop: {
        passSec: {
          1: [0.8, 1.4],
          2: [0.7, 1.2],
          3: [0.6, 1.0],
          4: [0.55, 0.9],
          5: [0.5, 0.8],
        } as Readonly<Record<MgTier, readonly [number, number]>>,
        zone: { 1: 0.14, 2: 0.11, 3: 0.09, 4: 0.08, 5: 0.07 } as Readonly<Record<MgTier, number>>,
      },
      /** Mine Rockslide: the power bar fills to the top this fast; the green zone is this tall. */
      rockslide: {
        fillSec: { 1: 1.0, 2: 0.85, 3: 0.7, 4: 0.6, 5: 0.55 } as Readonly<Record<MgTier, number>>,
        zone: { 1: 0.24, 2: 0.18, 3: 0.13, 4: 0.11, 5: 0.1 } as Readonly<Record<MgTier, number>>,
      },
      /** River Flood: this many spots, each this wide, on a bar crossed this fast. The water's top goes from here down to here. */
      river: {
        spots: { 1: 4, 2: 4, 3: 5, 4: 5, 5: 6 } as Readonly<Record<MgTier, number>>,
        // Bigger (Nov 25): it was too hard.
        spot: { 1: 0.15, 2: 0.12, 3: 0.1, 4: 0.09, 5: 0.08 } as Readonly<Record<MgTier, number>>,
        passSec: { 1: 1.3, 2: 1.1, 3: 0.9, 4: 0.8, 5: 0.7 } as Readonly<Record<MgTier, number>>,
        waterTop: [128, 196] as const,
      },
      /**
       * Clearing Animals: a ring this big, somewhere new in this area for
       * every try (Nov 25), never over the HUD (whose bottom is here) or the
       * whistle (this area, my guess from its frames); a solid circle starts
       * this many times its size and shrinks to nothing this fast; the ring
       * is this thick. Just outside it (this far) is a weak hit for this much
       * work. The crowd starts this big (my guess).
       */
      animals: {
        ring: { x: 160, y: 64, r: 26 },
        area: { x: [50, 270] as const, y: [44, 150] as const },
        hudBottom: 22,
        // The whistle at rest (third pass): its frame's visible area.
        tool: { x: 237, y: 51, w: 75, h: 135 },
        startScale: 2.2,
        shrinkSec: { 1: 1.5, 2: 1.2, 3: 1.0, 4: 0.9, 5: 0.8 } as Readonly<Record<MgTier, number>>,
        thickness: { 1: 10, 2: 8, 3: 6, 4: 5, 5: 4 } as Readonly<Record<MgTier, number>>,
        weakReach: 5,
        weakWork: 4,
        crowd: 8,
      },
    },

    /** Sleeping Bear: red light, green light past a sleeping bear, one hiker at a time. */
    sleepingBear: {
      tiers: {
        // Nov 25: more time per hiker (10/9/8/7.5/7 s), with the clock paused while he's awake.
        1: { asleep: [2.5, 4.5], stirSec: 0.9, awake: [1.5, 2.5], fakeOut: 0, secPerHiker: 10 },
        2: { asleep: [2, 4], stirSec: 0.7, awake: [1.5, 2.5], fakeOut: 0.3, secPerHiker: 9 },
        3: { asleep: [1.5, 3.5], stirSec: 0.5, awake: [1.5, 2.5], fakeOut: 0.4, secPerHiker: 8 },
        4: { asleep: [1.2, 3], stirSec: 0.45, awake: [1.5, 2.5], fakeOut: 0.45, secPerHiker: 7.5 },
        5: { asleep: [1, 2.5], stirSec: 0.4, awake: [1.5, 2.5], fakeOut: 0.5, secPerHiker: 7 },
      } as Readonly<
        Record<
          MgTier,
          {
            asleep: readonly [number, number];
            stirSec: number;
            awake: readonly [number, number];
            fakeOut: number;
            secPerHiker: number;
          }
        >
      >,
      /** Moving within this long after his eyes open is forgiven. */
      graceSec: 0.12,
      /** Walking speed (Nov 25: was 45) and the path's length (scene units). */
      speed: 55,
      path: 272,
      /**
       * The clock (Nov 25): it stops while he's awake and while a caught
       * hiker is sent off; while he stirs and the hiker keeps moving, it goes
       * up this fast instead (seconds a second), never past the start.
       */
      stirEarnRate: 1,
      /** After a catch, the next hiker starts this long later (my guess). */
      roarSec: 1,
      /** The testing tab's Fake-outs "On" on Tier I uses Tier II's chance. */
      fakeOutOn: 0.3,
      /** What being caught costs (resources lost and a condition), and running out of time. */
      caught: { resources: 1, condition: 'bleeding' },
      timeOutEnergy: 1,
    },

    /**
     * Whackoon: whack-a-mole with raccoons in trash cans; skunks are decoys.
     * Everyone at once, in colors (the Turns mode is gone, Nov 25).
     */
    whackoon: {
      /**
       * By tier: columns of cans (three rows), how long each one stays up,
       * the fewest and the most up at once, how often skunks come, and the
       * whacks each hiker needs on their own color. Between the fewest and
       * the most, another pops up every `everySec` (the old rhythm; my guess).
       */
      tiers: {
        1: { cols: 3, upSec: 1.2, minUp: 2, maxUp: 3, everySec: 0.7, skunks: 0, target: 5 },
        2: { cols: 3, upSec: 1.0, minUp: 2, maxUp: 4, everySec: 0.55, skunks: 0.15, target: 6 },
        3: { cols: 4, upSec: 0.8, minUp: 3, maxUp: 4, everySec: 0.45, skunks: 0.25, target: 7 },
        4: { cols: 4, upSec: 0.7, minUp: 3, maxUp: 5, everySec: 0.4, skunks: 0.3, target: 8 },
        5: { cols: 4, upSec: 0.6, minUp: 3, maxUp: 5, everySec: 0.35, skunks: 0.35, target: 9 },
      } as Readonly<
        Record<
          MgTier,
          {
            cols: number;
            upSec: number;
            minUp: number;
            maxUp: number;
            everySec: number;
            skunks: number;
            target: number;
          }
        >
      >,
      /** One shared clock: this much per hiker. Under the fewest up, another pops up within this long. */
      secPerHiker: 8,
      refillSec: 0.2,
      /** A raccoon peeks this long first; a whacked one bonks this long (my guess). */
      peekSec: 0.15,
      bonkSec: 0.3,
      /** A whacked skunk fogs the cans this long and takes this much off the clock. */
      sprayFogSec: 1,
      sprayCostSec: 2,
      /**
       * The testing tab's Skunks "On" on Tier I uses Tier II's chance. A hiker
       * short of their whacks loses this much energy. Whacking a done
       * hiker's raccoon does nothing, and the mallet can't swing again for this long.
       */
      skunksOn: 0.15,
      failEnergy: 1,
      donePauseSec: 0.5,
      /**
       * The mallet (third pass): Wyatt's hammer, 35 × 37 at the cans' scale.
       * The pointer is at this spot on it (the head's flat face in
       * `mallet-whack`; adjust by eye), and a click swings it this long.
       */
      mallet: { w: 35, h: 37, hotX: 11, hotY: 29, swingSec: 0.15 },
    },

    /*
     * The lane games (Phase 10.8 step 7, docs/design/17-minigames-lanes.md):
     * Crossing, Train! and Rafting, all passing challenges.
     * TODO(wyatt): every number is a first guess, by game and tier.
     */

    /**
     * Crossing (Road, River, Critter, Mixed): Frogger, one hiker at a time.
     * By tier: lanes, lives per hiker, seconds per attempt, lane speeds
     * (units a second, from–to), the gap between things in a lane (from–to),
     * and how many turtle groups dive.
     */
    crossing: {
      tiers: {
        1: { lanes: 4, lives: 3, attemptSec: 20, speed: [25, 40], gap: [64, 110], divers: 0 },
        2: { lanes: 5, lives: 2, attemptSec: 18, speed: [30, 50], gap: [56, 96], divers: 1 },
        3: { lanes: 6, lives: 1, attemptSec: 18, speed: [35, 60], gap: [48, 88], divers: 2 },
        4: { lanes: 7, lives: 1, attemptSec: 16, speed: [40, 70], gap: [44, 80], divers: 2 },
        5: { lanes: 8, lives: 1, attemptSec: 15, speed: [45, 80], gap: [40, 72], divers: 3 },
      } as Readonly<
        Record<
          MgTier,
          {
            lanes: number;
            lives: number;
            attemptSec: number;
            speed: readonly [number, number];
            gap: readonly [number, number];
            divers: number;
          }
        >
      >,
      /** The grid: rows this tall, this many columns; a hop takes this long. */
      row: 16,
      cols: 20,
      hopSec: 0.12,
      /**
       * Critter Crossing is the easy one: speeds and gaps scaled, one more
       * life, and from Tier II some critters stop for a moment now and then
       * (how often: my guess).
       */
      critter: {
        speed: 0.7,
        gap: 1.3,
        extraLives: 1,
        stopFrom: 2,
        stopChance: 0.4,
        stopSec: [0.5, 1.5] as const,
        stopEverySec: [2, 5] as const,
      },
      /** River: logs this many pieces long, turtles in groups this big; diving: up, half, under. */
      logPieces: [3, 5] as const,
      turtles: [2, 3] as const,
      dive: { upSec: 3, halfSec: 0.6, underSec: 1.2 },
      /** Road: logging trucks from this tier. Mixed needs this tier (below it, Road plays). */
      loggerFrom: 3,
      mixedFrom: 3,
      /** A hiker who runs out of lives loses this much energy. After a hit, the next hiker goes this long later (my guess). */
      failEnergy: 1,
      hitPauseSec: 0.6,
    },

    /**
     * Train!: run the tracks and hop between them, grabbing dropped gear as
     * trains come through (53, section 12); one party sprite, switching
     * hikers, with lives as in Dodge. By tier: tracks, the clock, the
     * warning, train speeds (from–to), a new train every this long, fog,
     * lives per hiker, and the grabs each hiker needs.
     * TODO(wyatt): the clock [40, 45, 50, 55, 60] s (was 20–30 to survive)
     * and grabs [3, 4, 5, 5, 6] are 53's first guesses.
     */
    train: {
      tiers: {
        1: {
          tracks: 3,
          sec: 40,
          warnSec: 1.0,
          speed: [140, 170],
          everySec: 1.6,
          fog: false,
          lives: 2,
          grabs: 3,
        },
        2: {
          tracks: 4,
          sec: 45,
          warnSec: 0.9,
          speed: [150, 190],
          everySec: 1.3,
          fog: false,
          lives: 2,
          grabs: 4,
        },
        3: {
          tracks: 5,
          sec: 50,
          warnSec: 0.8,
          speed: [160, 210],
          everySec: 1.1,
          fog: false,
          lives: 2,
          grabs: 5,
        },
        4: {
          tracks: 5,
          sec: 55,
          warnSec: 0.7,
          speed: [170, 220],
          everySec: 1.0,
          fog: true,
          lives: 2,
          grabs: 5,
        },
        5: {
          tracks: 5,
          sec: 60,
          warnSec: 0.6,
          speed: [180, 240],
          everySec: 0.9,
          fog: true,
          lives: 2,
          grabs: 6,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            tracks: number;
            sec: number;
            warnSec: number;
            speed: readonly [number, number];
            everySec: number;
            fog: boolean;
            lives: number;
            grabs: number;
          }
        >
      >,
      /** Trains come from either side from this tier (only from the right before). */
      bothSidesFrom: 3,
      /** Tracks this far apart; a hop takes this long; the active hiker switches this often. */
      trackGap: 36,
      hopSec: 0.12,
      switchSec: 5,
      /** After a hit, no more hits for this long. At least one track stays clear for the next this long. */
      safeSec: 1,
      clearSec: 1.5,
      /** An engine (this long) and this many cars (each this long). */
      cars: [1, 4] as const,
      engineLength: 64,
      carLength: 56,
      /** Fog covers the far share of the screen on each side trains come from. */
      fogShare: 0.4,
      /**
       * Running and the gear (53, section 12; scene units, 320 across): the
       * run's speed (a second) and how near the screen's edges it goes; how
       * much of the sprite a train hits either side of its middle; gear out at
       * a time, how far in from the edges it lands (clear of the warnings),
       * how far from the sprite and other gear at least, and how near the
       * sprite's middle a grab is.
       * TODO(wyatt): run [70] units/s and [2] gear out are 53's guesses.
       */
      runSpeed: 70,
      runMargin: 10,
      hitHalf: 5,
      gearOut: 2,
      gearMargin: 36,
      gearFar: 48,
      grabReach: 9,
      failEnergy: 1,
    },

    /**
     * Rafting, overhauled (Dec 8, 57-minigame-changes.md, section 8): the
     * whole party in one raft, steered freely upriver to the dock, faster,
     * with logs, low branches, whirlpools and waterfall chutes. By tier: the
     * course (units), the starting pace (units a second), things per 100
     * units (rocks, logs, branches, whirlpools and chutes), and rapids per
     * run. TODO(wyatt): pace [90, 100, 110, 120, 130]; course [2200, 2600,
     * 3000, 3300, 3600]; things [1.4, 1.7, 2.0, 2.3, 2.6]; rapids kept.
     */
    rafting: {
      tiers: {
        1: { distance: 2200, pace: 90, thingsPer100: 1.4, rapids: 1 },
        2: { distance: 2600, pace: 100, thingsPer100: 1.7, rapids: 2 },
        3: { distance: 3000, pace: 110, thingsPer100: 2.0, rapids: 3 },
        4: { distance: 3300, pace: 120, thingsPer100: 2.3, rapids: 3 },
        5: { distance: 3600, pace: 130, thingsPer100: 2.6, rapids: 4 },
      } as Readonly<
        Record<MgTier, { distance: number; pace: number; thingsPer100: number; rapids: number }>
      >,
      /**
       * Paddle strokes (58-hikers-unlocks-and-crafters.md, section 20, in
       * place of 57's held steering): each press of A or D (← or →), or a tap
       * on a side, adds `push` units a second of sideways speed that way, up
       * to `max`. The raft keeps going: its sideways speed fades only slowly
       * (`fade` a second), and the current still nudges it toward the middle
       * (`current` a second²). Strokes are `rapids` weaker in rapids. The
       * paddle dips on the pushing side for `dipSec` after a stroke (Claude's
       * call). TODO(wyatt): push [45], max [150], fade [0.35], current 8,
       * rapids [30%], dip [0.25] s.
       */
      stroke: { push: 45, max: 150, fade: 0.35, current: 8, rapids: 0.3, dipSec: 0.25 },
      /**
       * The demo bot (58, section 20): it strokes toward the middle of the
       * widest way ahead, never more than `botStrokesPerSec` a second,
       * wanting to cross at `botAimGain` × the gap a second. The course keeps
       * every way reachable stroking that fast. TODO(wyatt): ≤ [6] strokes a
       * second; the gain is Claude's call [6].
       */
      botStrokesPerSec: 6,
      botAimGain: 6,
      /** The raft (from the mock-up), and its hit box, a little smaller. TODO(wyatt): [32] × [26], [28] × [20]. */
      raft: { w: 32, h: 26, hitW: 28, hitH: 20 },
      /** Rapids raise the pace by this share for the rest of the run (strokes are weaker in them: `stroke.rapids`). TODO(wyatt): [12%]. */
      rapidsBoost: 0.12,
      /** After a hit, no more hits for this long (blinking). */
      safeSec: 1,
      /**
       * Rocks: their radius by size (from the mock-up), and from Tier IV big
       * rocks are `bigWide` × as wide. A row has `perRow` rocks.
       * TODO(wyatt): [2]× from Tier IV; the sizes and the count Claude's calls.
       */
      rocks: { r: { s: 7, m: 9, l: 12 }, bigFrom: 4, bigWide: 2, perRow: [1, 3] as const },
      /** Drifting logs (Tier I and up): long, and drifting across this fast. TODO(wyatt): [40–52], [15–35] a second. */
      logs: { from: 1, length: [40, 52] as const, speed: [15, 35] as const },
      /** Low branches (Tier II and up) reach out over this share of the river. TODO(wyatt): [35–55%]. */
      branches: { from: 2, reach: [0.35, 0.55] as const },
      /**
       * Whirlpools (Tier III and up): they pull the raft toward their middle
       * (`pull` a second²) within `pullR` × their radius; the middle
       * (`middle` × the radius) costs a life. The radius is Claude's call.
       * TODO(wyatt): pull [170], within [2.2]× r, middle [0.4]× r.
       */
      whirlpools: { from: 3, r: [14, 18] as const, pull: 170, pullR: 2.2, middle: 0.4 },
      /**
       * Waterfall chutes (Tier IV and up): a shelf of rocks across the river
       * with `gaps[tier]` gaps `gap` wide; nothing comes in the `clearAbove`
       * units above one. TODO(wyatt): [2] gaps (one at Tier V), [40] wide, [140] clear.
       */
      chutes: {
        from: 4,
        gap: 40,
        gaps: { 1: 2, 2: 2, 3: 2, 4: 2, 5: 1 } as Readonly<Record<MgTier, number>>,
        clearAbove: 140,
      },
      /** Every row leaves a way through at least this wide (the raft and some room). TODO(wyatt): [44]. */
      way: 44,
      /**
       * How often each kind of row comes, where the tier has it.
       * TODO(wyatt): Claude's call.
       */
      mix: { rocks: 3, log: 2, branch: 2, whirlpool: 1.5, chute: 1 },
      /** The river between the banks (scene x, from the mock-up), and where the raft sits (its middle, scene y). */
      river: [44, 276] as const,
      raftY: 182,
      /** The first things start this far ahead, and the course stops this far before the dock (my guesses). */
      startClear: 140,
      endClear: 80,
      /** The demo bot looks this far ahead for the widest way. TODO(wyatt): [1.2] s. */
      botLookSec: 1.2,
      /**
       * The new sounds' stand-ins until they're made (8.5): a log's knock is
       * `raft.bump` at `logRate`; a whirlpool's pull and a chute's splash are
       * `scav.brush.river`, the pull at `whirlRate`. TODO(wyatt): [0.8], [0.7].
       */
      sounds: { logRate: 0.8, whirlRate: 0.7 },
    },

    /*
     * The quick games (Phase 10.8 step 8, docs/design/18-minigames-quick.md):
     * Trail Blazes, Firefly Catch, Size Up, Safari, Fly Swatter and Raccoon
     * Shuffle. None is a passing challenge: each hiker passes or fails on
     * their own. TODO(wyatt): every number is a first guess, by game and tier.
     */
    quick: {
      /** A hiker who fails loses this much energy (Raccoon Shuffle: the raccoon steals instead). */
      failEnergy: 1,
      /** Between one hiker's turn and the next ("MOM, YOUR TURN"; my guess). */
      handoffSec: 1,
      /** After the last turn, the last frame stays up this long before the end screen (my guess). */
      endPauseSec: 1,
    },

    /**
     * Trail Blazes: two trunks scroll past each other (left up, right down);
     * tap when the lit blazes are level. By tier: pairs per hiker, "level"
     * (the centers within this many units), each trunk's speed (units a
     * second), how much each pair changes the speeds (±share; 0: never), a
     * wobble while they approach (±share), tries, and the Clock mode's clock.
     */
    trailBlazes: {
      tiers: {
        1: { pairs: 4, level: 8, speed: 30, change: 0, wobble: 0, tries: 3, clockSec: 25 },
        2: { pairs: 5, level: 7, speed: 34, change: 0, wobble: 0, tries: 3, clockSec: 25 },
        3: { pairs: 6, level: 6, speed: 38, change: 0.25, wobble: 0, tries: 3, clockSec: 25 },
        4: { pairs: 6, level: 5, speed: 42, change: 0.3, wobble: 0, tries: 3, clockSec: 22 },
        5: { pairs: 7, level: 4, speed: 46, change: 0.3, wobble: 0.15, tries: 3, clockSec: 20 },
      } as Readonly<
        Record<
          MgTier,
          {
            pairs: number;
            level: number;
            speed: number;
            change: number;
            wobble: number;
            tries: number;
            clockSec: number;
          }
        >
      >,
      /** The trunks' left edges (scene x) and width, and the blazes' spacing on them. */
      trunkX: [96, 180] as const,
      trunkW: 44,
      blazeGap: 30,
      /** A new lit pair starts this far apart (units), heading toward each other. */
      startApart: [80, 140] as const,
      /** Where a lit pair can start (scene y of the blazes' centers; my guess: on screen, clear of the HUD). */
      litY: [34, 186] as const,
      /** A match's line shows this long. In Clock mode, a miss costs this much. */
      matchLineSec: 0.4,
      missCostSec: 2,
      /** The Tier V wobble's period (my guess). */
      wobbleSec: 1.1,
    },

    /**
     * Firefly Catch (18-minigames-quick.md, section 2; an opportunity since
     * 48, section 6.13): fireflies bounce around a night meadow, and the jar
     * ring drifts after the pointer. Tap with a firefly inside the ring to
     * catch it. By tier: how many the jar holds, seconds per hiker, the ring
     * (across, units), the fireflies' speed, how fast the ring drifts after
     * the pointer (units a second), what a miss costs (seconds), how long a
     * firefly goes dark (0: never), and how many fly at once. TODO(wyatt):
     * the ring's drift, the counts and what each firefly gives.
     */
    fireflyCatch: {
      tiers: {
        1: {
          catches: 3,
          timeSec: 15,
          ring: 30,
          speed: 60,
          follow: 120,
          missSec: 0,
          darkSec: 0,
          count: 5,
        },
        2: {
          catches: 3,
          timeSec: 15,
          ring: 26,
          speed: 75,
          follow: 110,
          missSec: 1,
          darkSec: 0,
          count: 5,
        },
        3: {
          catches: 3,
          timeSec: 15,
          ring: 22,
          speed: 90,
          follow: 100,
          missSec: 1,
          darkSec: 0.4,
          count: 6,
        },
        4: {
          catches: 3,
          timeSec: 15,
          ring: 19,
          speed: 100,
          follow: 95,
          missSec: 1,
          darkSec: 0.5,
          count: 6,
        },
        5: {
          catches: 3,
          timeSec: 15,
          ring: 16,
          speed: 110,
          follow: 90,
          missSec: 1,
          darkSec: 0.6,
          count: 7,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            catches: number;
            timeSec: number;
            ring: number;
            speed: number;
            follow: number;
            missSec: number;
            darkSec: number;
            count: number;
          }
        >
      >,
      /** The play area (scene units). */
      box: { left: 38, right: 282, top: 30, bottom: 192 },
      /** Every so often (seconds, from–to), a firefly's heading wobbles by up to this much (degrees). */
      wobbleEverySec: [0.5, 1] as const,
      wobbleDeg: 20,
      /** Each goes dark every so often (seconds, from–to). A new one starts at least this far from the ring. */
      darkEverySec: [1.5, 2.5] as const,
      newAway: 60,
      /** A caught firefly flies down to the jar over this long (my guess). */
      toJarSec: 0.45,
      /** A plain firefly's Energy. A colored one gives the prize ladder's small number of a resource; the golden one an item. */
      energy: 1,
      /** The chance a new firefly is colored, or golden (one golden at a time; it stays `goldenSec`, then flies off). */
      coloredChance: 0.3,
      goldenChance: 0.06,
      goldenSec: 2,
    },

    /**
     * Size Up: grow or shrink a find to match the field guide's sketch. By
     * tier: each step (a share of the sketch's size), passing (within this
     * many percent), seconds per hiker, how it's turned, and how many finds
     * (the first four, or all six).
     */
    sizeUp: {
      tiers: {
        1: { step: 0.04, pass: 8, timeSec: 12, turn: 'upright', finds: 4 },
        2: { step: 0.03, pass: 6, timeSec: 10, turn: 'any', finds: 4 },
        3: { step: 0.02, pass: 5, timeSec: 9, turn: 'mirror', finds: 6 },
        4: { step: 0.015, pass: 4, timeSec: 8, turn: 'mirror', finds: 6 },
        5: { step: 0.01, pass: 3, timeSec: 7, turn: 'mirror', finds: 6 },
      } as Readonly<
        Record<
          MgTier,
          {
            step: number;
            pass: number;
            timeSec: number;
            turn: 'upright' | 'any' | 'mirror';
            finds: number;
          }
        >
      >,
      /** The sketch is drawn at this many times its art's size (from–to), new each turn. */
      sketchScale: [2.5, 3.5] as const,
      /** The find starts this far off the sketch's size (a share, from–to), bigger or smaller. */
      startOff: [0.2, 0.4] as const,
      /** "Sometimes mirrored" (my guess), and how far the size can go (a share of the sketch's; my guess). */
      mirrorChance: 0.5,
      ratio: [0.4, 1.8] as const,
      /** Holding repeats every `repeatSec` after `holdSec`. The reveal lasts this long. */
      holdSec: 0.35,
      repeatSec: 0.1,
      revealSec: 1.5,
    },

    /**
     * Safari: watch animals come down a hillside, then answer a question
     * together (two with 3 or more hikers). By tier: the watch (seconds),
     * animals that come (± `animalsSpread`), kinds in a run, the most on
     * screen at once, the time to walk down (seconds, from–to, for the
     * middle kinds), answer signs, the chances of night, fog and Bigfoot,
     * the gap between number signs, and what they do (chances per animal;
     * my guesses for "+ stop, herds" and "all, more often").
     */
    safari: {
      tiers: {
        1: {
          watchSec: 15,
          animals: 8,
          kinds: 3,
          maxOnScreen: 3,
          walkSec: [5, 8],
          signs: 3,
          night: 0,
          fog: 0,
          bigfoot: 0,
          numberGap: 2,
          does: { stop: 0, herd: 0, birds: false, turnBack: 0, hide: 0 },
        },
        2: {
          watchSec: 18,
          animals: 10,
          kinds: 4,
          maxOnScreen: 4,
          walkSec: [4.5, 7],
          signs: 4,
          night: 0,
          fog: 0,
          bigfoot: 0,
          numberGap: 1,
          does: { stop: 0.2, herd: 0.2, birds: true, turnBack: 0, hide: 0 },
        },
        3: {
          watchSec: 20,
          animals: 12,
          kinds: 5,
          maxOnScreen: 5,
          walkSec: [4, 6.5],
          signs: 4,
          night: 0.25,
          fog: 0,
          bigfoot: 0.05,
          numberGap: 1,
          does: { stop: 0.2, herd: 0.2, birds: true, turnBack: 0.15, hide: 0.15 },
        },
        4: {
          watchSec: 22,
          animals: 14,
          kinds: 6,
          maxOnScreen: 6,
          walkSec: [3.5, 6],
          signs: 5,
          night: 0.25,
          fog: 0.25,
          bigfoot: 0.08,
          numberGap: 1,
          does: { stop: 0.3, herd: 0.3, birds: true, turnBack: 0.2, hide: 0.2 },
        },
        5: {
          watchSec: 25,
          animals: 16,
          kinds: 7,
          maxOnScreen: 6,
          walkSec: [3, 5.5],
          signs: 5,
          night: 0.25,
          fog: 0.25,
          bigfoot: 0.1,
          numberGap: 1,
          does: { stop: 0.3, herd: 0.3, birds: true, turnBack: 0.2, hide: 0.2 },
        },
      } as Readonly<
        Record<
          MgTier,
          {
            watchSec: number;
            animals: number;
            kinds: number;
            maxOnScreen: number;
            walkSec: readonly [number, number];
            signs: number;
            night: number;
            fog: number;
            bigfoot: number;
            numberGap: number;
            does: {
              stop: number;
              herd: number;
              birds: boolean;
              turnBack: number;
              hide: number;
            };
          }
        >
      >,
      animalsSpread: 2,
      /** The fastest kind is at least this much faster than the next; the slowest at most this share of the next. */
      fastestGap: 1.4,
      slowestGap: 0.7,
      /** Herds of this many (from–to); a stop lasts this long (seconds, from–to). */
      herd: [2, 3] as const,
      stopSec: [0.6, 1.5] as const,
      /** Bushes on the hillside, and the last animal comes in at least this long before the watch ends (my guess). */
      bushes: 3,
      lastEntrySec: 2,
      /** Walking frames swap this often. The hillside, top to bottom (scene y). */
      frameSec: 0.25,
      top: 22,
      bottom: 202,
      /** Night: the beam's width (degrees), how dark the rest is, and how fast keys swing it (degrees a second). */
      beamDeg: 30,
      dark: 0.93,
      keyDegPerSec: 120,
      /** Fog hides this share of what's behind it. Bigfoot crosses in this long. */
      fogHide: 0.7,
      bigfootSec: 2,
      /**
       * Birds fly across in this long (seconds, from–to), zigzagging this far
       * up and down every so often; they're left out of "fastest" and
       * "slowest" (my guesses).
       */
      birdSec: [2.5, 3.5] as const,
      zigzag: 8,
      zigzagSec: 0.5,
      /** Between one group coming in and the next, at least this long (seconds, from–to; my guess). */
      gapSec: [0.5, 1.2] as const,
      /** Fog: this many patches, drifting this fast (units a second, from–to; my guesses). */
      fogPatches: 3,
      fogDrift: [6, 12] as const,
    },

    /**
     * Fly Swatter: tap each circle before it shrinks away and the fly lands.
     * By tier: flies per hiker, the circle (across, units), the shrink time,
     * a new circle every so often (seconds), the most up at once, the share
     * of bee circles, strikes allowed, and whether a tap on nothing is a strike.
     */
    flySwatter: {
      /**
       * Bigger, slower circles (47-opportunities-and-new-challenges.md,
       * section 1.3; Wyatt): each tier's circle ×[1.25] and its shrink time
       * ×[1.4], written out.
       */
      tiers: {
        1: {
          flies: 8,
          circle: 55,
          shrinkSec: 2.24,
          everySec: 1.0,
          maxUp: 1,
          bees: 0,
          strikes: 3,
          stray: false,
        },
        2: {
          flies: 10,
          circle: 50,
          shrinkSec: 1.96,
          everySec: 0.8,
          maxUp: 2,
          bees: 0,
          strikes: 3,
          stray: false,
        },
        3: {
          flies: 12,
          circle: 45,
          shrinkSec: 1.68,
          everySec: 0.7,
          maxUp: 3,
          bees: 0.15,
          strikes: 3,
          stray: true,
        },
        4: {
          flies: 14,
          circle: 40,
          shrinkSec: 1.4,
          everySec: 0.6,
          maxUp: 3,
          bees: 0.2,
          strikes: 3,
          stray: true,
        },
        5: {
          flies: 16,
          circle: 35,
          shrinkSec: 1.26,
          everySec: 0.5,
          maxUp: 4,
          bees: 0.25,
          strikes: 3,
          stray: true,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            flies: number;
            circle: number;
            shrinkSec: number;
            everySec: number;
            maxUp: number;
            bees: number;
            strikes: number;
            stray: boolean;
          }
        >
      >,
      /**
       * Each fly that lands costs a bite of food (47, section 1.3); when this
       * many have landed, the hiker's turn ends and they fail. Wyatt's
       * numbers. A landed fly plays `mg.punish` at this volume.
       */
      fliesAllowed: { 1: 3, 2: 4, 3: 5, 4: 6, 5: 7 } as Readonly<Record<MgTier, number>>,
      landedVolume: 0.5,
      /** Where circles appear (their middles, scene units). */
      area: { left: 40, right: 280, top: 40, bottom: 180 },
      /** Wing frames swap this often; the swatter swats this long; a splat stays this long; a sting shakes this long. */
      frameSec: 0.08,
      swatSec: 0.15,
      splatSec: 0.6,
      shakeSec: 0.3,
      /** The testing tab's Bees "On" below Tier III uses Tier III's share. */
      beesOn: 0.15,
    },

    /*
     * Signs and trails (Phase 10.8 step 8, docs/design/19-minigames-signs-trails.md):
     * Fake Trail Signs, Trails, Crossroads and Rock Climb. Trails and Rock
     * Climb are passing challenges. TODO(wyatt): every number is a first guess.
     */

    /**
     * Fake Trail Signs: learn the rules, judge each sign REAL or FAKE; each
     * round adds a rule. By tier: signs per round, the fewest rules the game
     * must reach, the most rules, whether old rules are hidden, and whether
     * a sign's ends can differ.
     */
    fakeSigns: {
      tiers: {
        1: { signs: 2, min: 2, cap: 3, hideOld: false, mixedEnds: false },
        2: { signs: 3, min: 2, cap: 4, hideOld: false, mixedEnds: false },
        3: { signs: 3, min: 3, cap: 4, hideOld: false, mixedEnds: true },
        4: { signs: 4, min: 3, cap: 5, hideOld: true, mixedEnds: true },
        5: { signs: 4, min: 4, cap: 6, hideOld: true, mixedEnds: true },
      } as Readonly<
        Record<
          MgTier,
          { signs: number; min: number; cap: number; hideOld: boolean; mixedEnds: boolean }
        >
      >,
      /** The rules' numbers: names longer than (from–to), names this short or shorter, the number over, must be under or over, the two numbers add up to more or less than. */
      nameLonger: [4, 6] as const,
      nameShorter: [4, 5] as const,
      numberOver: [40, 60] as const,
      numberMust: [30, 70] as const,
      sumMust: [6, 11] as const,
      /** This share of each round's signs are fake (from–to). */
      fakeShare: [0.4, 0.6] as const,
      /** Rules are checked against this many random signs, and need at least this many real and fake ones (my guesses). */
      poolSize: 1500,
      minOfEach: 3,
      /** A wrong answer's box shows this long; a right answer's tick this long (my guess). */
      wrongSec: 2.5,
      rightSec: 0.4,
      /** The sign's board: as wide as the text plus this. */
      boardPad: 6,
    },

    /**
     * Trails (a passing challenge): keep your hiker on a trail scrolling
     * down; one section per hiker, each ending at a checkpoint. By tier:
     * the scroll speed (units a second), the trail's width, a section's
     * length, each hiker's off-trail bar (seconds), Switchbacks' corner
     * spacing (Ridgeline's numbers are in `ridge`, revised Nov 26).
     */
    trails: {
      tiers: {
        1: { scroll: 40, width: 56, section: 500, barSec: 3, corner: 150 },
        2: { scroll: 46, width: 48, section: 600, barSec: 2.5, corner: 130 },
        3: { scroll: 52, width: 40, section: 700, barSec: 2, corner: 120 },
        4: { scroll: 58, width: 34, section: 800, barSec: 1.75, corner: 110 },
        5: { scroll: 64, width: 30, section: 900, barSec: 1.5, corner: 100 },
      } as Readonly<
        Record<
          MgTier,
          {
            scroll: number;
            width: number;
            section: number;
            barSec: number;
            corner: number;
          }
        >
      >,
      /** The hiker: where (scene y), how far left and right, top speed (units a second) reached in this long. */
      hikerY: 178,
      xRange: [24, 296] as const,
      topSpeed: 130,
      accelSec: 0.1,
      /** The trail never moves sideways faster than this share of the hiker's top speed. */
      fairShare: 0.75,
      /** By type: Forest Path is this much wider, Ridgeline this much narrower (Nov 26: was 0.75). */
      forestWide: 1.15,
      ridgeNarrow: 0.6,
      /**
       * Ridgeline, revised Nov 26 (a knife-edge ridge with wind): off the
       * ridge is a sheer drop that drains the bar this many times as fast;
       * a crumbly lip every so often along both edges; knife edges every
       * so often (units, from–to), this long, pinched to this share; jogs
       * this far to the side, with the slope cap at this share of top speed;
       * scree patches this long, where steering is this strong and momentum
       * dies this many times slower; a gust warns this long, then pushes for
       * this long (from–to). By tier: a gust every (seconds, from–to), its
       * push (units a second), and scree patches per section (from–to).
       */
      ridge: {
        drain: 2,
        lipEvery: 8,
        knifeEvery: [250, 400] as const,
        knifeLength: [60, 100] as const,
        knifeShare: 0.6,
        jog: [40, 70] as const,
        fairShare: 0.9,
        screeLength: [40, 70] as const,
        screeSteer: 0.5,
        screeSlide: 3,
        gustWarnSec: 0.8,
        /** Prepare WINDBREAK (24-challenges-reset.md, section 5): gusts push this share as hard. TODO(wyatt): [half]. */
        windbreak: 0.5,
        gustSec: [1.0, 1.5] as const,
        tiers: {
          1: { gustEvery: [6, 8], push: 35, scree: [0, 0] },
          2: { gustEvery: [5, 7], push: 45, scree: [1, 1] },
          3: { gustEvery: [4, 6], push: 55, scree: [1, 2] },
          4: { gustEvery: [3, 5], push: 60, scree: [2, 2] },
          5: { gustEvery: [2.5, 4], push: 65, scree: [2, 3] },
        } as Readonly<
          Record<
            MgTier,
            { gustEvery: readonly [number, number]; push: number; scree: readonly [number, number] }
          >
        >,
      },
      /**
       * The course (my guesses): a straight start this long; Forest Path and
       * Riverbank bend this far either side; Ridgeline jogs every so often
       * (units, from–to); the river runs this far from the trail's edge, this wide.
       */
      leadIn: 60,
      bend: 70,
      jogEvery: [90, 170] as const,
      river: { gap: 3, width: 40 },
      /** "<NAME> MADE IT" shows this long (the scroll pauses); after a fail, the next hiker starts this long after. */
      madeSec: 0.8,
      handoverSec: 1,
    },

    /**
     * Crossroads (Wyatt's "Trailmap"): remember a row of arrows, then walk
     * them through 4-way crossings. By tier: the arrows. Each step walks out
     * and in this long; MADE IT shows this long; a press back the way you
     * came bumps this long (my guesses for the last two).
     */
    crossroads: {
      arrows: { 1: 4, 2: 5, 3: 6, 4: 7, 5: 8 } as Readonly<Record<MgTier, number>>,
      walkOutSec: 0.35,
      walkInSec: 0.35,
      madeSec: 1.2,
      bumpSec: 0.2,
    },

    /**
     * Rock Climb (a passing challenge): aim, hold for power, jump, and grab
     * a hold of the active hand's color. By tier: holds to the top, the
     * time, the arrow's swing (side to side) and the power meter (empty to
     * full) in seconds, the grab reach (units), one grab try per jump or
     * any number, and decoy holds per screen.
     */
    rockClimb: {
      /**
       * By tier: holds to the top, the arrow's swing and the power meter
       * (seconds; faster at high tiers, 22-minigame-revisions.md section 2.3,
       * TODO(wyatt): [1.6, 1.3, 1.0, 0.75, 0.6] and [1.2, 1.0, 0.8, 0.6, 0.48]),
       * grab reach, one grab try or any, and decoys a screen. No timer by
       * default (section 2.1): the tries are the limit now.
       */
      tiers: {
        1: {
          holds: 8,
          swingSec: 1.6,
          powerSec: 1.2,
          reach: 16,
          oneTry: false,
          decoys: 3,
        },
        2: {
          holds: 10,
          swingSec: 1.3,
          powerSec: 1.0,
          reach: 14,
          oneTry: false,
          decoys: 4,
        },
        3: {
          holds: 12,
          swingSec: 1.0,
          powerSec: 0.8,
          reach: 12,
          oneTry: true,
          decoys: 5,
        },
        4: {
          holds: 14,
          swingSec: 0.75,
          powerSec: 0.6,
          reach: 11,
          oneTry: true,
          decoys: 6,
        },
        5: {
          holds: 16,
          swingSec: 0.6,
          powerSec: 0.48,
          reach: 10,
          oneTry: true,
          decoys: 7,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            holds: number;
            swingSec: number;
            powerSec: number;
            reach: number;
            oneTry: boolean;
            decoys: number;
          }
        >
      >,
      /**
       * Tries (22-minigame-revisions.md, section 2.1): each hiker has this
       * many; a fall costs one and this much energy (paid at the end).
       * "<NAME> IS OUT" shows this long, and their holds blink this long as
       * they change color. TODO(wyatt): [3], [1], [1.2 s] and [0.6 s].
       */
      tries: 3,
      fallEnergy: 1,
      outSec: 1.2,
      blinkSec: 0.6,
      /**
       * Prepare FOOD (24-challenges-reset.md, section 5): each makes the
       * arrow's swing this share slower. TODO(wyatt): [20%].
       */
      foodSwing: 0.2,
      /** The Time setting's first value when it's turned on (testing only; Auto is no timer). */
      testTimeSec: 60,
      /** The top line sits this far above the last path hold (section 2.2). TODO(wyatt): [40–70]. */
      topAbove: [40, 70] as const,
      /**
       * A fall (section 2.4): the climber drops with this gravity (units/s²),
       * turning this far, until it's this far down (off the bottom of the
       * screen); then the box shows this long; then the camera slides back
       * to the last hold this long. TODO(wyatt): [600], [20°], [1.2 s], [0.6 s].
       */
      fall: { gravity: 600, turnDeg: 20, drop: 240, boxSec: 1.2, backSec: 0.6 },
      /** Over the top: the climber goes on up and lands on the ledge, and OVER THE TOP! shows this long (my guess). */
      topSec: 1.2,
      /**
       * How it looks (section 2.4). The camera slides up this long after a
       * grab, so the climber sits this far down the screen. The arms are this
       * thick with this outline, from shoulders this far from the body's
       * middle and this far down from its top. The free hand sits this far
       * from its shoulder, catching up with the arrow this fast, its elbow
       * wiggling this much this often, pulling in up to this much at full
       * power. The ring around it: this radius and thickness.
       * TODO(wyatt): every number is from the design's [brackets].
       */
      look: {
        cameraSec: 0.5,
        cameraAt: 0.65,
        arm: 3,
        armOutline: 1,
        shoulder: [5, 8] as const,
        handReach: 24,
        catchSec: 0.08,
        wiggle: 1.5,
        wigglePerSec: 3,
        pullIn: 4,
        ring: [11, 1.4] as const,
      },
      /** A jump goes this far (from empty to full power), and each planned hold is this far from the last. */
      power: [30, 110] as const,
      step: [40, 90] as const,
      /** The color sequence: this long with an even number of hikers, this long with an odd number. */
      seqEven: 8,
      seqOdd: 9,
      /**
       * My guesses: a jump takes this long; a fall slides back this long;
       * holds stay this far inside the wall's edges; a screen of wall is this
       * tall; decoys stay this far from the path; planned holds turn at
       * least this far from flat (degrees); the climber's hand sits at this
       * scene y.
       */
      /**
       * The grab fix (Nov 26): a jump takes this long (easing out), then the
       * hand hangs at the end this long and can still grab; a tap counts for
       * a hold within this many units of its middle.
       */
      jumpSec: 0.9,
      hangSec: 0.25,
      tapTolerance: 16,
      wallX: [24, 296] as const,
      screen: 170,
      decoyClear: 20,
      minTurnDeg: 25,
      handY: 140,
    },

    /**
     * Camp Cleanup (Nov 26; it replaces Ants Are Marching): the party is one
     * snake on a grid, picking up trash in their colors. By tier: the time,
     * the bags each hiker needs, the speed (cells a second), the bags lost in
     * a crash (from–to), and obstacles. TODO(wyatt): every number is a first guess.
     *
     * Nov 26 evening (26-fixes-and-wyatt-trees.md, section 2): smaller grids
     * (cells across × down) and more obstacles at higher tiers, a much
     * shorter time, and the countdown: once every hiker has their quota, the
     * game ends this many seconds later with everyone passing, unless
     * someone crashes below it first. TODO(wyatt): grids [25 × 14, 23 × 13,
     * 21 × 12, 19 × 11, 17 × 10], obstacles [0, 2, 5, 8, 11], time [30, 30,
     * 35, 40, 45 s], countdown [5, 5, 6, 7, 8 s].
     */
    campCleanup: {
      tiers: {
        1: {
          cols: 25,
          rows: 14,
          timeSec: 30,
          quota: 3,
          speed: 5,
          crash: [2, 3],
          obstacles: 0,
          countdownSec: 5,
        },
        2: {
          cols: 23,
          rows: 13,
          timeSec: 30,
          quota: 4,
          speed: 6,
          crash: [2, 4],
          obstacles: 2,
          countdownSec: 5,
        },
        3: {
          cols: 21,
          rows: 12,
          timeSec: 35,
          quota: 4,
          speed: 7,
          crash: [3, 5],
          obstacles: 5,
          countdownSec: 6,
        },
        4: {
          cols: 19,
          rows: 11,
          timeSec: 40,
          quota: 5,
          speed: 8,
          crash: [3, 6],
          obstacles: 8,
          countdownSec: 7,
        },
        5: {
          cols: 17,
          rows: 10,
          timeSec: 45,
          quota: 5,
          speed: 9,
          crash: [4, 7],
          obstacles: 11,
          countdownSec: 8,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            cols: number;
            rows: number;
            timeSec: number;
            quota: number;
            speed: number;
            crash: readonly [number, number];
            obstacles: number;
            countdownSec: number;
          }
        >
      >,
      /**
       * The space the grid sits in (the biggest grid, cells across and down;
       * smaller grids are centered in it), a cell's size (units), and the
       * space's top-left corner on the screen.
       */
      cols: 25,
      rows: 14,
      cell: 12,
      at: { x: 10, y: 28 },
      /** Up to this many turns queue up. New trash lands at least this many cells from the head. */
      queue: 2,
      trashAway: 3,
      /** A crash: the snake stops this long, then waits this long for a direction. */
      crashSec: 0.6,
      waitSec: 1.5,
      /** Obstacles stay this many cells from the start. With 5 or 6 hikers the quota drops by this much. */
      startClear: 3,
      bigParty: 5,
      bigPartyLess: 1,
    },

    /**
     * Raccoon Shuffle (the challenge version): watch which bins hold
     * raccoons, follow the shuffle, pick an empty bin. By tier: bins, empty
     * bins, swaps, the time per swap, the chance two pairs swap at once, and
     * the chance of night.
     */
    raccoonShuffle: {
      /**
       * Revised Nov 26 (it was far too easy). By tier: bins, empty bins,
       * swaps, the first and last swap's time (each shuffle speeds up evenly
       * between them), the share of far swaps (not neighbors), the chance a
       * step is a fake-out, the chance of two swaps at once, the show's
       * length, and the chance of night.
       *
       * Nov 26, second round (22-minigame-revisions.md, section 1): Tiers III
       * and IV have [2] empty bins and Tier V [3], and at the end a raccoon
       * takes [1] (Tier V: [2]) of them away. TODO(wyatt).
       */
      tiers: {
        1: {
          bins: 4,
          empty: 1,
          takeAway: 0,
          swaps: 7,
          swapSec: [0.5, 0.35],
          far: 0.3,
          fake: 0,
          double: 0,
          showSec: 2.2,
          night: 0,
        },
        2: {
          bins: 5,
          empty: 1,
          takeAway: 0,
          swaps: 9,
          swapSec: [0.45, 0.3],
          far: 0.45,
          fake: 0.15,
          double: 0.2,
          showSec: 2.0,
          night: 0,
        },
        3: {
          bins: 6,
          empty: 2,
          takeAway: 1,
          swaps: 11,
          swapSec: [0.4, 0.26],
          far: 0.6,
          fake: 0.2,
          double: 0.35,
          showSec: 1.8,
          night: 0.2,
        },
        4: {
          bins: 7,
          empty: 2,
          takeAway: 1,
          swaps: 13,
          swapSec: [0.36, 0.22],
          far: 0.7,
          fake: 0.25,
          double: 0.5,
          showSec: 1.6,
          night: 0.3,
        },
        5: {
          bins: 8,
          empty: 3,
          takeAway: 2,
          swaps: 15,
          swapSec: [0.32, 0.2],
          far: 0.8,
          fake: 0.3,
          double: 0.6,
          showSec: 1.5,
          night: 0.35,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            bins: number;
            empty: number;
            takeAway: number;
            swaps: number;
            swapSec: readonly [number, number];
            far: number;
            fake: number;
            double: number;
            showSec: number;
            night: number;
          }
        >
      >,
      /**
       * The take-away (Nov 26, second round): a pause after the last swap,
       * then each bin is hauled up into the woods over this long, this long
       * apart. TODO(wyatt): [0.4 s], [0.9 s] and [0.5 s].
       */
      takeAway: { pauseSec: 0.4, haulSec: 0.9, apartSec: 0.5 },
      /** The card (30 × 26 now) and where its 12 × 12 icon goes (right of the red minus). */
      card: { w: 30, h: 26, icon: [13, 2] as const },
      /** Far swaps arc this much higher, to pass over the bins between. A fake-out crosses this share of the way before going back (my guess). */
      farArc: 10,
      fakeReach: 0.35,
      /**
       * The bins stand on this line (scene y). Their middles are this far
       * apart at most, and the row spans at most this much (so 7 and 8 bins
       * stand closer; my guesses).
       */
      binY: 150,
      binGap: 60,
      binSpan: 260,
      /** A swapped bin lifts this high as it arcs over (my guess). */
      arc: 26,
      /** The picked bin open on its own, then every bin open (seconds). */
      pickedSec: 0.8,
      afterSec: 1,
      /** A raccoon with an energy card takes this much energy (Tier I, once the pack runs out). */
      raccoonEnergy: 1,
      /**
       * What each raccoon steals, by tier (42-phase-12e.md, section 2): a
       * resource card takes [1, 1, 2, 2, 3] of its resource (never more than
       * the hiker carries); [0, 15, 25, 35, 50]% of the raccoons steal a stat
       * instead (Energy, Appetite or Morale, [equal chance]), [1, 1, 2, 2, 3]
       * of it. TODO(wyatt): first guesses.
       */
      steal: {
        1: { take: 1, statShare: 0, stat: 1 },
        2: { take: 1, statShare: 0.15, stat: 1 },
        3: { take: 2, statShare: 0.25, stat: 2 },
        4: { take: 2, statShare: 0.35, stat: 2 },
        5: { take: 3, statShare: 0.5, stat: 3 },
      } as Readonly<Record<MgTier, { take: number; statShare: number; stat: number }>>,
      /** Night: the light around the pointer (across, units), its soft edge, and how dark the rest is. */
      light: 40,
      lightEdge: 6,
      dark: 0.93,
      /** The testing tab's made-up packs: this many resources each (from–to). */
      testPack: [2, 6] as const,
    },

    /*
     * The third batch of minigames (Phase 10.8 step 4, docs/design/13-minigames-puzzles-2.md).
     * TODO(wyatt): every number is a first guess, by game and tier. Tiers are I to V.
     */

    /** Trail Map: turn trail tiles to connect each hiker's trailhead to the exit. */
    trailMap: {
      /** By tier: the grid, the time, the trail signs to connect (Nov 25) and the locked tiles. */
      tiers: {
        1: { size: 4, timeSec: 45, signs: 0, locked: 0 },
        2: { size: 5, timeSec: 55, signs: 1, locked: 2 },
        3: { size: 6, timeSec: 70, signs: 2, locked: 3 },
        4: { size: 6, timeSec: 60, signs: 2, locked: 3 },
        5: { size: 6, timeSec: 55, signs: 3, locked: 4 },
      } as Readonly<
        Record<MgTier, { size: number; timeSec: number; signs: number; locked: number }>
      >,
      /** More time for each hiker after the first. */
      extraSecPerHiker: 15,
      /** The tiles that aren't on a solution trail: how often each piece (they add up to 1). */
      fill: { straight: 0.3, corner: 0.35, tee: 0.2, end: 0.1, cross: 0.05 },
      /** A tile turns this fast; a hiker's token walks the trail this fast (a tile). */
      turnSec: 0.12,
      walkSecPerTile: 0.15,
    },

    /** Memory Puzzle: match snack cards, each set in its hiker's color. */
    memory: {
      /**
       * By tier (Nov 25): no miss limit, only the clock. A match adds time;
       * from Tier II a miss takes some away (once per try).
       */
      tiers: {
        1: {
          cols: 4,
          rows: 4,
          setSize: 2,
          previewSec: 5, // TODO(wyatt): Dec 6 (50, section 4), about 5 s at I to 1 s at V
          swaps: 0,
          swapsPerMiss: 0,
          timeSec: 40,
          matchSec: 5,
          missSec: 0,
        },
        2: {
          cols: 5,
          rows: 4,
          setSize: 2,
          previewSec: 4, // TODO(wyatt)
          swaps: 2,
          swapsPerMiss: 0,
          timeSec: 45,
          matchSec: 4,
          missSec: 1,
        },
        3: {
          cols: 6,
          rows: 4,
          setSize: 3,
          previewSec: 3, // TODO(wyatt)
          swaps: 4,
          swapsPerMiss: 1,
          timeSec: 55,
          matchSec: 4,
          missSec: 2,
        },
        4: {
          cols: 6,
          rows: 4,
          setSize: 3,
          previewSec: 2, // TODO(wyatt)
          swaps: 6,
          swapsPerMiss: 1,
          timeSec: 50,
          matchSec: 3,
          missSec: 3,
        },
        5: {
          cols: 6,
          rows: 4,
          setSize: 3,
          previewSec: 1, // TODO(wyatt)
          swaps: 8,
          swapsPerMiss: 1,
          timeSec: 45,
          matchSec: 3,
          missSec: 4,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            cols: number;
            rows: number;
            setSize: 2 | 3;
            previewSec: number;
            swaps: number;
            swapsPerMiss: number;
            timeSec: number;
            matchSec: number;
            missSec: number;
          }
        >
      >,
      /** The "+5 S" or "−2 S" by the clock shows this long. */
      clockNoteSec: 1,
      /** Each swap slides this long. A miss stays up this long before it flips back. */
      swapSec: 0.4,
      missShowSec: 0.8,
      /** The testing tab's Swaps "On" on Tier I uses Tier II's count. */
      swapsOnTier1: 2,
    },

    /**
     * Cracked Pots (24-challenges-reset.md, section 7): Picture Puzzle with
     * shards of pot. By tier: shards per pot, seconds per shard, and what a
     * shard snapping in adds to the clock (as in Picture Puzzle).
     * - A shard snaps in when dropped this close to its spot (units).
     * - The two pots' top-left corners on the screen (one hiker: the first),
     *   and the blanket the shards lie on.
     * - Shards are cut from random points at least this share of the even
     *   spacing apart. Up to this tier, faint crack lines show where the
     *   shards go (Claude's idea, like Picture Puzzle's Tier I locks).
     * - Prepare: FOOD adds this many seconds; GLUE puts one shard of each
     *   pot in place before you start.
     * - Between pairs the screen holds this long. The demo bot drops a shard
     *   every so often, the wrong spot first this often, this far off.
     * TODO(wyatt): [6, 8, 10, 12, 14] shards, [6] snap, +10 s; the seconds and bonuses are my guesses.
     */
    crackedPots: {
      tiers: {
        1: { shards: 6, secPerShard: 6, snapSec: 3 },
        2: { shards: 8, secPerShard: 5, snapSec: 2 },
        3: { shards: 10, secPerShard: 4.5, snapSec: 2 },
        4: { shards: 12, secPerShard: 4, snapSec: 1.5 },
        5: { shards: 14, secPerShard: 3.5, snapSec: 1 },
      } as Readonly<Record<MgTier, { shards: number; secPerShard: number; snapSec: number }>>,
      snap: 6,
      pots: [
        { x: 22, y: 42 },
        { x: 222, y: 42 },
      ] as const,
      blanket: { left: 106, top: 34, right: 214, bottom: 190 },
      apart: 0.55,
      cracksUpTo: 1,
      extraSec: 10,
      breakSec: 1.5,
      bot: { everySec: 0.9, wrongChance: 0.25, wrongBy: 18 },
    },

    /** Picture Puzzle: rebuild pictures from stacked piles; two hikers share one tray. */
    picturePuzzle: {
      /**
       * By tier: the grid, whether pieces start turned, the piles, the seconds
       * per piece, and the time a piece adds the first time it lands in its own
       * spot (Nov 25). The jigsaw's numbers are
       * 94-practice-postcards-and-version.md's, section 3.3.
       * TODO(wyatt): 4, 4, 5, 6 and 7 across; turned at IV and V; 3, 3, 2.5, 2.4
       * and 2.2 s; 6, 5, 4, 4 and 4 piles; +3, +2, +2, +1.5 and +1 s.
       */
      tiers: {
        1: { grid: 4, turns: false, piles: 6, secPerPiece: 3, rightSpotSec: 3 },
        2: { grid: 4, turns: false, piles: 5, secPerPiece: 3, rightSpotSec: 2 },
        3: { grid: 5, turns: false, piles: 4, secPerPiece: 2.5, rightSpotSec: 2 },
        4: { grid: 6, turns: true, piles: 4, secPerPiece: 2.4, rightSpotSec: 1.5 },
        5: { grid: 7, turns: true, piles: 4, secPerPiece: 2.2, rightSpotSec: 1 },
      } as Readonly<
        Record<
          MgTier,
          {
            grid: 4 | 5 | 6 | 7;
            turns: boolean;
            piles: number;
            secPerPiece: number;
            rightSpotSec: number;
          }
        >
      >,
      /**
       * A jigsaw piece's tabs, in shares of a cell: the knob's radius, how far
       * its middle is past the edge, and half the neck's width (94, section 3.1).
       */
      tab: { knob: 0.17, reach: 0.16, neck: 0.11 },
      /** Up to this tier, an empty cell shows the outline of its piece (94, section 3.2). TODO(wyatt): II. */
      outlinesUpTo: 2,
      /**
       * Wyatt's photos (art/picture-puzzle/picture-<name>.png, 120 × 120,
       * tinted into the GPS greens). A game never repeats one.
       */
      pictures: [
        'lake-island',
        'mountain-lake',
        'green-valley',
        'foggy-forest',
        'canyon-trail',
        'rocky-butte',
      ] as const,
      /** The "+2 S" over a piece shows this long. */
      bonusNoteSec: 1,
      /** Tier I: a piece dropped in its right spot locks; Tier I shows a thumbnail. */
      lockCorrectUpTo: 1,
      thumbnailUpTo: 1,
    },

    /** Minefield, the Dog Waste Zone (23-minigames-final.md, section 6; it was Thin Ice until Nov 26): Minesweeper in a dog park; the piles are mines, and bags are flags. */
    minefield: {
      tiers: {
        1: { cols: 8, rows: 6, holes: 4, timerSec: null },
        2: { cols: 9, rows: 7, holes: 6, timerSec: 180 },
        3: { cols: 10, rows: 8, holes: 8, timerSec: 150 },
        4: { cols: 10, rows: 8, holes: 9, timerSec: 135 },
        5: { cols: 11, rows: 8, holes: 10, timerSec: 120 },
      } as Readonly<
        Record<MgTier, { cols: number; rows: number; holes: number; timerSec: number | null }>
      >,
      /** Wyatt's rule: this many more holes for each hiker (testing tab: 0 to 4). */
      holesPerHiker: 2,
      /** A press held this long flags instead of checking. */
      longPressSec: 0.4,
      /** Prepare (23-minigames-final.md, section 10): a SCANNER bags this many piles before the start. TODO(wyatt): [2]. */
      scannerBags: 2,
    },

    /**
     * Pack It Up (23-minigames-final.md, section 8; Claude's idea, Wyatt
     * approved). By tier: the pack (columns × rows), torn cells, spare cells
     * (none from Tier III: the gear fills it exactly), and each hiker's
     * seconds. Pieces of up to 5 cells come from this tier (4 before it). A
     * piece grows toward one of these sizes (my guess: mostly 3 and 4). The
     * gear pictures, smallest first. FOOD adds this many seconds.
     * TODO(wyatt): [5 × 4, 5 × 5, 6 × 5, 6 × 6, 7 × 6], [1, 2, 3, 4, 4], [2, 1, 0, 0, 0], [60, 60, 75, 90, 90 s], [+10 s].
     */
    packItUp: {
      tiers: {
        1: { cols: 5, rows: 4, torn: 1, spare: 2, timeSec: 60 },
        2: { cols: 5, rows: 5, torn: 2, spare: 1, timeSec: 60 },
        3: { cols: 6, rows: 5, torn: 3, spare: 0, timeSec: 75 },
        4: { cols: 6, rows: 6, torn: 4, spare: 0, timeSec: 90 },
        5: { cols: 7, rows: 6, torn: 4, spare: 0, timeSec: 90 },
      } as Readonly<
        Record<MgTier, { cols: number; rows: number; torn: number; spare: number; timeSec: number }>
      >,
      fiveFrom: 4,
      sizes: [2, 3, 3, 4, 4, 4, 5] as const,
      gear: ['map', 'lantern', 'rope', 'sleeping-bag', 'boots', 'pot', 'tent', 'stove'] as const,
      /**
       * Every block is an item (42-phase-12e.md, section 3): the 14 × 14
       * sprites in minigames/pack-it-up/items/, one per cell, no repeats in a
       * piece. Pieces take these [3] light green shades in turn, so they stay
       * apart. TODO(wyatt): the shades.
       */
      items: [
        'can',
        'sock',
        'apple',
        'flashlight',
        'bottle',
        'mug',
        'matches',
        'banana',
        'paper',
        'compass',
        'firstaid',
        'mitten',
        'granola',
        'map',
        'rope',
      ] as const,
      shades: ['#C9D3A8', '#B3C08F', '#DCE4BE'] as const,
      foodSec: 10,
    },

    /**
     * Birdsong (23-minigames-final.md, section 5), Simon with colored
     * notes. By tier: colors in play, the longest song, how fast the notes
     * cross (units/s) and how far apart they come (seconds). The colors, in
     * the order they're used, each with its shape (white art, tinted). Round
     * 1 has this many notes; songs are new each round from this tier (before
     * it, the same song grows). Each hiker has this many strikes. The screen
     * is this wide; notes start and end this far off it; a second play
     * (Field Notebook) comes this long after the first. A hiker's turn
     * starts after this hand-off, and the answer shows this long before the
     * next round (my guesses). The demo bot gets a note right this often.
     * TODO(wyatt): [4–8], [5–9], [70–110], [0.55–0.35 s], [2], [3], [92%].
     */
    birdsong: {
      tiers: {
        1: { colors: 4, longest: 5, speed: 70, gapSec: 0.55 },
        2: { colors: 5, longest: 6, speed: 80, gapSec: 0.5 },
        3: { colors: 6, longest: 7, speed: 90, gapSec: 0.45 },
        4: { colors: 7, longest: 8, speed: 100, gapSec: 0.4 },
        5: { colors: 8, longest: 9, speed: 110, gapSec: 0.35 },
      } as Readonly<
        Record<MgTier, { colors: number; longest: number; speed: number; gapSec: number }>
      >,
      palette: [
        { name: 'orange', shape: 'star', color: '#E07040' },
        { name: 'blue', shape: 'ring', color: '#4A8FD4' },
        { name: 'yellow', shape: 'diamond', color: '#E9B44C' },
        { name: 'purple', shape: 'cross', color: '#A86CD0' },
        { name: 'red', shape: 'heart', color: '#C8423A' },
        { name: 'teal', shape: 'circle', color: '#3FB3A8' },
        { name: 'pink', shape: 'square', color: '#E58FB0' },
        { name: 'white', shape: 'triangle', color: '#F1EADB' },
      ] as const,
      firstLength: 2,
      newFrom: 3,
      strikes: 3,
      screenW: 320,
      noteMargin: 14,
      replayPauseSec: 0.6,
      handoffSec: 1.2,
      afterSec: 1.2,
      botRight: 0.92,
      /**
       * Decoys (57-minigame-changes.md, section 10.3): extra chirps a song by
       * tier, between its notes (at most one in a gap, halfway between two
       * notes' crossings), with no note on screen. From `decoyNotesFrom` they
       * sound like real notes (a color in play, not the next note's); before
       * it, like other birds (`mg.birdDecoy`). The bird shows its singing
       * frame this long on every chirp, real or not. The chirps themselves
       * (the sound files, cut by make_chirps.py) are about [0.24] s each.
       * TODO(wyatt): decoys [0, 0, 1, 2, 2]; singing frame [0.25] s.
       */
      decoys: { 1: 0, 2: 0, 3: 1, 4: 2, 5: 2 } as Readonly<Record<MgTier, number>>,
      decoyNotesFrom: 5,
      singSec: 0.25,
    },

    /**
     * Squirrel Theft (23-minigames-final.md, section 4), a shooting
     * gallery. By tier: how long a squirrel stays up, each hiker's nuts, and
     * the HAPPY line as a share of all the party's nuts. The intro lasts
     * this long; the thief takes this many things when the challenge
     * doesn't say (the challenge sets it: [3–6]). A nut lands this long
     * after it's thrown and feeds a target within this far of the spot. A
     * squirrel's body (and a bear's) is this big around its middle, for
     * aiming. The first target comes this long in, then one every so often,
     * at most this many up at once; a fed squirrel ducks this long after
     * (all my guesses). Where targets pop up: the far bushes, the log and
     * the near bushes (rows), and the branches (runners, from Tier II, this
     * often, at this speed: my guesses), all matching bg.png. Bears (from
     * Tier III, this often: my guess) take this much off the bar; from Tier
     * IV one pops up where a squirrel just ducked this often (my guess).
     * BAIT keeps squirrels up this much longer.
     * TODO(wyatt): [1.4–0.8 s], [6, 6, 5, 5, 4], [40–60]%, [3 s], [3–6], [0.35 s], [7], [2], [0.3 s].
     */
    squirrelTheft: {
      tiers: {
        1: { upSec: 1.4, nuts: 6, line: 0.4 },
        2: { upSec: 1.2, nuts: 6, line: 0.45 },
        3: { upSec: 1.0, nuts: 5, line: 0.5 },
        4: { upSec: 0.9, nuts: 5, line: 0.55 },
        5: { upSec: 0.8, nuts: 4, line: 0.6 },
      } as Readonly<Record<MgTier, { upSec: number; nuts: number; line: number }>>,
      introSec: 3,
      /**
       * Each hiker's time to throw (39-phase-12c.md, #14). When it runs out,
       * their nuts left are lost and the next hiker throws; below the line at
       * the end, the squirrel gets away with what it stole. Claude's reading:
       * a clock per turn, since hikers throw one after another.
       * TODO(wyatt): [6 s].
       */
      turnSec: 6,
      stolenAuto: 4,
      flightSec: 0.35,
      reach: 7,
      half: [9, 7] as const,
      firstSec: 0.6,
      everySec: [0.5, 0.9] as const,
      maxUp: 3,
      fedSec: 0.4,
      rows: [
        { x0: 20, x1: 300, y: 104 },
        { x0: 50, x1: 270, y: 140 },
        { x0: 20, x1: 300, y: 167 },
      ] as const,
      branches: [
        { x0: 36, x1: 62, y: 53 },
        { x0: 116, x1: 144, y: 53 },
        { x0: 210, x1: 238, y: 53 },
        { x0: 292, x1: 316, y: 53 },
      ] as const,
      runner: { from: 2, chance: 0.3, speed: 22 },
      bear: {
        from: 3,
        chance: 0.2,
        cost: 2,
        half: [12, 9] as const,
        ambushFrom: 4,
        ambushChance: 0.35,
      },
      baitSec: 0.3,
      /** The demo bot misjudges this share of its throws. */
      botMiss: 0.3,
    },

    /**
     * Spooky Ghost! (24-challenges-reset.md, section 6): a haunted Find the
     * Object, always in the dark. By tier: each hiker's finds, the sanity
     * bar's seconds, the ghosts at a time, and the flashlight's radius (the
     * doc's [30] and [26] read as the radius, as mockup 54 draws it, so a
     * ghost that drains you is always in the light).
     * - The field (scene units); a new mitten lands at least this far from
     *   the light; a tap this close to a lit mitten finds it.
     * - Ghosts: while the light is this close to one, sanity drains this many
     *   times as fast. Each fades in over this long, stays this long
     *   (from–to), fades out, and comes back somewhere else: never this
     *   close to the pointer, or this close to a mitten. From this tier they
     *   drift this fast; from this tier this share of them drift toward the
     *   light (my guess). "BOO" shows this long when the light finds one.
     * - Prepare: FOOD makes sanity drain this share slower, LANTERN makes the
     *   light this much bigger, LUCKY CHARM makes ghosts drain this share as much.
     * - The demo bot's light moves this fast, and turns away from a ghost this late.
     * TODO(wyatt): [3, 4, 4, 5, 5], [45, 45, 40, 40, 35 s], [4–8], [30], [26], [80], [20],
     * [4×], [0.8 s], [3–6 s], [50], [20], [10], [15%], [+6], half; the rest are my guesses.
     */
    spookyGhost: {
      tiers: {
        1: { finds: 3, sanitySec: 45, ghosts: 4, light: 30 },
        2: { finds: 4, sanitySec: 45, ghosts: 5, light: 30 },
        3: { finds: 4, sanitySec: 40, ghosts: 6, light: 26 },
        4: { finds: 5, sanitySec: 40, ghosts: 7, light: 26 },
        5: { finds: 5, sanitySec: 35, ghosts: 8, light: 26 },
      } as Readonly<
        Record<MgTier, { finds: number; sanitySec: number; ghosts: number; light: number }>
      >,
      field: { left: 8, right: 312, top: 28, bottom: 190 },
      newAway: 80,
      tapReach: 9,
      ghostNear: 20,
      ghostDrain: 4,
      fadeSec: 0.8,
      staySec: [3, 6] as const,
      clearOfLight: 50,
      clearOfMitten: 20,
      driftFrom: 3,
      drift: 10,
      chaseFrom: 4,
      chaseShare: 0.5,
      booSec: 0.8,
      foodSlower: 0.15,
      lanternBigger: 6,
      charmDrain: 0.5,
      bot: { speed: 110, lateSec: 0.35 },
    },

    /**
     * Fly Block (23-minigames-final.md, section 3), Tempest-style. By tier:
     * panels around the pie, the flies' speed (units/s), flies a round, and
     * a fly every so often (seconds). A lane runs this far out from the ring
     * (my guess, from the screen). Each hiker can take this many bites. The
     * first fly comes this long into a round (my guess). Fast flies (from
     * Tier II) are this much faster; zig-zag flies (from Tier III) blink this
     * long before they hop; horseflies (from Tier IV) are knocked back this
     * far by the first swat; bees (from Tier III) come along this often a
     * fly, a little slower (both my guesses). The share of each kind, and
     * how often a few come at once late in a round, are my guesses. SMOKE
     * takes this many flies off a round. Holding a key moves the swatter
     * this often.
     * TODO(wyatt): [8, 10, 12, 12, 16], [30–54], [12–20], [1.1–0.7 s], [3], [1.6×], [30], [3], [0.12 s].
     *
     * The swat (76-daily-paths-geocache-and-gallery.md, section 8): the
     * swatter shoots this far out along its lane and back over this long,
     * hitting what's within reach; then it cools down this long. A press while
     * cooling sounds no more often than `errorSec`. The bot swats when this
     * many flies are within reach in its lane, or a fast fly within `fastReach`.
     * TODO(wyatt): [65] of the lane's 110 and [1] s (82, section 3), [0.18] s, [0.3] s;
     * the bot's [2] flies, [25].
     */
    flyBlock: {
      swat: { reach: 65, sec: 0.18, cooldownSec: 1, errorSec: 0.3 },
      botSwat: { flies: 2, fastReach: 25 },
      tiers: {
        1: { panels: 8, speed: 30, flies: 12, everySec: 1.1 },
        2: { panels: 10, speed: 36, flies: 14, everySec: 1.0 },
        3: { panels: 12, speed: 42, flies: 16, everySec: 0.9 },
        4: { panels: 12, speed: 48, flies: 18, everySec: 0.8 },
        5: { panels: 16, speed: 54, flies: 20, everySec: 0.7 },
      } as Readonly<
        Record<MgTier, { panels: number; speed: number; flies: number; everySec: number }>
      >,
      laneLength: 110,
      bites: 3,
      firstSec: 1,
      fast: { from: 2, share: 0.25, times: 1.6 },
      zig: { from: 3, share: 0.2, blinkSec: 0.3 },
      horse: { from: 4, share: 0.15, knockBack: 30 },
      bee: { from: 3, chance: 0.2, times: 0.8 },
      together: { chance: 0.3, count: 2 },
      smoke: 3,
      repeatSec: 0.12,
    },

    /**
     * Falling Rocks (23-minigames-final.md, section 2), side view. The trail
     * is this long; hikers walk at this speed and back up at this one. The
     * overhangs (centers and half-widths on the trail) match slope.png. By
     * tier: a shadow's warning and a hazard every so often (seconds). Rocks
     * are small, medium or large, hitting within these half-widths. Showers
     * (from Tier II, this often a hazard: my guess) drop this many small
     * rocks over this spread, this far apart; boulders (from Tier III, this
     * often: my guess) rumble this long, then roll at this speed (hitting
     * within this half-width: my guess). Hazards are mostly aimed this far
     * ahead of the hiker (both my guesses). Each hiker has this many lives,
     * and this much safety after a hit. The first hazard comes this long into
     * a turn, and a landed rock bounces away for this long (my guesses). Out
     * of lives brings the challenge's stake (Rockfall: an injury chance and
     * lost resources, until challenges are hooked up). Binoculars add this
     * much warning.
     * TODO(wyatt): [300], [40], [30], [1.0–0.6 s], [1.4–0.8 s], [8, 10, 14], [3–5], [60], [0.15 s], [1.2 s], [70], [2], [1 s], [0.3 s].
     */
    fallingRocks: {
      length: 300,
      walk: 40,
      back: 30,
      overhangs: [
        { x: 87, half: 13 },
        { x: 205, half: 13 },
      ] as const,
      tiers: {
        1: { warnSec: 1.0, everySec: 1.4 },
        2: { warnSec: 0.9, everySec: 1.2 },
        3: { warnSec: 0.8, everySec: 1.0 },
        4: { warnSec: 0.7, everySec: 0.9 },
        5: { warnSec: 0.6, everySec: 0.8 },
      } as Readonly<Record<MgTier, { warnSec: number; everySec: number }>>,
      sizes: ['s', 'm', 'l'] as const,
      half: { s: 8, m: 10, l: 14 },
      shower: { from: 2, chance: 0.25, count: [3, 5] as const, spread: 60, apartSec: 0.15 },
      boulder: { from: 3, chance: 0.15, warnSec: 1.2, speed: 70, half: 12 },
      aimAhead: 0.75,
      ahead: [10, 70] as const,
      lives: 2,
      safeSec: 1,
      firstSec: 1.2,
      bounceSec: 0.6,
      /**
       * Online, on one map (96-online-movement-games.md, section 1): the rocks
       * can't aim at one player's hiker, so each time there's one somewhere in
       * every stretch of the trail this long. TODO(wyatt): 75, Claude's call.
       */
      stretch: 75,
      stake: 'injury',
      binocularsSec: 0.3,
    },

    /**
     * Sketchy Bridge (23-minigames-final.md, section 1), Stardew-style. The
     * balance bar is this tall; the zone rises this fast (units/s²) while
     * held, falls this fast when let go, and bounces off the bottom (speed ×
     * this). By tier: the zone's height, the icon's speed (units/s), the
     * in-zone seconds a crossing takes, integrity lost a second outside the
     * zone, and whether wind gusts blow. Integrity starts at this; a plank
     * falls every this many points. The icon picks a new height every this
     * long (staying this far from the ends). From this tier it darts this
     * far (this often a pick: my guess). Gusts flap this long, then push the
     * icon this long at this speed, every so often (speed and how often: my
     * guesses). The hiker who breaks the bridge gets this (the challenge's
     * stake, until challenges are hooked up).
     *
     * Nov 26 evening (26-fixes-and-wyatt-trees.md, section 4: "too jumpy"):
     * a bigger zone at low tiers, a gentler zone (it rises at [360], falls at
     * [260] and never goes faster than [140] units a second: that cap is
     * Claude's idea), and an icon that moves in smaller steps (a new target
     * at most [24–40] from where it is, darts of [16–28], gusts at [50]).
     * TODO(wyatt): every number here; [360], [260], [140], [0.3], [52, 46, 36, 28, 24],
     * [50–96], [8–12 s], [14–22], [100], [4], [24–40], [16–28], [50].
     */
    sketchyBridge: {
      barH: 150,
      rise: 360,
      fall: 260,
      maxSpeed: 140,
      bounce: 0.3,
      tiers: {
        1: { zone: 52, sway: 50, crossSec: 8, drain: 14, gusts: false },
        2: { zone: 46, sway: 60, crossSec: 9, drain: 16, gusts: false },
        3: { zone: 36, sway: 72, crossSec: 10, drain: 18, gusts: false },
        4: { zone: 28, sway: 84, crossSec: 11, drain: 20, gusts: true },
        5: { zone: 24, sway: 96, crossSec: 12, drain: 22, gusts: true },
      } as Readonly<
        Record<
          MgTier,
          { zone: number; sway: number; crossSec: number; drain: number; gusts: boolean }
        >
      >,
      integrity: 100,
      plankEvery: 4,
      retargetSec: [0.6, 1.4] as const,
      /** A new target is this far from the icon (from–to), up or down. */
      targetStep: [24, 40] as const,
      iconMargin: 8,
      dartFrom: 3,
      dartChance: 0.25,
      dart: [16, 28] as const,
      gust: { flapSec: 0.5, pushSec: 0.6, speed: 50, everySec: [3, 6] as const },
      fallCondition: 'injury',
      /** Prepare (24-challenges-reset.md, section 5): PATCH THE PLANKS adds this much; ROPE makes the zone this much bigger. */
      patch: 20,
      extraZone: 4,
      /**
       * Prepare FOOD (24-challenges-reset.md, section 5): each cuts the sway
       * by this share, as the Hiking Stick did (25%) before. TODO(wyatt): [15%].
       */
      foodSway: 0.15,
    },

    /**
     * Thin Ice, the crossing (23-minigames-final.md, section 7): by tier,
     * the ice (columns × rows), the share of it that's holes, and each
     * hiker's ice picks. A pick tests a square this many steps away. Falling
     * in brings the challenge's stake (Thin Ice: Soaked, until challenges
     * are hooked up). A press held this long flags.
     * TODO(wyatt): [9 × 7, 10 × 8, 11 × 8, 11 × 9, 12 × 9], [12, 15, 18, 20, 22]%, [3, 3, 2, 2, 1], [2].
     */
    thinIce: {
      tiers: {
        1: { cols: 9, rows: 7, holes: 0.12, picks: 3 },
        2: { cols: 10, rows: 8, holes: 0.15, picks: 3 },
        3: { cols: 11, rows: 8, holes: 0.18, picks: 2 },
        4: { cols: 11, rows: 9, holes: 0.2, picks: 2 },
        5: { cols: 12, rows: 9, holes: 0.22, picks: 1 },
      } as Readonly<Record<MgTier, { cols: number; rows: number; holes: number; picks: number }>>,
      pickReach: 2,
      fallCondition: 'soaked',
      longPressSec: 0.4,
    },

    /**
     * Dodge (Phase 10.8 steps 3, 3b and 3c, docs/design/12-minigames-dodge.md):
     * one party sprite dodges an animal's attacks in a box. Attacks come from
     * a shared library; an animal is a box, a portrait and a list of attacks.
     * TODO(wyatt): every number is a first guess, by attack, tier and level.
     * Sizes, places and distances are in scene units (320 × 240), speeds in
     * units a second.
     *
     * Tiers and levels (Nov 25): each challenge tier (I to V) picks which
     * animals show up and at what level (Easy, 1, 2 or 3). In the attack
     * numbers below, the keys 1, 2 and 3 are Levels 1, 2 and 3 (what used to
     * be Tiers I to III), and "from" is the first level an attack or variant
     * shows up on. Easy (Bees and Squirrel Army only) has its own numbers.
     */
    dodge: {
      /**
       * By tier: the length, the chance the next attack overlaps the current
       * one, and the most attacks at once. Wyatt's call: no overlaps below
       * Tier V.
       */
      // TODO(wyatt): Tier V's overlapChance is spec 82's [0.5] (it was 0.6).
      tiers: {
        1: { lengthSec: 20, overlapChance: 0, maxAtOnce: 1 },
        2: { lengthSec: 25, overlapChance: 0, maxAtOnce: 1 },
        3: { lengthSec: 30, overlapChance: 0, maxAtOnce: 1 },
        4: { lengthSec: 30, overlapChance: 0, maxAtOnce: 1 },
        5: { lengthSec: 35, overlapChance: 0.5, maxAtOnce: 3 },
      } as Readonly<
        Record<MgTier, { lengthSec: number; overlapChance: number; maxAtOnce: number }>
      >,
      /** By level (0 is Easy): the attack speed, and the gap after the attacks end before the next one. */
      levels: {
        0: { speed: 0.85, gapSec: 1.0 },
        1: { speed: 1.0, gapSec: 0.8 },
        2: { speed: 1.2, gapSec: 0.6 },
        3: { speed: 1.4, gapSec: 0.5 },
      } as Readonly<Record<0 | 1 | 2 | 3, { speed: number; gapSec: number }>>,
      /**
       * Who shows up at each tier, and at what level (0 is Easy). The Woods
       * Monster comes from the night monster event, from Tier III.
       */
      roster: {
        1: { bees: 0, squirrels: 0, ants: 0, eagle: 0 },
        2: { bees: 1, squirrels: 1, bobcat: 1, bear: 1, ants: 1, eagle: 1 },
        3: {
          eagle: 2,
          bees: 2,
          squirrels: 2,
          bobcat: 2,
          bear: 2,
          swordBear: 2,
          ants: 2,
          gunBear: 2,
          stampede: 2,
          monster: 3,
        },
        4: {
          eagle: 3,
          bees: 3,
          squirrels: 3,
          bobcat: 3,
          bear: 3,
          swordBear: 3,
          ants: 3,
          gunBear: 3,
          stampede: 3,
          monster: 3,
        },
        5: {
          eagle: 3,
          bees: 3,
          squirrels: 3,
          bobcat: 3,
          bear: 3,
          swordBear: 3,
          ants: 3,
          gunBear: 3,
          stampede: 3,
          monster: 3,
        },
      } as Readonly<Record<MgTier, Readonly<Partial<Record<string, 0 | 1 | 2 | 3>>>>>,
      /**
       * How common each animal is when one is picked at random for a tier
       * (not the Woods Monster). Ants and Bear with a Gun (Nov 26):
       * TODO(wyatt): [25] at Tier II, then [20] each; at Tier I (Nov 26, second
       * round) bees [40], squirrels [30], ants [30]. The Eagle (Nov 26, third
       * round): [20] at every tier. The snow animals aren't picked at random.
       */
      weights: {
        1: { eagle: 20, bees: 40, squirrels: 30, ants: 30 },
        2: { eagle: 20, bees: 20, squirrels: 25, bobcat: 30, bear: 25, ants: 25 },
        3: {
          eagle: 20,
          bees: 5,
          squirrels: 10,
          bobcat: 25,
          bear: 25,
          swordBear: 20,
          stampede: 15,
          ants: 20,
          gunBear: 20,
        },
        4: {
          eagle: 20,
          bees: 5,
          squirrels: 10,
          bobcat: 20,
          bear: 25,
          swordBear: 20,
          stampede: 20,
          ants: 20,
          gunBear: 20,
        },
        5: {
          eagle: 20,
          bees: 5,
          squirrels: 10,
          bobcat: 20,
          bear: 25,
          swordBear: 20,
          stampede: 20,
          ants: 20,
          gunBear: 20,
        },
      } as Readonly<Record<MgTier, Readonly<Partial<Record<string, number>>>>>,
      /** An overlapping attack starts this far into the current one (from, to), by tier. */
      // TODO(wyatt): Tier V's [0.5, 1.1] is spec 82, section 4 (it was 0.3 to 0.8, as below it).
      overlapAfterSec: {
        1: [0.3, 0.8],
        2: [0.3, 0.8],
        3: [0.3, 0.8],
        4: [0.3, 0.8],
        5: [0.5, 1.1],
      } as Readonly<Record<MgTier, readonly [number, number]>>,
      /** The box keeps at least this far from both HUDs, so warnings fit outside it. */
      hudGap: 12,
      /** Lives per hiker; the active hiker switches this often; the colors blink this long first. */
      lives: 2,
      switchSec: 5,
      blinkSec: 1,
      /** After a hit, no more hits for this long. */
      safeSec: 1,
      /** Every attack is warned this long before it can hit (unless it says otherwise), never less than the minimum. */
      warnSec: 0.6,
      warnMinSec: 0.35,
      /**
       * Prepare SMOKE (24-challenges-reset.md, section 5): every warning
       * lasts this much longer (bees also lose 1 a wave). TODO(wyatt): [0.15 s].
       */
      smokeWarnSec: 0.15,
      /** The first attack comes this soon. */
      firstAttackSec: 0.8,
      /** The sprite's speed and its forgiving hitbox (radius). */
      moveSpeed: 80,
      hitRadius: 3,
      /** The box grows, shrinks or moves over this long. */
      boxEaseSec: 0.4,
      /** The touch joystick's knob goes this far from where the finger landed (screen px). */
      joystickPx: 24,
      /**
       * Each animal's box (width × height) and its middle on screen. The
       * boxes sit with their bottom at y 196 or 197, as in the mockups, 12
       * clear of the bottom HUD. "herd" is the Stampede's own box, for Herd
       * rush (my guess, from 9-stampede.png).
       */
      animals: {
        bees: { box: [120, 120], at: [160, 137] },
        bear: { box: [140, 110], at: [160, 141] },
        swordBear: { box: [180, 80], at: [160, 146] },
        bobcat: { box: [150, 110], at: [160, 141] },
        squirrels: { box: [130, 120], at: [160, 136] },
        herd: { box: [160, 100], at: [160, 146] },
        monster: { box: [170, 110], at: [160, 141] },
        /** Nov 26. TODO(wyatt): boxes [160 × 110] and [150 × 120]. */
        gunBear: { box: [160, 110], at: [160, 142] },
        ants: { box: [150, 120], at: [160, 136] },
        /** Nov 26, third round (my guesses): the Eagle's three versions, the Snow Leopard and the Snowgirl. */
        eagle: { box: [150, 110], at: [160, 141] },
        toupeeEagle: { box: [150, 110], at: [160, 141] },
        freeagle: { box: [160, 105], at: [160, 144] },
        snowLeopard: { box: [160, 110], at: [160, 141] },
        snowgirl: { box: [150, 110], at: [160, 141] },
      } as Readonly<
        Record<
          | 'bees'
          | 'bear'
          | 'swordBear'
          | 'bobcat'
          | 'squirrels'
          | 'herd'
          | 'monster'
          | 'gunBear'
          | 'ants'
          | 'eagle'
          | 'toupeeEagle'
          | 'freeagle'
          | 'snowLeopard'
          | 'snowgirl',
          { box: readonly [number, number]; at: readonly [number, number] }
        >
      >,
      /**
       * The first level each attack shows up on (1 when not listed). The
       * more attacks are in attacks/moreAttacks.ts. The bees' patterns go by
       * `bees.levels` instead.
       */
      unlocks: {
        shout: 2,
        hug: 2,
        honey: 3,
        xSlash: 3,
        thrown: 3,
        dash: 2,
        landingSwipe: 3,
        scurry: 2,
        darkness: 3,
        snipe: 2,
        ricochet: 2,
        quickDraw: 3,
        fireAnts: 2,
        antHill: 2,
        crumbRush: 3,
        wingGust: 2,
        oilBarrels: 2,
        avalanche: 3,
      } as Readonly<Partial<Record<string, 1 | 2 | 3>>>,
      /**
       * Wild Predator Stampede: this much longer than the tier's length by
       * default, and no animal more than this many times in a row. Every
       * attack plays at the Stampede's level (never Easy); overlaps follow
       * the tier above.
       */
      stampede: { extraSec: 10, maxSameAnimal: 2 },
      /**
       * The Woods Monster (boss, Nov 25): always Level 3, his attacks this
       * fast by tier (I to V; 82, section 1.6). At Tier V he overlaps attacks
       * and gets his boss boost: these overlap-chance points and one more
       * attack at once. He lasts this long by default. His second half always
       * comes, shrinking the box to this over this long.
       */
      // TODO(wyatt): speedByTier and the boost's overlapChance [0.15] are spec 82's bracketed numbers.
      monster: {
        lengthSec: 40,
        speedByTier: [1, 1, 1.1, 1.1, 1.2] as const,
        boost: { overlapChance: 0.15, maxAtOnce: 1 },
        shrunk: [140, 90] as const,
        shrinkSec: 1,
      },
      bees: {
        radius: 2.5,
        speed: 80,
        /** The two frames swap this often. */
        frameSec: 0.1,
        /**
         * The patterns at each level (0 is Easy), Nov 25: bees are the Tier I
         * animal, so they start easiest. Full rows only at Level 3.
         */
        levels: {
          0: ['single', 'pairs'],
          1: ['single', 'lane'],
          2: ['lane', 'cross', 'zigzag'],
          3: ['lane', 'cross', 'diagonal', 'aimed'],
        } as Readonly<Record<0 | 1 | 2 | 3, readonly string[]>>,
        /**
         * One at a time: this many bees from random edge points, each aimed at
         * the sprite as it launches, this far apart (Easy, Level 1). On Easy
         * they fly this fast; at Level 1, at the bees' speed (my reading).
         */
        single: { bees: [6, 8] as const, everySec: { 0: 0.8, 1: 0.6 }, easySpeed: 55 },
        /** Pairs (Easy): two bees from one side in lanes this far apart (a share of the side, my guess), this far apart in time. */
        pairs: { apart: 0.5, everySec: 0.6 },
        /**
         * Lane: this many bees with one gap lane, each starting up to this
         * much later than the first, by level (Level 3: a full row, all at
         * once). Cross: this many per lane, staggered as Lane (Level 2) or in
         * full rows (Level 3).
         */
        lane: {
          1: { bees: [3, 4], staggerSec: 0.6 },
          2: { bees: [4, 6], staggerSec: 0.45 },
          3: { bees: [4, 6], staggerSec: 0 },
        } as Readonly<Record<1 | 2 | 3, { bees: readonly [number, number]; staggerSec: number }>>,
        cross: [3, 4] as const,
        /** Diagonal: this many bees, this far apart, starting this far apart in time. */
        diagonal: { bees: 5, spacing: 20, staggerSec: 0.12 },
        /** Zigzag: this many bees, swinging this far, this many times a second. */
        zigzag: { bees: 2, amplitude: 28, perSec: 1.2 },
        /** Aimed swarm (Level 3): this many bees at once from random edges, aimed at the sprite. */
        aimed: { bees: 4 },
      },
      /**
       * Bear with a Sword. Its shrinking box on Tier III: the box sometimes
       * shrinks to this for this many of the bear's attacks (any of them,
       * Nov 26). The sword is this long from its hilt, and its blade this
       * thick. (The Sword sweep was removed Nov 26: Sword Volley replaces it.)
       */
      sword: {
        shrunk: [140, 70] as const,
        shrinkFrom: 3,
        shrinkChance: 0.3,
        shrinkSwings: 3,
        blade: 116,
        bladeHalfWidth: 2,
      },
      /**
       * Sword Volley (22-minigame-revisions.md, section 5): this many swords
       * by level, each on the box's edge at least this far from the others
       * and from a corner, its tip this far in. They appear this long apart,
       * warn this long after the last, then fly in order this long apart at
       * this speed; each hits as a segment this long and half this wide.
       * TODO(wyatt): every number is a first guess.
       */
      volley: {
        swords: { 1: 3, 2: 4, 3: 5 } as Readonly<Record<1 | 2 | 3, number>>,
        apart: 24,
        corner: 16,
        tipIn: 10,
        appearSec: 0.15,
        warnSec: 0.6,
        flyGapSec: 0.35,
        speed: 260,
        length: 24,
        half: 2,
      },
      /**
       * Claws (Bear, Bear with a Sword, Bobcat): always curved. Each row of
       * claws (this many by tier, this far apart) swings around a pivot this
       * far outside a corner, over this much of a turn, aimed at a point up to
       * this share of the box from its middle (my guesses). One attack sends
       * this many rows by tier, this long apart. Each claw hits as a segment
       * this long and thick.
       */
      claws: {
        count: { 1: 3, 2: 4, 3: 4 } as Readonly<Record<1 | 2 | 3, number>>,
        rows: { 1: 2, 2: 3, 3: 4 } as Readonly<Record<1 | 2 | 3, number>>,
        rowGapSec: 0.25,
        spacing: 9,
        speed: 90,
        length: 14,
        thickness: 1,
        pivotOut: 24,
        sweepDeg: 100,
        aimSpread: 0.2,
        /** Bobcat claws: this much faster, with this warning. */
        bobcat: { speed: 1.5, warnSec: 0.5 },
        /** Bear with a Sword: the chance a claw row comes in on top of a sword attack, by tier. */
        withSword: { 1: 0.4, 2: 0.6, 3: 0.8 } as Readonly<Record<1 | 2 | 3, number>>,
        /** Landing swipe: the row curves on this radius from the landing spot (my guess). */
        landingRadius: 60,
      },
      /**
       * Bite (Bear): jaws open around a zone this big for this long, then snap
       * shut this fast. Tier III: two bites in a row.
       */
      bite: {
        zone: [40, 26] as const,
        openSec: 0.7,
        snapSec: 0.12,
        doubleFrom: 3,
        closedSec: 0.25,
      },
      /**
       * Sword jab (Bear with a Sword): a lane this wide shows this long, then the
       * blade thrusts to the far wall this fast, stays, and pulls back (my
       * guess). Tier II: two in a row, and diagonal lanes. Tier III: also a fan
       * of this many, this far apart (my guess).
       */
      jab: {
        laneWidth: 5,
        warnSec: 0.5,
        thrustSec: 0.12,
        holdSec: 0.15,
        pullSec: 0.15,
        pairFrom: 2,
        diagonalFrom: 2,
        diagonalDeg: [25, 40] as const,
        fanFrom: 3,
        fanCount: 3,
        fanSpreadDeg: 18,
      },
      /**
       * Poke-up slide (Bear with a Sword): the sword slides just outside a wall
       * at this speed (my guess); every this far along it stabs in this deep
       * (part of the box's depth) for this long; each stab spot shows "!" this
       * long before. Tier II: from the top or the bottom. Tier III: both at once,
       * the top one's spots half a step along.
       */
      poke: {
        slideSpeed: 90,
        spacing: 28,
        depth: 0.45,
        stabSec: 0.25,
        markSec: 0.4,
        topFrom: 2,
        bothFrom: 3,
      },
      /**
       * Wave (Bear with a Sword): the sword slides along a wall at this speed,
       * the blade dipping in and out from 0 to this much of the box's depth,
       * one dip every this many units (my guess, from mockup 11). Its path
       * shows this far ahead in time. Tier II: either wall. Tier III: both at
       * once, half a wave out of step.
       */
      wave: {
        speed: 80,
        depth: 0.45,
        wavelength: 90,
        aheadSec: 0.6,
        eitherFrom: 2,
        bothFrom: 3,
      },
      /**
       * Pounce (Bobcat): a shadow this big grows over this long, then it lands.
       * Tier II: aimed at the sprite, two in a row. Tier III: also a feint, the
       * real shadow showing this long before landing. The dust and the
       * bobcat stay this long after landing (my guess).
       */
      pounce: {
        shadow: [60, 40] as const,
        growSec: 0.7,
        aimedFrom: 2,
        twoFrom: 2,
        feintFrom: 3,
        feintRealSec: 0.4,
        dustSec: 0.3,
      },
      /**
       * Stalk (Bobcat): it comes in at an edge and hops at the sprite this many
       * times by tier. Each hop's aim line and landing show this long first
       * (shorter on faster tiers, never under the minimum), the hop takes this
       * long, then it crouches. It hits as a circle this big during each hop.
       * After the last landing it leaves through the nearest wall in this
       * long (my guess).
       */
      stalk: {
        hops: { 1: 3, 2: 4, 3: 4 } as Readonly<Record<1 | 2 | 3, number>>,
        aimSec: 0.45,
        hopSec: 0.25,
        crouchSec: 0.35,
        radius: 7,
        leaveSec: 0.3,
      },
      /**
       * Rolling acorns (Squirrel Army): a squirrel pops up at the edge with a
       * warning, then throws an acorn at this speed, at least this far from the
       * wall's line. Each bounce cracks it; it breaks on this bounce into
       * crumbs that fade over this long. This many at once, by tier.
       */
      acorns: {
        speed: 70,
        minAngleDeg: 25,
        breakOn: 3,
        radius: 3,
        crumbsSec: 0.3,
        count: { 1: 2, 2: 3, 3: 4 } as Readonly<Record<1 | 2 | 3, number>>,
        /** Easy (Nov 25): one acorn at a time, this fast, breaking on this bounce. */
        easy: { count: 1, speed: 55, breakOn: 2 },
      },
      /**
       * Acorn bombs (Squirrel Army): lobbed over the top edge (this high, my
       * guess) to a spot marked this long before; they sit, or roll at this
       * speed from Tier II; the fuse burns this long; the blast reaches this far
       * for this long. This many at once, by tier.
       */
      bombs: {
        markSec: 0.6,
        lobHeight: 30,
        rollSpeed: 15,
        rollFrom: 2,
        fuseSec: 1.6,
        radius: 26,
        blastSec: 0.2,
        count: { 1: [1, 1], 2: [2, 2], 3: [2, 3] } as Readonly<
          Record<1 | 2 | 3, readonly [number, number]>
        >,
        /** Easy (Nov 25): one bomb, sitting still, with a longer fuse and a smaller blast. */
        easy: { count: 1, fuseSec: 2.2, radius: 20 },
      },
      /**
       * Shrapnel (Tier III): from a bomb's blast and from a breaking acorn, in
       * straight lines at this speed (the acorns' speed is my guess: the same),
       * gone at the walls.
       */
      shrapnel: { from: 3, bombPieces: 8, acornPieces: 4, speed: 100, radius: 1.5 },

      // The more attacks for the Bear, Bobcat, Squirrel Army and Stampede (attacks/moreAttacks.ts).
      /**
       * Shout (it was Roar): a burst of small arc waves, each this wide, this
       * far apart in time, spreading at this speed, from the bear's mouth this
       * far above the box (my guess). Tier III: sometimes a second shout this
       * far to one side right after (my guesses).
       */
      shout: {
        waves: [3, 4] as const,
        spreadDeg: 40,
        everySec: 0.2,
        speed: 60,
        thickness: 2,
        mouthAbove: 22,
        twoFrom: 3,
        twoChance: 0.5,
        twoAngleDeg: 20,
      },
      /** Bear hug (a changer): the side walls squeeze in to this much of the width, hold, and go back. */
      hug: { width: 0.55, squeezeSec: 0.5, holdSec: 3 },
      /** Honey drips: drops in this many columns, falling this fast (my guess), leaving sticky puddles that slow the sprite. */
      honey: {
        columns: [2, 3] as const,
        speed: 70,
        radius: 3,
        staggerSec: 0.25,
        puddle: [30, 10] as const,
        puddleSec: 3,
        slow: 0.5,
      },
      /** X slash: two diagonal slashes this far apart in time, each showing this long (my guess). */
      xSlash: { gapSec: 0.3, showSec: 0.15, thickness: 3 },
      /**
       * Thrown sword: spins across and back on a lower line, this many turns
       * a second. Its length is from mockup 11; its speed and lines are my
       * guesses.
       */
      thrown: {
        speed: 140,
        spinPerSec: 2,
        length: 30,
        thickness: 3,
        lines: [0.3, 0.75] as const,
      },
      /**
       * Zigzag dash: the bobcat dashes along a zigzag with this sharp a turn
       * and legs this long, slanted this much from straight across (my
       * guess) so it comes back on a new line when it bounces off a wall,
       * for this many passes by tier. The first pass shows this long before,
       * each next pass this long before its bounce.
       */
      dash: {
        warnSec: 0.7,
        nextWarnSec: 0.4,
        speed: 160,
        radius: 8,
        turnDeg: 70,
        leg: 18,
        slantDeg: [20, 40] as const,
        passes: { 1: 2, 2: 2, 3: 3 } as Readonly<Record<1 | 2 | 3, number>>,
      },
      /** Pinecone rain: this many columns, falling (gravity, one bounce), then rolling off (my guesses). */
      pinecones: {
        columns: [3, 5] as const,
        /** Easy (Nov 25): fewer columns. */
        easyColumns: [2, 3] as const,
        radius: 4,
        gravity: 260,
        bounce: 0.45,
        rollSpeed: 60,
        staggerSec: 0.15,
      },
      /**
       * Wall scurry: a line of squirrels runs around the box just inside the
       * walls (spacing and size: my guesses). Each flicks a nut at the sprite
       * this often by tier, blinking this long first; nuts fly this fast.
       */
      scurry: {
        squirrels: 4,
        speed: 110,
        spacing: 14,
        inset: 6,
        radius: 4,
        nuts: {
          everySec: { 1: 1.2, 2: 1.2, 3: 0.9 } as Readonly<Record<1 | 2 | 3, number>>,
          blinkSec: 0.35,
          speed: 90,
          radius: 2,
        },
      },
      /** Herd rush: a wall of moose with this many gaps by tier (speed and lanes: my guesses). */
      herd: {
        speed: 110,
        gaps: { 1: 2, 2: 2, 3: 1 } as Readonly<Record<1 | 2 | 3, number>>,
        lane: 20,
        hitInset: 3,
      },

      // The Woods Monster's attacks (attacks/monster.ts).
      /**
       * Fire (76-daily-paths-geocache-and-gallery.md, section 9.1): the box
       * split into this many columns (Tiers I–II, then III–V), each flame
       * filling this much of its column and reaching the far wall, full width
       * for this share of its length, then narrowing to its tip. Two waves,
       * from the ceiling and then from the floor (82, section 1.5), the second
       * rising this long after the first has sunk by tier (I to V); this many
       * columns never burn by tier, and one is always within this reach of the
       * sprite. Rise, flicker and sink as before. From Tier III two more waves
       * come from the walls, left then right, in this many rows by tier (84,
       * section 5.2), by the same rules.
       */
      // TODO(wyatt): the columns, width, fullFor, safe and reachToSafe are spec 76's bracketed numbers, waveGapSec spec 82's, rows spec 84's.
      fire: {
        columns: { low: [10, 12] as const, high: [12, 14] as const },
        rows: { 3: [7, 8], 4: [8, 9], 5: [8, 9] } as Readonly<
          Partial<Record<MgTier, readonly [number, number]>>
        >,
        width: 0.85,
        fullFor: 0.75,
        safe: [3, 2, 2, 1, 1] as const,
        waveGapSec: [0.45, 0.4, 0.35, 0.3, 0.25] as const,
        reachToSafe: 70,
        /** The demo bot won't cross a column that rises this soon. */
        botSoonSec: 0.8,
        riseSec: 0.2,
        flickerSec: 1.2,
        sinkSec: 0.2,
        frameSec: 0.12,
      },
      /**
       * Grasping hands: a chain of this many by tier (I to V), this far apart
       * in time, each where the sprite is when its crack shows this long
       * before; they grab this long. They rise this fast (my guess).
       */
      // TODO(wyatt): the hands', wisps' and rune beams' counts by tier are spec 82, section 1.6.
      hands: {
        count: [
          [4, 6],
          [4, 6],
          [5, 7],
          [5, 7],
          [5, 8],
        ] as readonly (readonly [number, number])[],
        everySec: 0.35,
        crackSec: 0.4,
        grabSec: 0.3,
        riseSec: 0.1,
      },
      /**
       * Candle wisps: this many from the cultists' candles by tier (I to V),
       * this far apart in time (my guess), drifting at this speed and turning
       * at most this fast (my guess), gone after this long. Hit radius: my
       * guess. From this tier two more cultists stand by the box's bottom, so
       * the wisps come from four candles (82, section 1.7), and from this one
       * two more by its middle: six (84, section 5.1).
       */
      wisps: {
        count: [
          [3, 5],
          [3, 5],
          [4, 6],
          [5, 8],
          [6, 9],
        ] as readonly (readonly [number, number])[],
        fourFrom: 4,
        sixFrom: 5,
        everySec: 0.3,
        speed: 35,
        turnDegPerSec: 90,
        radius: 3,
        lifeSec: 3,
      },
      /**
       * Rune beams: this many lines by tier (I to V) flash for the warning,
       * then burn this long, this thick (my guess). Level 3: sometimes a
       * 5-line star.
       */
      runes: {
        lines: [
          [2, 3],
          [2, 3],
          [3, 3],
          [3, 3],
          [3, 4],
        ] as readonly (readonly [number, number])[],
        burnSec: 0.4,
        thickness: 4,
        starFrom: 3,
        starChance: 0.5,
      },
      /**
       * Rune circles (76, section 9.2): runes draw a ring this big by tier
       * (I to V) over this long; when it closes it takes a color by the
       * tier's weights. From Tier III it makes this many at once, at least
       * `apart` units apart edge to edge. Purple stays and grows, slowing
       * the sprite inside and pulling it in (this fast inside, and this fast
       * from anywhere from its tier up); red hurts inside; yellow throws
       * rings of stars (this big: my guess) and speeds up a sprite that
       * steps in; orange draws rings of stars in, from this many times its
       * radius (inside the box), each glowing this long where it starts (my
       * guess); blue waits, shows a "!", then fire comes in from the walls
       * and only its inside is safe. The ritual's weight in the pool by tier.
       * A closed circle shows its sign up to this tier, this see-through;
       * purple's makes a quarter turn this often (82, section 1.4).
       */
      // TODO(wyatt): every ritual number but drawSec and runes is spec 76's or 82's bracketed guess; starRadius and showSec are mine.
      ritual: {
        radius: [20, 22, 24, 26, 28] as const,
        drawSec: 1.2,
        runes: 6,
        colors: {
          1: { purple: 1 },
          2: { purple: 60, red: 40 },
          3: { purple: 30, red: 20, blue: 20, yellow: 15, orange: 15 },
          4: { purple: 30, red: 20, blue: 20, yellow: 15, orange: 15 },
          5: { purple: 30, red: 20, blue: 20, yellow: 15, orange: 15 },
        } as Readonly<
          Record<
            1 | 2 | 3 | 4 | 5,
            Partial<Record<'purple' | 'red' | 'yellow' | 'orange' | 'blue', number>>
          >
        >,
        count: { 3: [1, 2], 4: [1, 2], 5: [2, 3] } as Readonly<
          Partial<Record<1 | 2 | 3 | 4 | 5, readonly [number, number]>>
        >,
        purple: { sec: 4, grow: 1.5, slow: 0.5, pull: 30, pullFar: 12, pullFarFrom: 2 },
        red: { sec: 3 },
        yellow: {
          sec: 4,
          everySec: 0.6,
          stars: 6,
          turnDeg: 20,
          speed: 60,
          boost: 0.4,
          boostSec: 2,
          starRadius: 2,
        },
        orange: {
          sec: 4,
          everySec: 0.7,
          stars: 6,
          turnDeg: 20,
          speed: 55,
          from: 3,
          showSec: 0.25,
        },
        sign: { upToTier: 4, opacity: 0.8, turnSec: 0.5 },
        /** How much the demo bot minds standing in a purple circle, or in an orange one's middle. */
        botAvoid: 0.6,
        blue: { sec: [2, 4] as const, warnSec: 1, inSec: 0.4, burnSec: 0.6 },
        apart: 8,
        poolWeight: [1, 1, 1.5, 2, 2.5] as const,
        /** How see-through a closed circle's fill is. */
        fill: 0.35,
      },
      /**
       * Glare (was The Eye): his eyes flash red this long, then a beam from
       * each eye, this wide at the floor, sweeps across the box (the two in
       * opposite directions) over this long. Staying in one this long is a hit.
       */
      glare: { warnSec: 0.6, floorWidth: 28, sweepSec: 2.4, holdSec: 0.3 },
      /**
       * Long arms (Wyatt's idea): this many thrusts, alternating arms. Each
       * winds up this long (aiming at the sprite), thrusts this fast, grabs
       * this long and pulls back this fast. The arms are this thick and the
       * hand hits as a circle this big. Wound up, the elbow sits this far out
       * and up from the shoulder, and the hand hangs this far from it (my
       * guesses, from mockup 18).
       */
      arms: {
        thrusts: 4,
        windSec: 0.7,
        thrustSec: 0.2,
        grabSec: 0.3,
        pullSec: 0.4,
        thickness: 4,
        handRadius: 6,
        elbowOut: [38, 23] as const,
        hang: 12,
      },
      /**
       * The portraits above the box (section 3; Solid + red only): the bottom
       * sits this far above the box's top at the start; if the top would go
       * above this line, the box moves down instead. They blink every so
       * often (from, to) for this long. The flying ones float up and down
       * this far each way, once every this long; the others swap to their
       * `-bob` frame and back every this long (the old pixel idle bob).
       */
      portraits: {
        gap: 6,
        minTop: 24,
        blinkEverySec: [3, 5] as const,
        blinkSec: 0.15,
        float: {
          bees: { units: 2, sec: 0.8 },
          monster: { units: 3, sec: 1.6 },
        } as Readonly<Partial<Record<string, { units: number; sec: number }>>>,
        bobSec: 0.4,
      },
      /**
       * Ice physics (23-minigames-final.md, section 9.4): on ice, input
       * speeds the sprite up at this rate (units/s²) to the normal top
       * speed; with no input it slides, its speed shrinking by this much a
       * second (speed × e^(−this × dt)). GRIP (Prepare) multiplies the
       * friction by this. TODO(wyatt): [240], [1.2], [2].
       */
      ice: { accel: 240, friction: 1.2, grip: 2 },
      /**
       * The hot floor in the Lava Lands (48-hikers-games-and-gallery.md,
       * section 6.2): the sprite never stops. It keeps going at a steady pace
       * (`speed` × the normal speed) the way last pressed and bounces off the
       * walls; turning (by more than `turnDeg`) gives a burst of ×`burst` for
       * `burstSec`. A press counts as new when it points `pressDeg` away from
       * the last (so holding a key into a wall doesn't undo the bounce).
       * TODO(wyatt): ×[1.5] and [0.25 s] are the spec's; the pace (the normal
       * speed), 30° and 10° are Claude's guesses.
       */
      hot: { speed: 1, burst: 1.5, burstSec: 0.25, turnDeg: 30, pressDeg: 10 },
      /**
       * Fire walls in the Nightmare Lands (56-custom-black-diamond-and-shop.md,
       * section 10.3): touching a wall while not safe costs `hearts`, and the
       * sprite is pushed `pushPx` back in; the bot keeps `botClearPx` clear.
       * The look: flames up to `flameDepth` art pixels deep, redrawn every
       * `flickerSec`, and a glow `glowDepth` art pixels into the box.
       * TODO(wyatt): [1] heart, [12] px, [16] px, [7], [0.11] s and [9].
       */
      fireWalls: {
        hearts: 1,
        pushPx: 12,
        botClearPx: 16,
        flameDepth: 7,
        flickerSec: 0.11,
        glowDepth: 9,
      },
      /**
       * The sand floor in the Painted Hills and the High Desert
       * (52-gallery-dodge-biome-games-and-muffin.md, section 2). The box is a
       * `grid` × `grid` grid, kept as fractions of the box so the patches
       * stretch with it. At the start `cells` of them by tier become sand
       * (never where the sprite starts, never a whole row or column). On sand
       * (the sprite's middle decides) the sprite moves at × `speed`; ice wins.
       * TODO(wyatt): [6, 7, 8, 9, 10] and ×[0.45] are the spec's; 6 × 6 is Claude's call.
       *
       * Clumps (53-dec-7-fixes-games-and-dodge-weather.md, section 8): the
       * sand starts as `seeds` cells by tier, then each next cell is a free
       * neighbour of a sand cell `grow` of the time (else a new seed), until
       * the tier's count. Drawn as one smooth shape: a corner is rounded by
       * `round` of a cell wherever both neighbours on that corner aren't sand.
       * TODO(wyatt): seeds [2] ([3] at Tiers IV–V), grow [75] %, round [45] %.
       *
       * Claude's first guesses, TODO(wyatt): while it moves on sand, `puffs`
       * small puffs trail the sprite, each growing from `puffSize[0]` to
       * `puffSize[1]` units and fading as it drifts from `puffDrift[0]` to
       * `puffDrift[1]` units behind over `puffSec` (still ones under reduced
       * motion); the demo bot counts a spot on sand as `botAvoid` more
       * danger (one hit shape touching a spot counts 1), and on its way a
       * sand cell costs it ×`botPath` a clear one, so it goes around sand
       * unless the way around is much longer.
       */
      sand: {
        grid: 6,
        cells: { 1: 6, 2: 7, 3: 8, 4: 9, 5: 10 } as Readonly<Record<MgTier, number>>,
        speed: 0.45,
        puffs: 3,
        puffSec: 0.36,
        puffSize: [1.5, 3.5] as const,
        puffDrift: [4, 12] as const,
        botAvoid: 0.35,
        botPath: 4,
        seeds: { 1: 2, 2: 2, 3: 2, 4: 3, 5: 3 } as Readonly<Record<MgTier, number>>,
        grow: 0.75,
        round: 0.45,
      },
      /**
       * Dodge's weather (53-dec-7-fixes-games-and-dodge-weather.md, section 9):
       * in a run, the day's weather; in the Gallery, MORE SETTINGS' Weather.
       *
       * - **Rain** (9.1): ice physics, but the sprite keeps only `slide` of
       *   ice's slide (it speeds up and stops 1 ÷ `slide` as fast). The look:
       *   a faint diagonal sheen, `puddles` puddles `puddleW` units wide
       *   (`puddleTall` as tall as wide, their middles within `puddleIn` of
       *   the box), and the slide marks.
       * - **Wind** (9.2): a gust pushes the sprite `push` units/s by tier, for
       *   `gustSec` seconds, from one of 8 directions; then `calmSec` of calm,
       *   the last `warnSec` of it with the next direction's arrow blinking
       *   (`blinkPerSec`). A gust pushes at most `pushMost` of the sprite's
       *   top speed, so it can always walk upwind (on sand, 80 × 0.45 = 36
       *   units/s would otherwise stand still against Tier V's 36). A game starts calm. While it blows, `streaks`
       *   faint streaks `streakLen` units long drift across the floor at
       *   `streakSpeed` units/s. The demo bot leans into it, steering against
       *   `botLean` of the push.
       * - **Snow** (9.3): `ice` and `snow` cells by tier, in clumps like the
       *   sand's; on snow the sprite moves at × `speed`.
       * - **Heat wave** (9.4): the sprite moves at × `speed`, with a sweat drop
       *   every `sweatEverySec` for `sweatSec`. A sun spot (radius `spotR`,
       *   drawn at `spotOpacity` with its glow at `glowOpacity`, per
       *   54-difficulty-storm-and-food.md, section 8)
       *   appears every `spotEverySec` seconds (the first at that time too),
       *   at most `spotMost` at a time, each for `spotSec`, fading in and out
       *   over `spotFadeSec`, never within `spotGap` units of the sprite.
       *   Touching one gives × `boost` speed for `boostSec`. The demo bot
       *   counts a spot as `botWant` less danger.
       *
       * TODO(wyatt): the spec's numbers: rain [40] %; wind [3–5] s, [1.5] s
       * calm, [24] to [36] units/s, [0.5] s warning; snow ice [3, 3, 4, 5, 6]
       * and snow [4, 5, 6, 7, 8] cells, ×[0.55]; heat ×[0.85], a spot every
       * [4] s, at most [2], lasting [5] s, ×[1.4] for [3] s; spots [16] across
       * (`spotR` 8), at [45] % opacity, the glow at [30] % (54, section 8). Claude's guesses:
       * the in-between pushes, `pushMost` [0.6], the puddles, the blink, the streaks, the sweat,
       * the spots' size, fade and gap, and the bot's numbers.
       */
      weather: {
        rain: {
          slide: 0.4,
          puddles: 4,
          puddleW: [20, 40] as const,
          puddleTall: 0.4,
          puddleIn: [0.15, 0.85] as const,
        },
        wind: {
          gustSec: [3, 5] as const,
          calmSec: 1.5,
          warnSec: 0.5,
          push: { 1: 24, 2: 27, 3: 30, 4: 33, 5: 36 } as Readonly<Record<MgTier, number>>,
          pushMost: 0.6,
          blinkPerSec: 4,
          streaks: 10,
          streakLen: [12, 30] as const,
          streakSpeed: 70,
          botLean: 1,
        },
        snow: {
          ice: { 1: 3, 2: 3, 3: 4, 4: 5, 5: 6 } as Readonly<Record<MgTier, number>>,
          snow: { 1: 4, 2: 5, 3: 6, 4: 7, 5: 8 } as Readonly<Record<MgTier, number>>,
          speed: 0.55,
        },
        heat: {
          speed: 0.85,
          sweatEverySec: 3,
          sweatSec: 0.7,
          spotEverySec: 4,
          spotMost: 2,
          spotSec: 5,
          spotFadeSec: 0.6,
          spotR: 8,
          spotOpacity: 0.45,
          glowOpacity: 0.3,
          spotGap: 30,
          boost: 1.4,
          boostSec: 3,
          botWant: 0.4,
        },
      },
      /**
       * Arrows on attacks that move across the box (26-fixes-and-wyatt-trees.md,
       * section 3.1): they blink this many times a second during the warning
       * and fade over this long once the attack starts moving. Comb-Over shows
       * this many in front of its wall; the others this many along their path.
       * TODO(wyatt): [4] a second, [4] arrows; the fade and the others' count are my guesses.
       */
      arrows: { blinkPerSec: 4, fadeSec: 0.2, comb: 4, along: 3 },
      /**
       * The Eagle (section 9.1): his version by level (Easy: Eagle; Level 1:
       * Toupeeagle; Levels 2 and 3: Freeagle). At Easy he only swoops and
       * drops feathers. Swoop: "!" and the dotted path this long, then he
       * flies it this fast, hitting within this radius; this many in a row by
       * level (the last aimed at the sprite from Level 2), this far apart
       * (my guess). Feather Fall: this many by level, falling this fast,
       * swaying this far every this long (hitting within this radius, and
       * coming in over this long: my guesses). Talon Drop: a shadow follows
       * the sprite this long, then the talons strike this long after,
       * within this radius (shown this long: my guess). Wing Gust: feathers
       * stream this long, then the sprite is pushed this fast for this long.
       * Hair Toss: this many curly hairs by level, this fast, curving this
       * much (and hitting within this radius: my guesses). Comb-Over: a wall
       * of hair with one gap this wide sweeps across (this thick, this fast,
       * after this warning: my guesses). Oil Barrels: this many by level,
       * landing on a shadow this long, a fuse this long, bursting within
       * this radius (shown this long: my guess); each leaves a puddle this
       * big for this long, where the sprite slides.
       * TODO(wyatt): every number from the design's [brackets]; the rest are my guesses.
       */
      eagle: {
        easy: ['swoop', 'featherFall'] as readonly string[],
        swoop: {
          warnSec: 0.8,
          speed: 220,
          radius: 7,
          count: { 0: 1, 1: 2, 2: 3, 3: 3 } as Readonly<Record<0 | 1 | 2 | 3, number>>,
          apartSec: 0.7,
        },
        feather: {
          count: { 0: 6, 1: 8, 2: 10, 3: 12 } as Readonly<Record<0 | 1 | 2 | 3, number>>,
          speed: 30,
          sway: 12,
          swaySec: 1.2,
          radius: 3,
          spreadSec: 2,
        },
        talon: { followSec: 1, strikeSec: 0.4, radius: 12, showSec: 0.2 },
        gust: { warnSec: 0.4, push: 40, sec: 1.2 },
        hair: {
          count: { 1: 3, 2: 4, 3: 5 } as Readonly<Record<1 | 2 | 3, number>>,
          speed: 110,
          curve: 40,
          radius: 3,
          apartSec: 0.3,
        },
        comb: { gap: 20, thick: 8, speed: 70, warnSec: 0.8 },
        oil: {
          barrels: { 1: 2, 2: 2, 3: 3 } as Readonly<Record<1 | 2 | 3, number>>,
          landSec: 0.6,
          fuseSec: 1.4,
          burst: 18,
          burstShowSec: 0.2,
          puddle: 20,
          puddleSec: 6,
        },
      },
      /**
       * The snow animals (sections 9.2 and 9.3): only from their snow
       * challenges and the testing tab; Level 2 at Tier III and Level 3 at
       * Tiers IV and V (their lowest, 2, when tested at Tiers I and II). The
       * whole box is ice.
       * Pounce: a red dotted line to where the sprite is, then a leap this
       * long after at this speed, hitting within this radius; at Level 3
       * sometimes a second (this often: my guess). Prowl: he pads round the
       * box for this long (my guess) at this speed (my guess), then pounces
       * with this shorter warning. Tail Sweep: a band this wide (my guess) is
       * warned this long, then the tail sweeps it over this long (my guess).
       * Snow Kick: this many pellets in a cone this wide, this fast, hitting
       * within this radius (after this warning: my guesses). Snowballs: this
       * many by level, each landing on a shadow that grows this long, hitting
       * within this radius as it lands, then bursting into this many chunks
       * that slide out this fast for this long (my guesses). Icicles: this
       * many glint along the top this long, then drop this far apart at this
       * speed (my guesses). Antler Charge: a stripe this wide is warned this
       * long, then she charges through it this fast (my guesses). Shake Off:
       * a ring of this many flakes from the middle, then a second turned half
       * a gap this long after, this fast (my guesses). Avalanche (Level 3):
       * snow falls in columns about this wide, with one gap this wide whose
       * middle is at most this far from the sprite (never over it), after
       * this warning, this fast, in a band this tall (Nov 26 evening,
       * 26-fixes-and-wyatt-trees.md section 3.2: [38], [60] and [1.1 s]; the
       * near gap and the longer warning were Claude's call).
       * TODO(wyatt): every number from the design's [brackets]; the rest are my guesses.
       */
      snow: {
        levels: { 1: 2, 2: 2, 3: 2, 4: 3, 5: 3 } as Readonly<Record<MgTier, 2 | 3>>,
        pounce: { warnSec: 0.7, speed: 260, radius: 8, doubleChance: 0.35 },
        prowl: { sec: 1.6, speed: 90, warnSec: 0.5 },
        tail: { band: 24, warnSec: 0.8, sweepSec: 0.4 },
        kick: { count: [8, 12] as const, spreadDeg: 30, speed: 90, radius: 2.5, warnSec: 0.6 },
        snowballs: {
          count: { 1: 3, 2: 3, 3: 5 } as Readonly<Record<1 | 2 | 3, number>>,
          lobSec: 0.8,
          apartSec: 0.35,
          radius: 6,
          chunks: 4,
          chunkSpeed: 50,
          chunkRadius: 3,
          chunkSec: 1.6,
        },
        icicles: {
          count: [5, 8] as const,
          glintSec: 0.6,
          apartSec: 0.18,
          speed: 160,
          half: 2,
          length: 14,
        },
        charge: { band: 18, warnSec: 1, speed: 200, radius: 12 },
        shake: { flakes: 16, apartSec: 0.4, speed: 70, radius: 2, warnSec: 0.6 },
        avalanche: { column: 16, gap: 38, near: 60, warnSec: 1.1, speed: 120, band: 20 },
      },
      /** Darkness (Level 3, second half): the box goes dark for this long, but for a light this big around the sprite (my guess). */
      darkness: { sec: 4, light: 24 },
      /**
       * Holes and the Ant Hill are walls: the sprite's middle keeps this far
       * outside their circle. TODO(wyatt): my guess.
       */
      blockPad: 4,
      /**
       * Bear with a Gun (docs/design/21-minigames-dodge-camp.md, section 1).
       * By level where it says. TODO(wyatt): every number here is a first
       * guess from the design's [brackets]; the ones marked "my guess" are mine.
       */
      gun: {
        /**
         * Aimed Shot: the gun sits this far outside a wall (my guess); the aim
         * line tracks the sprite this long, then locks and blinks this long;
         * the shot's lane is this wide and crosses the box this fast, its
         * trail staying this long. This many shots in a row, this long apart;
         * at Level 3 every third is a double, two lanes this far apart.
         */
        aimed: {
          out: 4,
          trackSec: { 1: 0.5, 2: 0.4, 3: 0.32 } as Readonly<Record<1 | 2 | 3, number>>,
          lockSec: 0.2,
          laneWidth: 6,
          crossSec: 0.06,
          trailSec: 0.15,
          shots: { 1: 3, 2: 4, 3: 5 } as Readonly<Record<1 | 2 | 3, number>>,
          gapSec: 0.25,
          doubleFrom: 3,
          doubleEvery: 3,
          doubleApart: 14,
        },
        /**
         * Snipe (Level 2 and up): the crosshair follows the sprite at this
         * share of its top speed for this long, locks red this long, then
         * blasts a circle this big for this many hearts (the blast shows this
         * long: my guess). The hole it leaves is this big, stays this long and
         * fades over this long. At most this many holes, covering at most this
         * share of the box. Level 3: two snipes back to back.
         */
        snipe: {
          follow: {
            1: { share: 0.7, sec: 1.6 },
            2: { share: 0.7, sec: 1.6 },
            3: { share: 0.85, sec: 2.0 },
          } as Readonly<Record<1 | 2 | 3, { share: number; sec: number }>>,
          lockSec: 0.35,
          blastRadius: 14,
          blastSec: 0.15,
          damage: 2,
          holeRadius: 12,
          holeSec: { 1: 5, 2: 5, 3: 7 } as Readonly<Record<1 | 2 | 3, number>>,
          fadeSec: 2,
          maxHoles: 3,
          maxCover: 0.3,
          twiceFrom: 3,
        },
        /**
         * Bear Traps: this many traps, tossed this far apart in time (my
         * guess), each landing spot's shadow showing this long first. Open
         * this long (then fading this long: my guess); stepping on one costs
         * a heart and slows the sprite to this share for this long, and the
         * closed trap fades in this long. At most this many open; none lands
         * this near the sprite (spots are picked this far from it: my guess)
         * or on a hole. A trap hits as an ellipse this big (my guess), and
         * they land at least this far apart (my guess).
         */
        traps: {
          count: { 1: 2, 2: 3, 3: 4 } as Readonly<Record<1 | 2 | 3, number>>,
          tossGapSec: 0.15,
          shadowSec: 0.6,
          /** Nov 26, second round: a trap lands gray and harmless this much longer, then turns red. TODO(wyatt): [1 s]. */
          armSec: 1,
          openSec: { 1: 8, 2: 10, 3: 12 } as Readonly<Record<1 | 2 | 3, number>>,
          openFadeSec: 0.5,
          slow: 0.5,
          slowSec: 1.5,
          closedFadeSec: 1,
          maxOpen: 5,
          away: 16,
          pickAway: 28,
          hit: [7, 4] as const,
          apart: 22,
        },
        /**
         * Rapid Fire: the gun's warning ("!" and the cone) lasts this long;
         * then this many bullets fly out over this long, each within this many
         * degrees of the cone's middle, at this speed. A bullet hits as a
         * circle this big.
         */
        rapid: {
          warnSec: 0.6,
          bullets: { 1: 8, 2: 10, 3: 12 } as Readonly<Record<1 | 2 | 3, number>>,
          sec: 1.2,
          spreadDeg: 30,
          speed: { 1: 200, 2: 230, 3: 260 } as Readonly<Record<1 | 2 | 3, number>>,
          radius: 2,
        },
        /** Ricochet (Level 2 and up): one slow shot whose path shows this long first, bouncing this many times. */
        ricochet: {
          speed: 260,
          warnSec: 0.8,
          bounces: { 1: 3, 2: 4, 3: 5 } as Readonly<Record<1 | 2 | 3, number>>,
          radius: 2,
          /** Shots by tier (Nov 26, second round): [2] at Tier III, [3] at IV, [4] at V, [0.25 s] apart. */
          shots: { 1: 2, 2: 2, 3: 2, 4: 3, 5: 4 } as Readonly<Record<MgTier, number>>,
          gapSec: 0.25,
        },
        /**
         * Bullet Ring (Nov 26, second round), only from Tier IV: "!" over the
         * portrait and the muzzle flash at the top edge's middle this long,
         * then this many rings by tier, this long apart, each this many
         * pellets moving out at this speed, turned this many degrees from
         * the last. A pellet hits as a circle this big. TODO(wyatt).
         */
        bulletRing: {
          fromTier: 4,
          warnSec: 0.6,
          rings: { 1: 3, 2: 3, 3: 3, 4: 3, 5: 4 } as Readonly<Record<MgTier, number>>,
          apartSec: 0.45,
          bullets: 16,
          speed: 70,
          turnDeg: 11,
          radius: 2,
        },
        /**
         * Quick Draw (Level 3): "!" over the portrait this
         * long, then a band this thick across the sprite's row, then this long
         * later one down its column. Each blast shows and hits this long (my
         * guess). A band never covers more than 1 − this share of the box.
         */
        quickDraw: { warnSec: 0.6, band: 16, gapSec: 0.3, blastSec: 0.12, safeShare: 0.3 },
      },
      /**
       * Ants (docs/design/21-minigames-dodge-camp.md, section 2). An ant
       * hits as a circle this big; its two frames swap this often.
       * TODO(wyatt): every number here is a first guess from the design's
       * [brackets]; the ones marked "my guess" are mine.
       */
      ants: {
        radius: 3,
        frameSec: 0.12,
        /** Easy (Tier I, Nov 26) plays only these. */
        easy: ['marching', 'antMill'] as readonly string[],
        /**
         * Marching Lines: this many ants a line on a grid this big, turning
         * every so many cells, at this speed; this many lines, this long
         * apart. After this long each heads out by the nearest wall. At
         * Level 1 the lead shows its next turn this many cells ahead.
         */
        march: {
          ants: { 0: 6, 1: 8, 2: 10, 3: 12 } as Readonly<Record<0 | 1 | 2 | 3, number>>,
          grid: 7,
          /** Cells between turns by level (0 is Easy, Nov 26): turning more often as it gets harder. */
          turnEvery: {
            0: [5, 8],
            1: [4, 7],
            2: [3, 6],
            3: [3, 6],
          } as Readonly<Record<0 | 1 | 2 | 3, readonly [number, number]>>,
          speed: { 0: 38, 1: 45, 2: 55, 3: 65 } as Readonly<Record<0 | 1 | 2 | 3, number>>,
          lines: { 0: 1, 1: 1, 2: 2, 3: 3 } as Readonly<Record<0 | 1 | 2 | 3, number>>,
          apartSec: 0.5,
          walkSec: 5,
          hintUpTo: 1,
          hintCells: 2,
        },
        /**
         * Ant Mill: a ring of this many ants this big around a spot for this
         * long, turning this fast; with a column of this many marching across
         * elsewhere (at the marching speed: my guess), kept this far outside
         * the ring (my guess). Level 2: the ring drifts toward the sprite this
         * fast. Level 3: two rings, turning opposite ways.
         */
        mill: {
          ring: { 0: 10, 1: 12, 2: 14, 3: 16 } as Readonly<Record<0 | 1 | 2 | 3, number>>,
          radius: 22,
          sec: 4,
          turn: { 0: 0.9, 1: 1.2, 2: 1.2, 3: 1.2 } as Readonly<Record<0 | 1 | 2 | 3, number>>,
          column: { 0: 0, 1: 8, 2: 10, 3: 12 } as Readonly<Record<0 | 1 | 2 | 3, number>>,
          clear: 8,
          driftFrom: 2,
          drift: 10,
          twoFrom: 3,
        },
        /**
         * Fire Ants (Level 2 and up): this many walk in (over this long: my
         * guess) to spots this far apart, wait this long, then all but one
         * turn red and blink for this long before blowing up, each blast
         * this big (shown this long: my guess). No blast reaches within this
         * far of the safe ant, which starts at least this far from the sprite.
         * Level 3: it walks this far (my guess) to a new spot during the warning.
         */
        fire: {
          ants: { 1: 4, 2: 4, 3: 5 } as Readonly<Record<1 | 2 | 3, number>>,
          tierFive: 6,
          walkSec: 0.6,
          apart: 30,
          stopSec: 0.6,
          redSec: 1.2,
          blast: 26,
          boomSec: 0.3,
          safe: 12,
          fromSprite: 40,
          moveFrom: 3,
          move: [18, 28] as const,
        },
        /**
         * Ant Hill (Level 2 and up): a crack this far from the sprite shows
         * this long, the hill rises (this long: my guess) and stays up this
         * long (longer at Tier V), solid as a circle this big. While up it
         * fires an ant at the sprite this often, at this speed. Then it sinks
         * (this long: my guess).
         */
        hill: {
          away: 50,
          crackSec: 0.6,
          riseSec: 0.2,
          upSec: { 1: 3, 2: 3, 3: 4 } as Readonly<Record<1 | 2 | 3, number>>,
          tierFiveSec: 5,
          radius: 10,
          everySec: { 1: 0.4, 2: 0.4, 3: 0.3 } as Readonly<Record<1 | 2 | 3, number>>,
          speed: { 1: 70, 2: 70, 3: 80 } as Readonly<Record<1 | 2 | 3, number>>,
          sinkSec: 0.3,
        },
        /** Leafcutter Parade: a row of leaf carriers crosses at this speed with these gaps; a leaf hits as this box. */
        parade: {
          speed: 40,
          gap: { 1: 18, 2: 15, 3: 12 } as Readonly<Record<1 | 2 | 3, number>>,
          leaf: [10, 8] as const,
        },
        /**
         * Crumb Rush (Level 3): this many crumbs (more at Tier
         * V), each at least this far from the sprite and from each other (my
         * guesses); then this many ants pour in from the walls over this long
         * (my guess) at this speed, and stay this long once there (my guess).
         */
        crumbs: {
          count: 2,
          tierFive: 3,
          away: 25,
          apart: 40,
          ants: 16,
          pourSec: 1,
          speed: 60,
          staySec: 0.4,
        },
      },
    },

    /**
     * Incoming Bike! (30-quick-minigames.md, section 1): bikes come down the
     * trail at the hiker; press the key on each before its ring closes.
     * - By tier: bikes per hiker, the ring's seconds, the gap after one bike
     *   is past before the next shows (seconds, from–to), and the chance a
     *   bike comes with a second one, shows two keys, or shows a crossed-out
     *   key (don't press it).
     * - Hearts per hiker (a testing-tab setting). A hit stumbles the hiker
     *   this long. A second bike shows this long after the first, the first
     *   bike this long into a turn, and a bike rides past for this long once
     *   it's dodged or hit (my guesses).
     * - Prepare: each FOOD slows the rings this share; BINOCULARS show each
     *   key this long before its ring starts.
     * - The demo bot presses this long after a key shows (from–to), and the
     *   wrong key this often.
     * TODO(wyatt): [6–10] bikes, [1.6–1.0 s] rings, the gaps, [25–45%] two at once, [30–35%] two keys,
     * [20%] don't-press, [3] hearts, [0.3 s] stumble, [15%] FOOD, [0.3 s] BINOCULARS, the bot's [0.25–0.6 s]
     * and [8%].
     */
    incomingBike: {
      tiers: {
        1: { bikes: 6, ringSec: 1.6, gapSec: [1.2, 1.8], two: 0, twoKeys: 0, dontPress: 0 },
        2: { bikes: 7, ringSec: 1.4, gapSec: [1.0, 1.6], two: 0, twoKeys: 0, dontPress: 0 },
        3: { bikes: 8, ringSec: 1.2, gapSec: [0.8, 1.4], two: 0.25, twoKeys: 0, dontPress: 0 },
        4: { bikes: 9, ringSec: 1.1, gapSec: [0.7, 1.2], two: 0.35, twoKeys: 0.3, dontPress: 0 },
        5: {
          bikes: 10,
          ringSec: 1.0,
          gapSec: [0.6, 1.0],
          two: 0.45,
          twoKeys: 0.35,
          dontPress: 0.2,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            bikes: number;
            ringSec: number;
            gapSec: readonly [number, number];
            two: number;
            twoKeys: number;
            dontPress: number;
          }
        >
      >,
      hearts: 3,
      stumbleSec: 0.3,
      pairSec: 0.4,
      firstSec: 0.8,
      pastSec: 0.45,
      foodSlower: 0.15,
      binocularsSec: 0.3,
      /**
       * Drawing on a phone (Claude's idea): a stroke shorter than this
       * (scene units) is a tap. Its corners are where it strays more than
       * this share of its size (at least this many units) from a straight
       * line. A run of one direction shorter than this share of the stroke
       * is a wiggle, and the runs left must make up this share of it (else
       * it's a scribble). A stroke whose ends are this share of its length
       * apart is a straight swipe; one that turns this many degrees in all is
       * a loop.
       */
      swipe: {
        shortest: 14,
        corner: 0.12,
        cornerMin: 3,
        wiggle: 0.18,
        cover: 0.6,
        straight: 0.8,
        loopDeg: 290,
      },
      bot: { reactSec: [0.25, 0.6] as const, wrongChance: 0.08 },
    },

    /**
     * Wrong Turn (30-quick-minigames.md, section 2): swing a compass needle
     * onto each hiker's bearing and hold it in the notch.
     * - By tier: the notch (± degrees), the seconds to hold, the needle's
     *   damping (low overshoot 0.8, medium 0.55, high 0.35: my numbers), its
     *   wobble (± degrees, and how fast: my guesses), when the notch hides
     *   (seconds into a bearing; null: never), and the clock per bearing.
     * - At least this many bearings, each at least this far from the last,
     *   on a multiple of this many degrees. Leaving the notch drains the
     *   hold this many times as fast. A lock flashes this long, with the
     *   clock stopped (my guess).
     * - The needle: turning speeds up this fast (degrees/s²) to at most
     *   this speed, coasts for about this long after a key is let go, and
     *   springs after it this fast (Hz). My guesses.
     * - Prepare: FOOD adds this many seconds; a CAIRN widens the notch
     *   this many degrees; a LUCKY CHARM locks in this share of the time.
     * - The demo bot reads each bearing for this long (from–to), looks
     *   again this often, lets go when it thinks the needle will stop this
     *   far inside the notch's edge, misjudges the coast by up to this
     *   share, and overshoots this often (30: [30%]) by this much. Once the
     *   notch hides it aims up to this far off, and tries elsewhere after
     *   this long with nothing filling. My guesses.
     * TODO(wyatt): [8–3°] notch, [0.5–0.9 s] hold, the wobble, [1.5 s, 1.0 s] hiding, [8–9 s] per bearing,
     * [3] bearings, [60°] apart, [2×] drain, [+3 s], [2°], half the time.
     */
    wrongTurn: {
      tiers: {
        1: {
          notchDeg: 8,
          holdSec: 0.5,
          damping: 0.8,
          wobbleDeg: 0,
          wobbleHz: 0,
          hideSec: null,
          clockSec: 8,
        },
        2: {
          notchDeg: 6,
          holdSec: 0.6,
          damping: 0.8,
          wobbleDeg: 0,
          wobbleHz: 0,
          hideSec: null,
          clockSec: 8,
        },
        3: {
          notchDeg: 5,
          holdSec: 0.7,
          damping: 0.55,
          wobbleDeg: 6,
          wobbleHz: 0.2,
          hideSec: null,
          clockSec: 8,
        },
        4: {
          notchDeg: 4,
          holdSec: 0.8,
          damping: 0.55,
          wobbleDeg: 8,
          wobbleHz: 0.25,
          hideSec: 1.5,
          clockSec: 9,
        },
        5: {
          notchDeg: 3,
          holdSec: 0.9,
          damping: 0.35,
          wobbleDeg: 10,
          wobbleHz: 0.35,
          hideSec: 1.0,
          clockSec: 9,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            notchDeg: number;
            holdSec: number;
            damping: number;
            wobbleDeg: number;
            wobbleHz: number;
            hideSec: number | null;
            clockSec: number;
          }
        >
      >,
      minBearings: 3,
      apartDeg: 60,
      roundDeg: 5,
      drainTimes: 2,
      lockPauseSec: 0.6,
      needle: { accel: 420, maxSpeed: 120, coastSec: 0.12, springHz: 2 },
      foodSec: 3,
      cairnDeg: 2,
      charmHold: 0.5,
      bot: {
        readSec: [0.8, 2] as const,
        everySec: 0.15,
        inside: 0.5,
        misjudge: 0.5,
        overshootChance: 0.3,
        overshootDeg: [8, 16] as const,
        hiddenOffDeg: 4,
        retrySec: 1,
      },
    },

    /**
     * Fallen Branch (30-quick-minigames.md, section 3; as a team since
     * 59-injuries-slots-and-black-diamond.md, section 6): each hiker saws
     * their own log, one after another in line order, on one clock.
     * - By tier: the right tempo (seconds between strokes, from–to), the cut
     *   a good stroke makes (a share of a log), each log's time on the
     *   clock, each log's knots (from–to), and the zone's drift (± seconds,
     *   and how fast: my guesses).
     * - The clock: `startSec` plus `logSec` for each hiker. A cut log rolls
     *   off and the next rolls in over `rollSec` (strokes then don't cut).
     * - The tempo is smoothed over this many strokes; a pause longer than
     *   `restartSec` starts the rhythm again (my guess). The TEMPO needle
     *   glides toward the tempo at these rates a second (each frame it
     *   closes 1 − e^(−rate × dt) of the gap): faster toward fast.
     * - Binding (only faster than `tempoBar.fastest`, off the bar's fast
     *   end) stops the saw this long.
     * - A knot moves the zone this much slower while the cut is in it (this
     *   share of a log); knots sit between these shares (my guesses).
     * - The TEMPO bar runs from this slow to this fast (seconds).
     * - Prepare: FOOD adds this many seconds; SHARPEN THE SAW cuts this
     *   share more; WAX THE BLADE binds for this share of the time; a SWISS
     *   ARMY KNIFE starts the first log this far through.
     * - The demo bot strokes at the zone's middle, give or take this share,
     *   slips (the same key twice) this often (my guess), and slows for a
     *   knot this late.
     * TODO(wyatt): the zones, [0–3] knots a log and the drift (as before).
     * TODO(wyatt): a stroke cuts [0.11, 0.10, 0.09, 0.083, 0.077] of a log; [3] s plus
     * [7.5, 7, 6.5, 6.5, 6] s a log; the roll [0.5 s]; smoothed over [3]; the glide [10]/s
     * toward fast and [4]/s toward slow; binds past [0.15 s] for [0.6 s]; [+4 s], [25%],
     * half, [20%]; the bot's [±15%] and [0.5 s].
     */
    fallenBranch: {
      tiers: {
        1: { zone: [0.3, 0.45], cut: 0.11, logSec: 7.5, knots: [0, 0], driftSec: 0, driftHz: 0 },
        2: { zone: [0.3, 0.42], cut: 0.1, logSec: 7, knots: [1, 1], driftSec: 0, driftHz: 0 },
        3: {
          zone: [0.3, 0.4],
          cut: 0.09,
          logSec: 6.5,
          knots: [1, 2],
          driftSec: 0.025,
          driftHz: 0.08,
        },
        4: {
          zone: [0.31, 0.39],
          cut: 0.083,
          logSec: 6.5,
          knots: [2, 2],
          driftSec: 0.03,
          driftHz: 0.12,
        },
        5: {
          zone: [0.32, 0.38],
          cut: 0.077,
          logSec: 6,
          knots: [2, 3],
          driftSec: 0.03,
          driftHz: 0.2,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            zone: readonly [number, number];
            cut: number;
            logSec: number;
            knots: readonly [number, number];
            driftSec: number;
            driftHz: number;
          }
        >
      >,
      startSec: 3,
      rollSec: 0.5,
      smoothOver: 3,
      glide: { toFast: 10, toSlow: 4 },
      restartSec: 0.9,
      bindSec: 0.6,
      knot: { slowerSec: 0.08, span: 0.08, between: [0.25, 0.85] as const },
      tempoBar: { slowest: 0.7, fastest: 0.15 },
      foodSec: 4,
      sharpen: 0.25,
      wax: 0.5,
      knifeStart: 0.2,
      bot: { jitter: 0.15, slipChance: 0.03, knotLateSec: 0.5 },
    },

    /**
     * Snagged Pack (30-quick-minigames.md, section 4): drag each rope to the
     * socket of its color; ropes can't cross.
     * - By tier: the grid (cells a side), the pairs, and each hiker's clock.
     * - Every rope in a made board is at least this many cells long. A board
     *   is a random path through every cell, reshaped this many times a cell
     *   (my guess), and cut into pieces.
     * - Prepare: FOOD adds this many seconds to each hiker's clock; a LUCKY
     *   CHARM's hint shows a rope's path this long.
     * - The demo bot thinks this long before each rope (from–to), draws a
     *   cell this fast, and starts the wrong way this often.
     * - Harder rules (Dec 8, 57-minigame-changes.md, section 9), by tier:
     *   `rings`, marked spots (some rope, any color, through each);
     *   `diamonds`, colored spots (that color's rope through each); `max`
     *   and `min`, pairs with a MAX or MIN length tag; and `fill`, every
     *   cell needs a rope. Each is placed from the answer, so the answer
     *   always meets them.
     * - Dec 9 (58-hikers-unlocks-and-crafters.md, section 21): every cell
     *   needs a rope from Tier III, so the rings go from Tier III (filling
     *   every cell covers them).
     * TODO(wyatt): [5×5–8×8], [4–8] pairs, [3] cells, [+8 s], [1.5 s].
     * TODO(wyatt): clocks [40, 50, 60, 70, 80] s (were 35–55); rings [2, 2, –, –, –];
     * diamonds [–, 2, 2, 2, 2]; MAX [–, –, 1, 1, 1]; MIN [–, –, –, 1, 1]; fill from Tier III.
     */
    snaggedPack: {
      tiers: {
        1: { size: 5, pairs: 4, clockSec: 40, rings: 2, diamonds: 0, max: 0, min: 0, fill: false },
        2: { size: 6, pairs: 5, clockSec: 50, rings: 2, diamonds: 2, max: 0, min: 0, fill: false },
        3: { size: 7, pairs: 6, clockSec: 60, rings: 0, diamonds: 2, max: 1, min: 0, fill: true },
        4: { size: 7, pairs: 7, clockSec: 70, rings: 0, diamonds: 2, max: 1, min: 1, fill: true },
        5: { size: 8, pairs: 8, clockSec: 80, rings: 0, diamonds: 2, max: 1, min: 1, fill: true },
      } as Readonly<
        Record<
          MgTier,
          {
            size: number;
            pairs: number;
            clockSec: number;
            rings: number;
            diamonds: number;
            max: number;
            min: number;
            fill: boolean;
          }
        >
      >,
      shortest: 3,
      reshapes: 12,
      foodSec: 8,
      hintSec: 1.5,
      bot: { thinkSec: [1.2, 2.6] as const, cellSec: 0.22, wrongChance: 0.2 },
      /**
       * The answer after a fail (58, section 21): the hiker's ropes fade and
       * the board's own answer draws in, a pair's rope sliding along its path
       * in `ropeSec`, one after another; it stays `holdSec` more, then the
       * next hiker's board. TODO(wyatt): [0.25] s a rope, then [2] s.
       */
      answer: { ropeSec: 0.25, holdSec: 2 },
    },

    // ── The December 4 games (47-opportunities-and-new-challenges.md) ──────
    // Every number here is a first guess. TODO(wyatt): tune after playing.

    /**
     * The opportunity games' prizes (47, section 5.3; Wyatt, Dec 4). A prize
     * is small, medium or big. Resource prizes grow with the tier, and from
     * Tier II some become stats instead: Morale (the weaker reward) for small
     * prizes, Energy or Appetite (the better ones) for medium and big.
     */
    prizes: {
      resources: {
        small: { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3 },
        medium: { 1: 2, 2: 2, 3: 3, 4: 4, 5: 5 },
        big: { 1: 3, 2: 4, 3: 5, 4: 6, 5: 7 },
      } as Readonly<Record<'small' | 'medium' | 'big', Readonly<Record<MgTier, number>>>>,
      /** The chance a resource prize is a stat instead, by tier. */
      statChance: { 1: 0, 2: 0.2, 3: 0.3, 4: 0.4, 5: 0.5 } as Readonly<Record<MgTier, number>>,
      /** A small prize as Morale. */
      morale: { 1: 1, 2: 2, 3: 2, 4: 3, 5: 3 } as Readonly<Record<MgTier, number>>,
      /** A medium or big prize as Energy or Appetite (half and half). */
      stat: {
        medium: { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3 },
        big: { 1: 2, 2: 2, 3: 3, 4: 3, 5: 4 },
      } as Readonly<Record<'medium' | 'big', Readonly<Record<MgTier, number>>>>,
    },

    /**
     * Rope Swing (47, section 8.1; 52, section 5): hold to power up a jump,
     * let go to jump onto a rope, let go again to fly on, and land on the far
     * ledge. Scene units (320 × 240 a screen), y down. By tier: the course's
     * length (`screens`, and the ropes fill it), the landing arc (on every
     * rope, the first only, or none), the wind's most push (units a
     * second²), frayed ropes, and each rope's swing time and angle (from–to,
     * picked per rope).
     */
    ropeSwing: {
      tiers: {
        1: {
          screens: 2,
          arc: 'all',
          wind: 0,
          frayed: 0,
          periodSec: [2.2, 2.7],
          swingDeg: [38, 44],
          red: 0,
        },
        2: {
          screens: 2.5,
          arc: 'first',
          wind: 0,
          frayed: 0,
          periodSec: [2.1, 2.6],
          swingDeg: [38, 44],
          red: 0,
        },
        3: {
          screens: 3,
          arc: 'none',
          wind: 40,
          frayed: 0,
          periodSec: [2.0, 2.5],
          swingDeg: [38, 44],
          red: 0.35,
        },
        4: {
          screens: 3.5,
          arc: 'none',
          wind: 50,
          frayed: 1,
          periodSec: [1.9, 2.4],
          swingDeg: [38, 46],
          red: 0.45,
        },
        5: {
          screens: 4,
          arc: 'none',
          wind: 60,
          frayed: 2,
          periodSec: [1.8, 2.3],
          swingDeg: [40, 46],
          red: 0.55,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            /** TODO(wyatt): 52, section 5: [2] screens at Tier I to [4] at Tier V (II–IV in between are Claude's call). */
            screens: number;
            arc: 'all' | 'first' | 'none';
            wind: number;
            frayed: number;
            periodSec: readonly [number, number];
            swingDeg: readonly [number, number];
            /**
             * The red top (57-minigame-changes.md, section 3.2): the share of
             * every rope from its anchor down that's red and slips.
             * TODO(wyatt): 0, 0, [0.35], [0.45], [0.55].
             */
            red: number;
          }
        >
      >,
      gravity: 300,
      /** How close the hiker's hands must pass to a rope's end (its knot) to grab it. */
      reach: 13,
      /**
       * Grabbing anywhere (57-minigame-changes.md, section 3.1): hands passing
       * within `grabReach` of any point on a rope grab it, and a grab above
       * the knot slides the hiker down to it at `slideSpeed` (units a
       * second), with `rope.join` at `slideRate` as the zip. A red-top grab
       * holds `slipSec`, then the hiker drops from there.
       * TODO(wyatt): grab within [8]; slide [150]; zip rate [1.3]; slip [0.3] s.
       */
      grabReach: 8,
      slideSpeed: 150,
      slideRate: 1.3,
      slipSec: 0.3,
      ropeLength: [60, 74] as const,
      anchorY: 26,
      /** The ledges' top, where the hiker stands; the start ledge ends at startEdge. */
      ledgeY: 132,
      startX: 20,
      startEdge: 40,
      /** A screen's width: the course is `screens` of these. */
      screen: 320,
      /** The first rope's anchor, and the room between ropes before 52 (now times `gapTimes`). */
      firstRopeX: 78,
      ropeGap: 62,
      /** TODO(wyatt): 52, section 5: the ropes are [1.5]× as far apart as they were. */
      gapTimes: 1.5,
      /**
       * The landing ledge starts this far past the last rope, and is at least
       * `landRoom` wide (to the course's end, where a wall `farWall` in stops
       * a long jump so it drops onto the ledge).
       * TODO(wyatt): 52, section 5: `landRoom` and `farWall` are Claude's.
       */
      landPast: 34,
      landRoom: 60,
      farWall: 6,
      /** The river: falling below this is a fall. */
      riverY: 190,
      /** The jump off the start ledge (units a second). */
      jump: { vx: 92, vy: -110 },
      /** A let-go flies at the rope end's speed, times this. */
      letGoBoost: 1.25,
      /**
       * The power bar (52, section 5): holding climbs and falls, one full
       * sweep up and down in `sweepSec` by tier; letting go adds the bar's
       * power (0–1) × `boost` (units a second) to the launch, the way the
       * hiker is going. TODO(wyatt): the sweep is the spec's [1.0] s at Tier I
       * to [0.7] s at Tier V (II–IV in between are Claude's call), and the
       * boost is the spec's [x], Claude's first guess.
       */
      sweepSec: { 1: 1.0, 2: 0.925, 3: 0.85, 4: 0.775, 5: 0.7 } as Readonly<Record<MgTier, number>>,
      boost: 90,
      /**
       * The camera (52, section 5): it keeps the hiker `third` of the way in
       * from the left, easing toward them (`ease`, a share a second), and
       * stops at the course's ends. TODO(wyatt): 52, section 5.
       */
      camera: { third: 1 / 3, ease: 5 },
      /** A frayed rope snaps this long after it's grabbed. */
      frayedSec: 1.2,
      /** Wind gusts: each lasts and comes this often (from–to). */
      gustSec: [1.2, 2.4] as const,
      /** The landing arc's dots: how far ahead (seconds) and how many. */
      arcSec: 1.6,
      arcDots: 24,
      /** A hiker grabbing a rope can't grab the one they just left for this long. */
      regrabSec: 0.3,
    },

    /**
     * Honey Beekout (47, section 8.2; 48, section 6.7): Breakout with a bee.
     * The party shares one board; each hiker has `chances`, and every bee
     * that drops costs `energyPerDrop` and a chance. By tier: rows of comb,
     * the honey jars to catch, bee bricks, swap bricks, the tougher rows at
     * the back (`three` rows that take 3 hits, then `two` rows that take 2),
     * the bee's speed (units a second) and the dipper's width. TODO(wyatt):
     * the swap bricks, the tough rows, Tier I's 3 rows (was 4, so the clock
     * stays forgiving), the brick bees' speed and hits, and energyPerDrop
     * are first guesses; chances, clockSec, jarSec and leeway are the spec's.
     */
    beekout: {
      tiers: {
        1: { rows: 3, honey: 4, bees: 0, swaps: 2, three: 0, two: 1, speed: 105, paddle: 60 },
        2: { rows: 4, honey: 5, bees: 1, swaps: 2, three: 0, two: 1, speed: 115, paddle: 56 },
        3: { rows: 5, honey: 6, bees: 2, swaps: 3, three: 1, two: 1, speed: 125, paddle: 52 },
        4: { rows: 5, honey: 7, bees: 3, swaps: 3, three: 1, two: 1, speed: 135, paddle: 48 },
        5: { rows: 6, honey: 8, bees: 4, swaps: 4, three: 1, two: 2, speed: 145, paddle: 44 },
      } as Readonly<
        Record<
          MgTier,
          {
            rows: number;
            honey: number;
            bees: number;
            swaps: number;
            three: number;
            two: number;
            speed: number;
            paddle: number;
          }
        >
      >,
      /** Each hiker's chances: every bee that drops (brick bees too) costs one, and this much Energy. */
      chances: 3,
      energyPerDrop: 1,
      /**
       * The clock (forgiving), and the time each honey jar caught adds.
       * TODO(wyatt): 110 s (Dec 6, 50, section 4: "nearly double" the 60).
       */
      clockSec: 110,
      jarSec: 5,
      /**
       * Up to this tier a missed jar turns another brick into a honey brick.
       * From the next, nothing grows back, and the board has this many spare
       * honey bricks (`leeway`, by tier).
       */
      regrowUpTo: 2,
      leeway: { 3: 3, 4: 1, 5: 0 } as Readonly<Partial<Record<MgTier, number>>>,
      /** Bees out of bee bricks: this share of the bee's speed, and they fly off after this many hits. */
      brickBee: { speed: 0.75, hits: 3 },
      cols: 10,
      block: { w: 28, h: 9, gap: 2, left: 11, top: 30 },
      field: { left: 6, right: 314, top: 22, bottom: 196 },
      paddleY: 184,
      paddleSpeed: 220,
      ballR: 3,
      jarSpeed: 42,
      /** Each hit off the dipper speeds the bee up by this share, to at most `fastest` × its start. */
      speedUp: 0.02,
      fastest: 1.35,
      /** A new bee waits on the dipper this long before it launches on its own. */
      launchSec: 1.2,
    },

    /**
     * Line-Off (47, section 8.3; 48, section 6.3): the party's line against
     * an ant line on a bigger board than Camp Cleanup's, for 60 s. By tier:
     * the ants' step time; how they think (`greedy`: the nearest food;
     * `hunt`: food, but they go for the party's head when it's within `hunt`
     * cells; `encircle`: they try to close the party in); how often they
     * turn wrong; how often, at low tiers, they blunder into the party's
     * line when it's next to them (and crash); and the pairs of obstacles,
     * mirrored left and right. TODO(wyatt): blunder, hunt and obstacles are
     * Claude's numbers; Tier III and IV hunting and Tier V encircling follow
     * 48's "aggressive from Tier III, encircle at Tier V".
     */
    lineOff: {
      cols: 38,
      rows: 21,
      cell: 8,
      left: 8,
      top: 23,
      clockSec: 60,
      /** Food segments the lines start with, on top of the party's hiker cells. */
      startExtra: 2,
      food: 5,
      stepSec: 0.17,
      /** Each food speeds that line up by this share, to at most `fastest` × its start. */
      speedUp: 0.03,
      fastest: 1.6,
      crash: { pauseSec: 0.45, slowSec: 2, slow: 0.7, lose: 3 },
      tiers: {
        1: { antStepSec: 0.22, brain: 'greedy', wrong: 0.15, blunder: 0.2, hunt: 0, obstacles: 0 },
        2: { antStepSec: 0.2, brain: 'greedy', wrong: 0.06, blunder: 0.1, hunt: 0, obstacles: 0 },
        3: { antStepSec: 0.19, brain: 'hunt', wrong: 0.05, blunder: 0, hunt: 6, obstacles: 1 },
        4: { antStepSec: 0.18, brain: 'hunt', wrong: 0.04, blunder: 0, hunt: 9, obstacles: 2 },
        5: {
          antStepSec: 0.165,
          brain: 'encircle',
          wrong: 0.03,
          blunder: 0,
          hunt: 10,
          obstacles: 2,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            antStepSec: number;
            brain: 'greedy' | 'hunt' | 'encircle';
            wrong: number;
            blunder: number;
            hunt: number;
            obstacles: number;
          }
        >
      >,
      /**
       * Speed food (48, section 6.3): a sugar cube, +[50%] speed for [0.5 s]
       * for whichever line eats it (it counts as food too). `count` on the
       * board at once, a new one `respawnSec` after one's eaten.
       * TODO(wyatt): the boost and time are the spec's; count, respawn and
       * that it grows the line are Claude's.
       */
      speedFood: { boost: 1.5, sec: 0.5, count: 1, respawnSec: 6 },
      /**
       * Encircling ants (Tier V) weigh each move by the room it leaves the
       * party's head (the cells it can reach, counted up to `count`) and take
       * the one that leaves the least once the party is partly closed in.
       * TODO(wyatt): Claude's number.
       */
      encircle: { count: 200 },
    },

    /**
     * The station engine (47, section 6.6) that Abandoned Ranger Station and
     * Creepy Ranger Station share: a floor plan on a grid of cells, a
     * headlamp the walls block, and walking. Speeds in cells a second.
     */
    station: {
      cols: 38,
      rows: 21,
      cell: 8,
      left: 8,
      top: 23,
      walk: 3.6,
      run: 6,
      /** The headlamp: its reach (cells), its spread and how many rays draw it. */
      lamp: { reach: 14, deg: 70, rays: 56 },
      /** The small ring of light around the hiker (cells). */
      ring: 2.2,
      searchSec: 0.5,
      /** How close (cells) the hiker must be to search or hide. */
      reachCells: 1.6,
      /**
       * The doors (64-touch-reworks.md, section 1): each area's start room has
       * doors to at least `startDoors` other rooms (the way back to the area
       * before doesn't count), and there are `extraDoors` doors beyond the ones
       * every room needs (was 1), for both stations.
       * TODO(wyatt): [2] and [2].
       */
      startDoors: 2,
      extraDoors: 2,
      /**
       * The stations' pixel art (57-minigame-changes.md, section 2): the
       * share of Abandoned's furniture that's torn up, the share of free
       * floor with something lying about (torn, dusty), the share of floor
       * with grime (torn) or dust (dusty), and a searched piece's opacity.
       * TODO(wyatt): [0.65] torn; decals [0.075] torn, [0.04] dusty; grime
       * [0.13], dust [0.26]; searched [0.55].
       * Claude's (from the mock-up): the rooms with a rug (`rugRooms`) and
       * how many of those are runners (`runners`); the wall faces with claw
       * marks (dusty: plain), a window or a map (`faces`); and the rooms'
       * top-left corners with a cobweb (dusty).
       */
      art: {
        torn: 0.65,
        decals: { torn: 0.075, dusty: 0.04 },
        grime: 0.13,
        dust: 0.26,
        searched: 0.55,
        rugRooms: 0.7,
        runners: 0.3,
        faces: { claw: 0.11, window: 0.08, map: 0.05 },
        cobwebs: 0.7,
      },
    },

    /**
     * Bountiful Ranger Station (was Abandoned; 47, section 6.6; 48, section
     * 6.5; 53, section 10): by tier, rooms, seconds, footlockers, rangers on
     * patrol (and whether they turn around), and ghosts.
     * TODO(wyatt): the rangers and ghosts by tier and their speeds are
     * Claude's guesses. ghostSec and ghostCost are 48's.
     */
    abandonedStation: {
      tiers: {
        1: {
          rooms: 5,
          sec: 45,
          footlockers: 0,
          rangers: 1,
          turnAround: false,
          ghosts: 1,
        },
        2: {
          rooms: 6,
          sec: 50,
          footlockers: 1,
          rangers: 1,
          turnAround: false,
          ghosts: 1,
        },
        3: {
          rooms: 7,
          sec: 55,
          footlockers: 1,
          rangers: 2,
          turnAround: true,
          ghosts: 2,
        },
        4: {
          rooms: 8,
          sec: 60,
          footlockers: 1,
          rangers: 2,
          turnAround: true,
          ghosts: 2,
        },
        5: {
          rooms: 9,
          sec: 60,
          footlockers: 1,
          rangers: 3,
          turnAround: true,
          ghosts: 3,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            rooms: number;
            sec: number;
            footlockers: number;
            rangers: number;
            turnAround: boolean;
            ghosts: number;
          }
        >
      >,
      /** Furniture per room (from–to). */
      furniture: [2, 4] as const,
      /**
       * Boxes and cabinets (not footlockers), 53 section 10: the share that
       * holds a resource (1 each), the share that holds an item, and the
       * share that's haunted; the rest are empty. Items are "lowered to
       * match": before, a find was an item 12 % of the time and otherwise
       * 1–3 resources (2 on average), so about 1 item came per 15 resources.
       * Kept at that, 0.35 × 0.12 ÷ 0.88 ÷ 2 ≈ 2.4 % of pieces hold an item.
       * With more haunted pieces (the testing tab), the rest shrink alike.
       * TODO(wyatt): [35] % with a resource, [15] % haunted; items 2.4 % (Claude's).
       */
      resourceShare: 0.35,
      hauntedShare: 0.15,
      itemShare: 0.024,
      /**
       * A haunted piece looks normal until it's been in the hiker's light
       * this long (seconds), then shakes; opening one takes this many
       * seconds off the clock. TODO(wyatt): [0.6] s, [5] s (Claude's).
       */
      haunt: { revealSec: 0.6, cost: 5 },
      /**
       * Rangers: slower than the hiker even when they chase, so a hiker who
       * sees one coming can get away. Caught: kicked out, keeping the finds.
       */
      ranger: {
        walk: 1.6,
        chase: 3,
        sight: 7,
        coneDeg: 60,
        searchSec: 2.5,
        catchCells: 0.7,
        turnEverySec: 7,
        /** How many even rays draw a flashlight's beam (walls' corners add their own). */
        beamRays: 24,
      },
      /** A kicked-out hiker's moment before the next one starts. */
      kickedSec: 1.2,
      /** A ghost in the light this long (seconds, by tier) takes ghostCost seconds off the clock. */
      ghostSec: { 1: 1.5, 2: 1.2, 3: 1, 4: 0.75, 5: 0.5 } as Readonly<Record<MgTier, number>>,
      ghostCost: 5,
      /** Ghosts drift through walls this fast (cells a second); one that took time comes back at least this far away. */
      ghostSpeed: 1.1,
      ghostFar: 9,
    },

    /**
     * Abandoned Ranger Station (was Creepy; 47, section 8.4; 48, section
     * 6.4; 55-medium-fixes-caps-and-the-shop.md, section 2): find the keys
     * while bears patrol, then get out the back door. Each area of the
     * station fits one screen (55, 2.1). By tier (55, 2.2): the areas, the
     * keys hidden and needed, the rooms in each area, the bears in each area,
     * whether bears turn around at random, how many of the first area's
     * bears wander and follow the hiker through doors, and the resources
     * lying about (as before).
     * TODO(wyatt): the table in 55, 2.2. The rooms in each area [6, 7, 8, 7,
     * 6] (47's static station up to Tier III, fewer in each of the bigger
     * stations' areas) and the resources lying about are Claude's guesses.
     */
    creepyStation: {
      tiers: {
        1: {
          areas: 1,
          keysHidden: 5,
          keysNeeded: 3,
          rooms: 6,
          bears: 1,
          turnAround: false,
          wanderers: 0,
          loose: 6,
          walk: 1.9,
          chase: 3.8,
          sight: 7,
        },
        2: {
          areas: 1,
          keysHidden: 4,
          keysNeeded: 3,
          rooms: 7,
          bears: 2,
          turnAround: false,
          wanderers: 0,
          loose: 7,
          walk: 2.2,
          chase: 4.4,
          sight: 8,
        },
        3: {
          areas: 1,
          keysHidden: 4,
          keysNeeded: 3,
          rooms: 8,
          bears: 2,
          turnAround: true,
          wanderers: 0,
          loose: 8,
          walk: 2.2,
          chase: 4.4,
          sight: 9,
        },
        4: {
          areas: 2,
          keysHidden: 4,
          keysNeeded: 3,
          rooms: 7,
          bears: 2,
          turnAround: true,
          wanderers: 0,
          loose: 9,
          walk: 2.2,
          chase: 4.4,
          sight: 9,
        },
        5: {
          areas: 3,
          keysHidden: 3,
          keysNeeded: 3,
          rooms: 6,
          bears: 2,
          turnAround: true,
          wanderers: 1,
          loose: 10,
          walk: 2.2,
          chase: 4.4,
          sight: 9,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            areas: number;
            keysHidden: number;
            keysNeeded: number;
            rooms: number;
            bears: number;
            turnAround: boolean;
            wanderers: number;
            loose: number;
            /**
             * The bear's walk and charge (cells a second) and how far it sees
             * (cells), over `bear`'s (57-minigame-changes.md, section 1.2: a
             * little easier at Tiers I–II). TODO(wyatt): Tier I [1.9] / [3.8],
             * sight [7]; Tier II [2.2] / [4.4], sight [8]; III–V as before.
             */
            walk: number;
            chase: number;
            sight: number;
          }
        >
      >,
      /**
       * Going between areas (55, 2.1): walking into a door or stairs fades to
       * the next area over `fadeSec` (dark at the middle, when the hiker
       * moves); the wanderer reaches the door `followSec` after the hiker and
       * comes in. Pressing into a door walks through it once the hiker is
       * this close to it (cells, from the wall). TODO(wyatt): [0.35] s and
       * [3] s; the press distance is Claude's.
       */
      fadeSec: 0.35,
      followSec: 3,
      doorPressCells: 0.4,
      /**
       * The heartbeat's level while a bear is close, and while one sniffs at
       * the hiker's hiding spot (55, 2.3: loud). Claude's guesses.
       */
      heartbeat: { near: 0.7, sniff: 1 },
      /**
       * The demo bot comes out of hiding once no bear in its area could see
       * it and none is close, and (for the first `hideSec` it hides) once
       * they're all back on their routes; after that, whatever they're doing.
       * 15 s did best over 100 seeds (10 s came out too soon at Tier IV).
       * TODO(wyatt): [15] s (Claude's).
       */
      bot: { hideSec: 15 },
      /**
       * Bears that wander, not camp (64-touch-reworks.md, section 2).
       * Bountiful Ranger Station's rangers wander the same way (2.5).
       * - **The next room** (2.1), each time it reaches its stop: the rooms in
       *   its area but the start room and its own, each weighing the rooms
       *   between here and there by the doors (at least 1); one of its last
       *   `recent` rooms × `recentWeight`; a room another bear is in or
       *   heading for × `otherBear`; in a hiker's turn's first `startSec`, the
       *   start room's neighbors × `startNear`; while the hiker hides (not for
       *   one chasing, looking or sniffing), the hiker's room × `hidingRoom`
       *   and the rooms beside it × `besideHiding`. Its stop there: a free
       *   cell at least `doorCells` from the doors (the middle if none is).
       * - **No standing guard** (2.2): after losing the hiker or sniffing, that
       *   room counts as one of its last and the rooms beside it × `lostBeside`;
       *   it turns around only `turnDoorCells` or more from a doorway; within
       *   `stayCells` of one spot for `staySec` (not chasing, looking or
       *   sniffing), it picks a new room at once.
       * - **Leaving a hiding hiker alone** (2.3): `leaveSec` in all within
       *   `leaveCells` of the spot since the hiker hid sends it to the
       *   farthest room in its area.
       * - **Starting away** (2.4): at least `startRooms` rooms (by the doors)
       *   from the start room, no two in one room.
       * TODO(wyatt): last [2] rooms × [0.15]; another bear's × [0.25]; first
       * [6] s × [0.1]; the hiker's room × [0.1], beside it × [0.4]; stops
       * [2] cells from doors; after losing × [0.4]; turning [2] cells from
       * doors; [3] cells for [5] s; [4] s within [5] cells; start [2] rooms away.
       */
      wander: {
        recent: 2,
        recentWeight: 0.15,
        otherBear: 0.25,
        startSec: 6,
        startNear: 0.1,
        hidingRoom: 0.1,
        besideHiding: 0.4,
        doorCells: 2,
        lostBeside: 0.4,
        turnDoorCells: 2,
        stayCells: 3,
        staySec: 5,
        leaveSec: 4,
        leaveCells: 5,
        startRooms: 2,
        /**
         * Claude's call: a stop is at least this far (cells) from where the
         * bear comes into the room, when the room has such a cell, so a visit
         * goes well in instead of turning back by the door (twice `stayCells`).
         * TODO(wyatt): [6] (Claude's call).
         */
        deepCells: 6,
      },
      /** How close (cells) the hiker picks up a resource lying about, and reaches the back door. */
      pickupCells: 0.7,
      exitCells: 1.1,
      furniture: [2, 3] as const,
      /** Lockers and barrels per room (from–to). */
      hiding: [1, 2] as const,
      bear: {
        walk: 2.2,
        chase: 4.4,
        /** How far (cells) and how wide (degrees) a bear sees. */
        sight: 9,
        coneDeg: 80,
        /** Running is heard this far away (cells). */
        hear: 12,
        /** A bear that loses the hiker looks around this long, then goes back. */
        searchSec: 3,
        catchCells: 0.7,
        /** A bear that turns around at random does it about this often (seconds). */
        turnEverySec: 6,
        /**
         * A bear that watched the hiker hide sniffs about the spot this long,
         * then goes back to its route (55, 2.3). TODO(wyatt): [3] s.
         */
        sniffSec: 3,
      },
      /** A caught hiker's moment before the next one starts. */
      caughtSec: 1.2,
      /**
       * The bears' footsteps (57-minigame-changes.md, section 1.1): a step
       * each `stepCells` a bear walks or charges (so at its own pace). Full
       * at `fullCells` or nearer along the shortest way through the station,
       * fading by the square to nothing at `silentCells`. Panned by
       * `(bear.x − hiker.x) / panCells`, up to `panMost`. A bear in another
       * area (Tiers IV–V), and the wanderer coming through a door for the
       * `followSec` it takes, at `otherArea` of that, at `otherRate` of the
       * pitch (muffled). The sound is `foot.pawHard`'s files for now, at
       * `rate` (the manifest's `station.bearStep` has the volume). With the
       * sound effects off, paw marks at the screen's edge instead, at most
       * `marksMost` at once, each showing `markSec`.
       * TODO(wyatt): a step every [1] cell; full at [3], silent at [16];
       * pan ÷ [10] × [0.8]; another area × [0.35], rate [0.85];
       * `foot.pawHard` at rate [0.7], volume [1.4]; marks at most [3]. The
       * marks' time is Claude's.
       */
      steps: {
        stepCells: 1,
        fullCells: 3,
        silentCells: 16,
        panCells: 10,
        panMost: 0.8,
        otherArea: 0.35,
        otherRate: 0.85,
        rate: 0.7,
        marksMost: 3,
        markSec: 0.7,
      },
    },

    /**
     * Rock Skipping (47, section 8.5): an easier Incoming Bike!. Each hiker
     * throws one stone; a key shows in a ring at each skip. By tier: skips
     * needed per hiker, the first ring's time (1.5 × Bike's), and whether
     * letter keys join the arrows.
     */
    rockSkipping: {
      tiers: {
        1: { perHiker: 4, ringSec: 2.4, letters: false },
        2: { perHiker: 5, ringSec: 2.1, letters: false },
        3: { perHiker: 6, ringSec: 1.8, letters: true },
        4: { perHiker: 7, ringSec: 1.65, letters: true },
        5: { perHiker: 8, ringSec: 1.5, letters: true },
      } as Readonly<Record<MgTier, { perHiker: number; ringSec: number; letters: boolean }>>,
      /** Each skip's ring is this much of the last one's time, down to `fastestSec`. */
      quicker: 0.9,
      fastestSec: 0.7,
      maxSkips: 15,
      /** The throw's wind-up, and the hop between one skip's press and the next ring. */
      throwSec: 0.9,
      hopSec: 0.35,
    },

    /**
     * Coastal Cliff (47, section 8.6; run then jump, 48 section 6.6; new
     * controls, 50 section 8): press left and right in turn to fill the speed
     * bar, then jump at the rock onto the goal zone at the cliff's edge. By
     * tier: the zone's width (world units), the most wind, and the tide's
     * swing. TODO(wyatt): the run-then-jump numbers (the run's speed, slowMo,
     * the prompt and its worst takeoff, the world's lengths) are first
     * guesses.
     */
    coastalCliff: {
      tiers: {
        1: { zone: 90, wind: 0, tide: 0 },
        2: { zone: 75, wind: 0, tide: 0 },
        3: { zone: 62, wind: 30, tide: 0 },
        4: { zone: 52, wind: 36, tide: 0 },
        5: { zone: 42, wind: 40, tide: 24 },
      } as Readonly<Record<MgTier, { zone: number; wind: number; tide: number }>>,
      /** The world is wider than the screen; the camera pans across it. */
      worldWidth: 916,
      /** Where each hiker starts their run. */
      startX: 30,
      /** The rock at the end of the run-up: jump before it, or trip on it. */
      rockX: 300,
      /** The cliff's edge; the zone ends just before it. */
      edgeX: 860,
      edgeMargin: 6,
      /**
       * Running (50-gallery-mode-fixes-and-new-looks.md, section 8): each press
       * of the other side (A/D, ← →) adds `alternateGain` to the speed (0–1);
       * the same side twice in a row takes off `samePenalty`; and the speed
       * falls by `decayPerSec` a second on its own. TODO(wyatt): the spec's
       * [+8%], [−15%] and [−20% a second].
       */
      alternateGain: 0.08,
      samePenalty: 0.15,
      decayPerSec: 0.2,
      /** How long SLOW DOWN! TAKE TURNS. shows after the same side twice. TODO(wyatt): Claude's call. */
      sameWordSec: 1,
      /** The run's pace (world units a second): at no speed, and how much more at full speed. */
      runPace: [40, 120] as const,
      /**
       * The prompt shows this far before the rock, and the game slows to this
       * share of its speed. Pressing as it shows is the worst takeoff
       * (`worstTakeoff`); right at the rock is the best (1).
       */
      promptDist: 40,
      slowMo: 0.3,
      worstTakeoff: 0.6,
      /** A jump at no distance and at full distance (speed × takeoff) lands this far past the takeoff. */
      jump: [152, 652] as const,
      introSec: 1.5,
      panSec: 1.2,
      flightSec: 1.1,
      tideSec: 5,
      groundY: 120,
    },

    /**
     * Floor Is Lava (47, section 8.7; 48, section 6.1): jump up the ledges of
     * a cinder cone to the rim before the lava catches you. By tier: the
     * climb's height, the lava's speed (units a second), the share of
     * crumbling, sliding and spiked ledges, lava bursts, erupting rocks, and
     * the hot floor. TODO(wyatt): sliding ledges from Tier III (48 says "also
     * at III"), spiked ledges from Tier III and erupting rocks from Tier IV
     * are Claude's picks for "higher tiers", with their shares.
     */
    floorIsLava: {
      tiers: {
        1: {
          height: 640,
          lava: 13,
          crumble: 0,
          moving: 0,
          spikes: 0,
          bursts: false,
          rocks: false,
          hot: false,
        },
        2: {
          height: 760,
          lava: 16,
          crumble: 0.25,
          moving: 0,
          spikes: 0,
          bursts: false,
          rocks: false,
          hot: false,
        },
        3: {
          height: 860,
          lava: 19,
          crumble: 0.3,
          moving: 0.15,
          spikes: 0.12,
          bursts: false,
          rocks: false,
          hot: false,
        },
        4: {
          height: 960,
          lava: 22,
          crumble: 0.3,
          moving: 0.25,
          spikes: 0.15,
          bursts: true,
          rocks: true,
          hot: false,
        },
        5: {
          height: 1060,
          lava: 25,
          crumble: 0.3,
          moving: 0.3,
          spikes: 0.15,
          bursts: true,
          rocks: true,
          hot: true,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            height: number;
            lava: number;
            crumble: number;
            moving: number;
            spikes: number;
            bursts: boolean;
            rocks: boolean;
            hot: boolean;
          }
        >
      >,
      gravity: 720,
      jumpV: 300,
      run: 95,
      accel: 1100,
      /** On the hot floor: faster, and slippier. */
      hot: { run: 1.35, accel: 0.45 },
      width: 300,
      left: 10,
      ledge: { w: [44, 72] as const, h: 6, gapY: [34, 48] as const, dx: 100 },
      /** The lava starts this far below the hiker's feet. */
      lavaStart: 110,
      crumbleSec: 0.6,
      /**
       * A crumbled ledge comes back this long after it's gone, fading in over
       * `crumbleFadeSec` (Wyatt, Dec 6; 50, section 4). TODO(wyatt): [4] s.
       */
      crumbleBackSec: 4,
      crumbleFadeSec: 0.4,
      move: { amp: 38, sec: 3.2 },
      burst: { everySec: [1.8, 3.4] as const, up: 46, sec: 0.9 },
      /**
       * Spiked ledges (48, section 6.1): the spikes pop out and back in on a
       * [1.2 s] cycle, out for `outShare` of it, with tips showing `warnSec`
       * before they pop. Touching them bounces the hiker up and off the
       * ledge, pushed away from its middle. TODO(wyatt): all but the cycle.
       */
      spike: {
        cycleSec: 1.2,
        outShare: 0.4,
        warnSec: 0.25,
        h: 5,
        bounceV: 210,
        push: 80,
        sec: 0.6,
      },
      /**
       * Erupting rocks (48, section 6.1): slow rocks thrown up from the lava
       * (their own lighter gravity), one every `everySec`. A hit knocks the
       * hiker `dist` units away over `sec`, with a little hop.
       * TODO(wyatt): every number.
       */
      rocks: {
        everySec: [2.4, 3.8] as const,
        vy: [140, 178] as const,
        vx: 22,
        gravity: 120,
        r: 4,
        knock: { dist: 28, sec: 0.3, hop: 110 },
      },
      /**
       * Rocks to throw (52, section 6), from Tier II: E throws one on an arc
       * through the pointer when it's within `range`, else as far as it goes
       * toward it; unlimited, one every `cooldownSec`. A throw flies at about
       * `speed` (units a second; never quicker than `minSec` to the aim) under
       * its own `gravity`, a rock `r` units round. A wall stops it and it
       * drops down the wall; it's gone after `fallSec` or in the lava. With
       * no pointer over the scene yet, E throws up and ahead, `noAim` of the
       * range each way.
       * TODO(wyatt): 52, section 6: the range [140] and the cooldown [0.8] s
       * are the spec's; the rest are Claude's.
       */
      throwing: {
        fromTier: 2,
        range: 140,
        cooldownSec: 0.8,
        speed: 220,
        minSec: 0.25,
        gravity: 360,
        r: 2,
        fallSec: 3,
        noAim: 0.7,
      },
      /**
       * Things to throw rocks at (52, section 6): bats flap left and right at
       * a set height (`bats` of them, one in each even slice of the climb's
       * `band`, within the middle `jitter` of it, the same for every
       * hiker); embers float up from the lava toward the hiker (1 every
       * `emberSec`); crows dive from the rim (`crow.top`) toward the hiker
       * (1 every `crowSec`). The first ember or crow comes after
       * `firstShare` of its wait. Each has `health` (a rock hit takes 1; at
       * 0 it poofs away). Touching one knocks the hiker like an erupting
       * rock, and the foes there rest `restSec` (no more touches till then;
       * ones that come after keep moving). They're `r` units round; ones the
       * lava reaches are gone.
       * TODO(wyatt): 52, section 6: the counts, waits and health are the
       * spec's table; the speeds, sizes, band and rest are Claude's.
       */
      foes: {
        tiers: {
          1: { bats: 0, emberSec: 0, crowSec: 0, health: 1 },
          2: { bats: 2, emberSec: 0, crowSec: 0, health: 1 },
          3: { bats: 3, emberSec: 12, crowSec: 0, health: 1 },
          4: { bats: 3, emberSec: 10, crowSec: 14, health: 2 },
          5: { bats: 4, emberSec: 8, crowSec: 10, health: 3 },
        } as Readonly<
          Record<MgTier, { bats: number; emberSec: number; crowSec: number; health: number }>
        >,
        r: 5,
        bat: { speed: 34, band: [0.15, 0.9] as const, jitter: 0.5 },
        ember: { speed: 34 },
        crow: { speed: 32, top: -20 },
        firstShare: 0.5,
        restSec: 0.8,
        /** A poof shows this long. */
        poofSec: 0.4,
      },
      /** A jump pressed a moment early, or a moment after leaving a ledge, still counts. */
      bufferSec: 0.12,
      coyoteSec: 0.08,
      hikerW: 8,
      hikerH: 12,
    },

    /**
     * Rocco's Shell Game (48, section 6.10): exactly Raccoon Shuffle (its
     * tiers, cards and shuffle: `raccoonShuffle`), but the raccoons hold
     * prizes the hiker wins. No double or nothing. Each fill's raccoons hold
     * [1] big prize and [1] medium one; the rest are small (on the prize
     * ladder). TODO(wyatt): the sizes (Claude's guess).
     */
    roccoShellGame: {
      prizes: { big: 1, medium: 1 },
    },

    /**
     * Resource Memory (47, section 6.2; 48, section 6.8): by tier, pairs,
     * wrong guesses allowed (1 at Tier I, 1 more a tier), the preview,
     * golden pairs (worth 2), the swaps after the preview (from Tier III)
     * and the dark (from Tier IV).
     * TODO(wyatt): how many swaps, how long each takes, and the
     * flashlight's size are Claude's guesses.
     */
    resourceMemory: {
      tiers: {
        1: { pairs: 6, wrong: 1, previewSec: 3, golden: 0, swaps: 0, dark: false },
        2: { pairs: 8, wrong: 2, previewSec: 3, golden: 0, swaps: 0, dark: false },
        3: { pairs: 10, wrong: 3, previewSec: 2.5, golden: 2, swaps: 4, dark: false },
        4: { pairs: 12, wrong: 4, previewSec: 2, golden: 2, swaps: 5, dark: true },
        5: { pairs: 12, wrong: 5, previewSec: 2, golden: 2, swaps: 6, dark: true },
      } as Readonly<
        Record<
          MgTier,
          {
            pairs: number;
            wrong: number;
            previewSec: number;
            golden: number;
            swaps: number;
            dark: boolean;
          }
        >
      >,
      /** A miss stays face up this long. */
      missSec: 0.8,
      /** Each swap takes this long (seconds). */
      swapSec: 0.6,
      /** The flashlight's radius in the dark (scene px, the scene is 320 wide). */
      lightR: 44,
    },

    /**
     * Snake Slots (47, section 6.3): up to 5 spins, the first free. The
     * table's weights; "nothing" by tier. The reels stop one after another.
     * Dec 5 (48, section 6.9): the caps line pays [5], not 15. TODO(wyatt): 5.
     */
    snakeSlots: {
      spins: 5,
      weights: {
        tier3: 2,
        shelter: 3,
        item: 7,
        lotOfCaps: 3,
        big: 10,
        small: 15,
        fewCaps: 30,
        snakes: 8,
      },
      nothing: { 1: 30, 2: 25, 3: 20, 4: 16, 5: 12 } as Readonly<Record<MgTier, number>>,
      lotOfCaps: 5,
      fewCaps: 2,
      reelStopSec: [0.8, 1.2, 1.6] as const,
    },

    /**
     * Pinecone Plinko (47, section 6.4): drops by tier; the board's rows and
     * slots; how long the cone takes per row. Edge slots are rare.
     * Dec 5 (48, section 6.11): one drop per hiker; the board holds [2] big
     * prizes and [4] medium ones (the rest small), placed at random for each
     * hiker, the big ones never in the middle 3. TODO(wyatt): the counts
     * (as the old board had them).
     */
    pineconePlinko: {
      drops: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1 } as Readonly<Record<MgTier, number>>,
      bigSlots: 2,
      mediumSlots: 4,
      rows: 8,
      slots: 9,
      pegGap: 26,
      rowGap: 16,
      topY: 44,
      rowSec: 0.13,
      /** From Tier III, an edge slot's item is a Tier III item this often. */
      tier3Edge: 0.25,
      /** From Tier IV, a bumper slides along one row and knocks the cone outward. */
      bumperFrom: 4,
      bumperSec: 2.4,
    },

    /**
     * Citro Tub, the game with the id `goneFishin` (Gone Fishin’ of 48,
     * section 6.12, in the tub: 77-new-hikers-citro-tub-and-sounds.md,
     * section 6): the arcade hook game. Arrows move the hook along the top,
     * Space drops it; Citro bottles drift left to right in three lanes,
     * chests lie on the bottom, and the first thing hooked is reeled in, like
     * Stardew Valley's fishing (82-woods-monster-citro-tub-and-fixes.md,
     * section 2): the catch moves up and down the REEL bar by itself, and you
     * keep it in the green zone (Sketchy Bridge's bar and its physics).
     * By tier: casts, how long the catch bar takes to fill, the green zone's
     * height on the bar (of [150]), how fast the catch moves on it (units a
     * second), how fast things float by (units a second, each one ±25%) and
     * how often a new one comes into each lane (seconds, from–to).
     * Scene units (320 × 240), y down. TODO(wyatt): every number but the
     * casts and the 1 s wait; the reel's zones [56, 52, 48, 44, 40] and
     * speeds [40, 48, 56, 64, 72].
     */
    goneFishin: {
      tiers: {
        1: { casts: 3, fillSec: 2.5, zone: 56, iconSpeed: 40, drift: 22, spawnSec: [2.2, 3.6] },
        2: { casts: 3, fillSec: 2.7, zone: 52, iconSpeed: 48, drift: 28, spawnSec: [2, 3.3] },
        3: { casts: 4, fillSec: 2.9, zone: 48, iconSpeed: 56, drift: 34, spawnSec: [1.8, 3] },
        4: { casts: 4, fillSec: 3.1, zone: 44, iconSpeed: 64, drift: 40, spawnSec: [1.6, 2.7] },
        5: { casts: 5, fillSec: 3.3, zone: 40, iconSpeed: 72, drift: 46, spawnSec: [1.4, 2.4] },
      } as Readonly<
        Record<
          MgTier,
          {
            casts: number;
            fillSec: number;
            zone: number;
            iconSpeed: number;
            drift: number;
            spawnSec: readonly [number, number];
          }
        >
      >,
      /** The hook: how fast it slides along the top and sinks (units a second), and how close counts as hooked. */
      hookSpeed: 110,
      dropSpeed: 85,
      hookR: 7,
      /** Where the hook hangs, the water's surface, the three lanes and the bottom (scene y). */
      hookTop: 40,
      surface: 52,
      lanes: [84, 112, 140] as const,
      bottom: 174,
      /** Chests on the bottom for each hiker. Each holds an item. */
      chests: 2,
      /** The reel holds still this long after a bite (Wyatt: [1 s]). */
      reelWaitSec: 1,
      /** Out of the zone, the catch bar drains at this share of how fast it fills. TODO(wyatt): [0.6]. */
      drain: 0.6,
      /** The catch (or the empty hook) coming up, before the next cast. */
      afterSec: 1.4,
      /**
       * Each depth's reel, as a share of the tier's (77, section 6.3; 82,
       * section 2): the catch bar's time, the green zone's height, and how
       * fast (and far) the catch moves; whether it darts; and how long out of
       * the zone in a row snaps the line. The lanes are top, middle and deep;
       * a chest is on the bottom.
       * TODO(wyatt): the [0.7]/[1.35]/[1.7], [1.2]/[0.9]/[0.8],
       * [0.8]/[1.15]/[1.3] and [2, 1.7, 1.4, 1.2] s.
       */
      depths: {
        top: { fill: 0.7, zone: 1.2, icon: 0.8, darts: false, snapSec: 2 },
        middle: { fill: 1, zone: 1, icon: 1, darts: false, snapSec: 1.7 },
        deep: { fill: 1.35, zone: 0.9, icon: 1.15, darts: true, snapSec: 1.4 },
        chest: { fill: 1.7, zone: 0.8, icon: 1.3, darts: true, snapSec: 1.2 },
      },
      /**
       * What a bottle holds, rolled when it's made (weights; 77, section
       * 6.3): a resource, a stat (Energy, Morale or Appetite, a third each)
       * or a condition (Energized, Inspired or Happy, a third each).
       * TODO(wyatt): the [50] / [35] / [15], and the thirds (Claude's call).
       */
      holds: { resource: 50, stat: 35, condition: 15 },
      /**
       * A Morale bottle: the prize ladder's small Morale and this much more,
       * top, middle and deep. TODO(wyatt): the [+1] and [+2].
       */
      moraleMore: [0, 1, 2] as readonly number[],
      /**
       * A condition bottle, top, middle and deep: Energized's stacks, or
       * Inspired's and Happy's phases. TODO(wyatt): the [1] / [2] / [3].
       */
      conditions: [1, 2, 3] as readonly number[],
      /** How long a won Energized lasts, in days. TODO(wyatt): Claude's call ([1]). */
      energizedDays: 1,
      /** The demo bot fishes for a chest this often (77, section 6.3). TODO(wyatt): the [25]%. */
      botChest: 0.25,
    },

    // ── The December 5 games (48-hikers-games-and-gallery.md, section 9). Every number is a first guess: TODO(wyatt). ──

    /** Cairn Stacker (9.1): stop each sliding row of stones on the one below; prizes at rows 4, 8 and 12. */
    cairnStacker: {
      cols: 9,
      rows: 12,
      tiers: {
        1: { width: 4, speed: 4.5 },
        2: { width: 4, speed: 5.5 },
        3: { width: 3, speed: 6 },
        4: { width: 3, speed: 7 },
        5: { width: 3, speed: 8 },
      } as Readonly<Record<MgTier, { width: number; speed: number }>>,
      /** Each row slides this much faster than the last. */
      faster: 1.06,
      /** The rows where a prize waits: small, medium, then big at the top. */
      prizeRows: { small: 4, medium: 8, big: 12 },
      /** The top's chance of an item as well, from Tier III. */
      topItem: { 1: 0, 2: 0, 3: 0.25, 4: 0.35, 5: 0.5 } as Readonly<Record<MgTier, number>>,
      /**
       * Dec 6 (Wyatt; 50, section 4): each stone still in the row at a prize
       * row adds this much to that prize. TODO(wyatt): [1].
       */
      perStone: 1,
      /**
       * The Big prize also gives an item of the card's tier, its Quality
       * `base` + the stones left, at most `max`. TODO(wyatt): 2 + stones, at most 5.
       */
      bigItem: { base: 2, max: 5 },
      dropSec: 0.35,
    },

    /** Raccoon Cards (9.2): higher or lower, the pot climbing small, medium, big, then double. */
    raccoonCards: {
      high: 10,
      /** From this tier, a tie loses (before it, a tie draws again). */
      tieLosesFrom: 3,
      steps: 4,
      flipSec: 0.45,
    },

    /**
     * Cocoa Counter, rebuilt (50-gallery-mode-fixes-and-new-looks.md, sections 6 and 12; 52,
     * section 7): walk the kitchen, take mugs from the brewers, slide them down the counters to
     * the patrons who want that kind. Dec 7 (53, section 18): one shift for the party, patrons
     * in the hikers' colors, prizes per hiker, and a chef from Tier IV.
     */
    cocoaCounter: {
      /**
       * By tier: counters, kinds of cocoa and how fast patrons walk (px/s) are section 12's first
       * guesses (TODO(wyatt)); how often someone comes in (s) is as before (the shift's clock is
       * `shiftSec` now, the same at every tier).
       * 52 (section 7) moved the rail from x 250 to 200, so the walks are section 12's 6–10 ×
       * 166/216: patrons take as long to reach you as before (Claude's call, TODO(wyatt)).
       * `wishes`: how likely each kind of wish is (section 6.4 says which come at which tier;
       * equal chances are Claude's call, TODO(wyatt)). `several`: how many mugs a "several" wish
       * wants, fewest to most (Tier V: 2 or 3).
       */
      tiers: {
        1: {
          counters: 3,
          kinds: 2,
          walk: 4.6,
          every: [2.2, 3.2],
          wishes: { one: 1, any: 1 },
          several: [2, 2],
        },
        2: {
          counters: 3,
          kinds: 2,
          walk: 5.4,
          every: [1.9, 2.8],
          wishes: { one: 1, either: 1, any: 1 },
          several: [2, 2],
        },
        3: {
          counters: 4,
          kinds: 3,
          walk: 6.1,
          every: [1.7, 2.5],
          wishes: { one: 1, either: 1, any: 1, several: 1 },
          several: [2, 2],
        },
        4: {
          counters: 4,
          kinds: 4,
          walk: 6.9,
          every: [1.5, 2.2],
          wishes: { one: 1, either: 1, any: 1, several: 1 },
          several: [2, 2],
        },
        5: {
          counters: 5,
          kinds: 4,
          walk: 7.7,
          every: [1.3, 2],
          wishes: { one: 1, either: 1, any: 1, several: 1 },
          several: [2, 3],
        },
      } as Readonly<
        Record<
          MgTier,
          {
            counters: number;
            kinds: number;
            walk: number;
            every: readonly [number, number];
            wishes: Readonly<Partial<Record<'one' | 'either' | 'any' | 'several', number>>>;
            several: readonly [number, number];
          }
        >
      >,
      /**
       * The hiker walks anywhere in the kitchen (52, section 7), units a
       * second. TODO(wyatt): 52, section 7: [70].
       */
      walkSpeed: 70,
      /**
       * Mugs a brewer holds, by tier (52, section 7). Brewers start a shift
       * full (Claude's call). TODO(wyatt): 52, section 7: [5, 5, 4, 4, 3].
       */
      holds: { 1: 5, 2: 5, 3: 4, 4: 4, 5: 3 } as Readonly<Record<MgTier, number>>,
      /**
       * A brewer that runs dry brews a full batch in `batchSec`, `heldTimes`
       * as fast while E is held there (52, section 7). TODO(wyatt): 52,
       * section 7: [6] s and ×[3].
       */
      batchSec: 6,
      heldTimes: 3,
      /** Mugs the tray holds. TODO(wyatt): section 12's first guess. */
      trayMax: 4,
      /**
       * The Gallery's sliders go up to these (and the pop-up's bars are this
       * long). TODO(wyatt): Claude's call (52, section 7).
       */
      most: { holds: 8, trayMax: 6, timeSec: 180 },
      /** A slid mug's speed, px/s. TODO(wyatt): section 12's first guess (as before). */
      mugSpeed: 110,
      /**
       * How near a brewer or a counter's end the hiker's feet must be for E
       * to do something there (units; the nearest wins). TODO(wyatt): Claude's
       * call (52, section 7).
       */
      reach: 14,
      /** A served patron sips this long, then walks back out at `leaveSpeed` px/s. */
      drinkSec: 0.5,
      leaveSpeed: 24,
      /**
       * The most cold patrons at one counter at once, raised when the counters couldn't otherwise
       * hold the party's most at once (logic.ts `perCounterFor`).
       */
      perCounter: 3,
      /**
       * The first patron comes in after this long. When the shift ends, everyone's results
       * ({NAME} SERVED {n}) stay up this long. TODO(wyatt): Claude's call, [4] s (was 1.6 s, the
       * last frame of one hiker's shift).
       */
      firstSec: 0.6,
      endSec: 4,
      /**
       * The pop-up's still frame: the demo bot plays this many seconds in, so patrons are at the
       * counters and mugs are on the tray (and, from Tier IV, the chef is about).
       */
      stillSec: 8,
      /**
       * One shift for the whole party (53, section 18): `shiftSec`, plus `shiftPerHikerSec` for
       * each hiker after the first. The first hiker in line works it (Claude's call). TODO(wyatt):
       * [60] s + [20] s.
       */
      shiftSec: 60,
      shiftPerHikerSec: 20,
      /**
       * The most cold patrons in the café at once: `atOnce`, plus `atOncePerHiker` for each hiker
       * after the first (Wyatt, Dec 7). Patrons keep coming all shift, as before; one who'd be
       * one too many stays out. Those served and on their way out don't count (Claude's call).
       * TODO(wyatt): [6] + [3].
       */
      atOnce: 6,
      atOncePerHiker: 3,
      /**
       * Misses still end the shift: `misses`, plus `missesPerHiker` for each hiker after the
       * first, so it's one a [20] s of shift at any party size (Claude's call). TODO(wyatt):
       * [3] + [1].
       */
      misses: 3,
      missesPerHiker: 1,
      /**
       * Prizes per hiker (53, section 18; Wyatt, Dec 7), by the patrons in their color served
       * right (a "several" patron counts once they have every mug). Each step adds to the last:
       *
       * - `at[0]` served: a resource bundle (`bundle` on the prize ladder) and Morale (the
       *   ladder's small Morale);
       * - `at[1]`: that, plus Energy (the ladder's medium Energy) and `caps` caps;
       * - `top[tier]`: that, plus an item one tier above the challenge's (Tier IV at most:
       *   opportunities.itemTierMax), `extra` more resources and `xpPerTier` × the tier party XP.
       *
       * `top` is for a hiker who plays alone (Wyatt: "the party has to choose between good
       * rewards for all, or a really good for 1"). Colors are dealt evenly, so in a party of n
       * each hiker has 1/n of the patrons. It's one more than the most patrons of one color that
       * can come in at all in a party of 4 (logic.ts `colorMost`: every wait the shortest),
       * 14 / 16 / 18 / 20 / 23 by tier, so 4 hikers can't reach it. From runs of the bots
       * (bot.ts, 30 seeds a tier; the demo bot, and the sharp bot, which acts every frame):
       *
       * - **Alone** (60 s): the demo bot serves about 20 / 22 / 24 / 23 / 21, the sharp bot
       *   21 / 22 / 26 / 27 / 28. Both reach the top every time at Tiers I–III: good play does.
       * - **Two hikers** (80 s): about 15 / 15 / 18 / 21 / 23 patrons come in each hiker's
       *   color; the sharp bot serves 14 / 15 / 17 / 19 / 19 of them each and reaches the top
       *   23 % / 0 / 5 % / 3 % / 0 of the time: it takes every patron in your color on a busy
       *   day, a near-perfect shift.
       * - **Three:** never (the sharp bot's best is 13 / 14 / 16 / 17 / 19; reaching it would
       *   need the door at least 7 standard deviations busier than usual). **Four:** can't.
       *
       * TODO(wyatt): [2], [4], top as below, [5] caps, [4] XP a tier.
       */
      prizes: {
        at: [2, 4] as readonly [number, number],
        top: { 1: 15, 2: 17, 3: 19, 4: 21, 5: 24 } as Readonly<Record<MgTier, number>>,
        bundle: 'medium' as 'small' | 'medium' | 'big',
        caps: 5,
        extra: 'big' as 'small' | 'medium' | 'big',
        xpPerTier: 4,
      },
      /**
       * The chef (Tier IV and up, 53 section 18): he walks the kitchen between `spots` spots
       * (evenly round its middle, clear of the brewers' fronts and the counters' ends, so he never
       * blocks one completely) and stands at each for `standSec` s (picked each time), walking
       * at `walkSpeed` units a second. The hiker goes around him. TODO(wyatt): [4] spots,
       * [2–3] s; the speed is Claude's call.
       */
      chef: {
        fromTier: 4 as MgTier,
        spots: 4,
        standSec: [2, 3] as readonly [number, number],
        walkSpeed: 40,
      },
    },

    /** Campfire Sing-Along (9.4): three lanes of notes over the fire; each hiker sings a verse. */
    campfireSingAlong: {
      tiers: {
        1: { bpm: 96, beats: 32, eighths: 0, doubles: 0 },
        2: { bpm: 104, beats: 32, eighths: 0.15, doubles: 0 },
        3: { bpm: 112, beats: 36, eighths: 0.25, doubles: 0.08 },
        4: { bpm: 120, beats: 36, eighths: 0.35, doubles: 0.12 },
        5: { bpm: 128, beats: 40, eighths: 0.45, doubles: 0.16 },
      } as Readonly<
        Record<MgTier, { bpm: number; beats: number; eighths: number; doubles: number }>
      >,
      /** How long a note takes from the top to the line. */
      fallSec: 1.6,
      perfectSec: 0.07,
      goodSec: 0.14,
      /** Accuracy for +1, +2 and +3 Morale (a Good counts half). */
      morale: [0.5, 0.7, 0.9] as readonly number[],
      /** The whole party at this or better: everyone Happy for a phase too. */
      happyAt: 0.85,
      /**
       * The instruments each hiker's verse can be on (50, section 7): the GPS
       * beeps and Wyatt's four. Each hiker gets a different one, at random.
       * TODO(wyatt): Claude's call that all five are in the draw.
       */
      instruments: ['beeps', 'guitar', 'sansula', 'keys', 'electric'] as readonly (
        'beeps' | 'guitar' | 'sansula' | 'keys' | 'electric'
      )[],
    },

    /**
     * Berry Patch, rebuilt (53-dec-7-fixes-games-and-dodge-weather.md, section
     * 13): hand-made hedge mazes, four bears with their own ways, tall grass
     * to hide in and honey pots to lure the bears with. Dec 8
     * (57-minigame-changes.md, section 4): each hiker picks their own color,
     * one clock for the party, and tall grass hides for real. Dec 9
     * (58-hikers-unlocks-and-crafters.md, section 22): anyone picks any berry,
     * and it counts for the hiker of its color.
     */
    berryPatch: {
      /** How many of the hand-made mazes are in the draw (berryPatch/mazes.ts, the first ones). TODO(wyatt): [6]. */
      mazes: 6,
      /** The chance a maze is drawn mirrored, left to right. TODO(wyatt): Claude's call. */
      mirrorChance: 0.5,
      /**
       * By tier: the bears (the first of big, cub, grizzly, black: [1, 2, 3, 4, 4]),
       * each hiker's goal as a share of their own berries (Dec 8, 57 section
       * 4.1), the party clock's seconds a hiker (section 4.2: times the
       * hikers), the bears' speed (a share of the hiker's) and how often a
       * chasing bear takes a wrong turn.
       * TODO(wyatt): bears [1, 2, 3, 4, 4]; share [0.6, 0.7, 0.8, 0.9, 0.95];
       * clock [45, 45, 50, 50, 55] s a hiker; the rest kept from Dec 5.
       */
      tiers: {
        1: { bears: 1, need: 0.6, clockSec: 45, bearSpeed: 0.72, wobble: 0.29 },
        2: { bears: 2, need: 0.7, clockSec: 45, bearSpeed: 0.76, wobble: 0.23 },
        3: { bears: 3, need: 0.8, clockSec: 50, bearSpeed: 0.82, wobble: 0.17 },
        4: { bears: 4, need: 0.9, clockSec: 50, bearSpeed: 0.88, wobble: 0.11 },
        5: { bears: 4, need: 0.95, clockSec: 55, bearSpeed: 0.92, wobble: 0.05 },
      } as Readonly<
        Record<
          MgTier,
          { bears: number; need: number; clockSec: number; bearSpeed: number; wobble: number }
        >
      >,
      /**
       * The black bear eats a hiker's berry only if, after it, they can still
       * reach their goal with this many left over (57 section 4.1).
       * TODO(wyatt): [2].
       */
      spare: 2,
      /** A berry's radius in the scene, drawn in its hiker's color (57 section 4.1). TODO(wyatt): [2.1]. */
      berryR: 2.1,
      /**
       * Dec 9 (58-hikers-unlocks-and-crafters.md, section 22): when a hiker
       * leaves the pool (caught, or passed), their berries on the ground
       * change to hikers still in it, each blinking from the old color to the
       * new for `blinkSec`, swapping every `blinkFlipSec` (as Rock Climb's
       * holds). A hiker filled by someone else's picking gets `PASSED!` over
       * their row for `passedPopSec`.
       * TODO(wyatt): blink [0.6] s; the [0.1] s flip and the [1.2] s pop are Claude's calls.
       */
      recolor: { blinkSec: 0.6, blinkFlipSec: 0.1, passedPopSec: 1.2 },
      /** The hiker's speed, tiles a second. */
      speed: 5,
      /** Each bear chases this long, then wanders this long. */
      chaseSec: 8,
      wanderSec: 4,
      /** No bear leaves the den for the first [3] s of a hiker's go; then one every [1.5] s. TODO(wyatt). */
      denSec: 3,
      denStagger: 1.5,
      /** The cub aims this many tiles ahead of where the hiker is going. TODO(wyatt): [4]. */
      cubAhead: 4,
      /** The grizzly charges when the hiker is within this many tiles. TODO(wyatt): [5]. */
      grizzlyRange: 5,
      /** How much faster the grizzly runs while charging. TODO(wyatt): Claude's call. */
      grizzlyCharge: 1.2,
      /** The black bear stops this long to eat a bunch of berries. TODO(wyatt): [1] s. */
      blackEatSec: 1,
      /**
       * Standing still in tall grass this long hides the hiker, and a hidden
       * hiker can't be caught (Dec 8, 57 section 4.3: was 1 s).
       * TODO(wyatt): [0.5] s.
       */
      grassSec: 0.5,
      /** A dropped honey pot draws the bears within this many tiles; they eat it this long. TODO(wyatt): [6], [5] s. */
      lureTiles: 6,
      lureSec: 5,
      /** A bear this close (in tiles) catches the hiker. */
      catchTiles: 0.6,
    },

    /** Ember Watch (9.6): splash the falling embers before they reach the tents. */
    emberWatch: {
      tiers: {
        // Harder on Dec 6 (50, section 4: a Lava Lands game). TODO(wyatt): fall 36–54.
        1: { embers: 10, fall: 36, split: 0, fast: 0, lose: 1 },
        2: { embers: 13, fall: 40, split: 0, fast: 0, lose: 1 },
        3: { embers: 15, fall: 44, split: 0.2, fast: 0, lose: 1 },
        4: { embers: 18, fall: 48, split: 0.25, fast: 0.15, lose: 0 },
        5: { embers: 22, fall: 54, split: 0.3, fast: 0.25, lose: 0 },
      } as Readonly<
        Record<MgTier, { embers: number; fall: number; split: number; fast: number; lose: number }>
      >,
      waveSec: 22,
      throwSec: 0.25,
      splashSec: 0.35,
      /**
       * The splash's radius (Dec 6, 50, section 4: was 16). Prepare's BIGGER
       * SPLASH (1 Grass, Oil or Flint) adds `splashPerItem` a use, up to
       * `splashMax`. TODO(wyatt): 8, +3, up to 16.
       */
      splashR: 8,
      splashPerItem: 3,
      splashMax: 16,
      coolSec: 0.3,
      tents: [70, 160, 250] as readonly number[],
    },

    /** Hailstorm (9.7): break the hail before it breaks you; big stones split. */
    hailstorm: {
      tiers: {
        1: { stones: 3, speed: 18, hearts: 3, clockSec: 30 },
        2: { stones: 4, speed: 21, hearts: 3, clockSec: 32 },
        3: { stones: 5, speed: 24, hearts: 2, clockSec: 34 },
        4: { stones: 6, speed: 27, hearts: 2, clockSec: 36 },
        5: { stones: 7, speed: 30, hearts: 1, clockSec: 38 },
      } as Readonly<
        Record<MgTier, { stones: number; speed: number; hearts: number; clockSec: number }>
      >,
      radius: { big: 12, medium: 7, small: 4 },
      ballSpeed: 170,
      coolSec: 0.28,
      turnDegSec: 240,
      safeSec: 1.2,
    },

    /** Corral (9.8): rope off the meadow while the elk roams. */
    corral: {
      cols: 64,
      rows: 40,
      tiers: {
        1: { need: 0.55, elk: 16, foxes: 0 },
        2: { need: 0.6, elk: 18, foxes: 0 },
        3: { need: 0.65, elk: 20, foxes: 1 },
        4: { need: 0.7, elk: 22, foxes: 1 },
        5: { need: 0.75, elk: 24, foxes: 2 },
      } as Readonly<Record<MgTier, { need: number; elk: number; foxes: number }>>,
      /** Cells a second along the fence and while roping. */
      speed: 14,
      foxSpeed: 9,
      elkRadius: 2.5,
      /**
       * A fresh start after a catch (57-minigame-changes.md, section 5): the
       * foxes go back to their corners and wait `grace` seconds; if a fox's
       * corner is within `startAway` cells along the fence of the next
       * hiker's start, they start at the bottom middle instead.
       * TODO(wyatt): grace [2] s; a fox within [6] cells moves the start.
       */
      grace: 2,
      startAway: 6,
    },

    /**
     * Logjam (9.9): slide the logs to free the canoe. By tier: the clock, and
     * the fewest moves a jam takes to clear (from–to). tools/logjam/gen.mjs
     * reads these to build the bank (puzzles.ts).
     * TODO(wyatt): harder (53, section 11): moves [6–9], [9–12], [12–16],
     * [16–22], [22–40] (were 3–6 up to 15–40); seconds [55]–[95] (were 60–100).
     */
    logjam: {
      tiers: {
        1: { sec: 55, moves: [6, 9] },
        2: { sec: 65, moves: [9, 12] },
        3: { sec: 75, moves: [12, 16] },
        4: { sec: 85, moves: [16, 22] },
        5: { sec: 95, moves: [22, 40] },
      } as Readonly<Record<MgTier, { sec: number; moves: readonly [number, number] }>>,
      /**
       * The answer after a fail (83-movement-crossroads-and-logjam.md, section
       * 3.2): STILL JAMMED, the logs slide back to where they started, the
       * bank's answer plays a move at a time, and the freed board stays.
       */
      answer: {
        /** STILL JAMMED shows this long first. TODO(wyatt): [0.8] s. */
        showFailSec: 0.8,
        /** Every log back to its start, together. TODO(wyatt): [0.4] s. */
        resetSec: 0.4,
        /** A move. TODO(wyatt): [0.4] s. */
        moveSec: 0.4,
        /** The most all its moves take, so a long answer goes quicker. TODO(wyatt): [8] s. */
        maxSec: 8,
        /** The freed board stays before the next hiker's jam. TODO(wyatt): [2] s. */
        holdSec: 2,
      },
    },

    /**
     * What the four puzzle-bank games of 98-new-games.md (section 1) share:
     * Sun Spark, Tumble Box, Water Filter and Clear the Trail.
     *
     * - `boards`: how many boards each tier's bank has, for each setup.
     *   TODO(wyatt): [12].
     * - `passSec`: how long a solved board stays before the next hiker's.
     *   TODO(wyatt): [1.6] s.
     * - `answer`: after a fail, as Logjam's (83, section 3.2): what went wrong
     *   shows, the board goes back to its start, its answer plays a move at a
     *   time (all of them within `maxSec`), and the solved board stays.
     *   TODO(wyatt): [1], [0.5], [0.45], [9] and [2] s.
     */
    bank: {
      boards: 12,
      passSec: 1.6,
      answer: { showFailSec: 1, resetSec: 0.5, moveSec: 0.45, maxSec: 9, holdSec: 2 },
    },

    /**
     * Clear the Trail (98-new-games.md, section 5). TODO(wyatt): every number
     * here is a first guess (the spec's are its table's: the trail's size, the
     * pieces, the quickest answer's pushes and the seconds). `w` and `h` are
     * inside its walls. `rocks` is how much of it is rock, and `turns` the
     * least times the answer goes from one piece or way to another.
     * `sideways`: logs can be pushed from the side. Online from Tier `bigFrom`
     * a big boulder takes one boulder's place, and each player past 2 makes
     * the answers `movesPerPlayer` longer. Hikers walk `perSec` squares a
     * second; a key held for `holdSec` keeps going. The big boulder's two
     * pushes come within `togetherSec`, and putting an online trail back is
     * held for `backSec`. Prepare: `foodSec` each. The bot takes `botSec` a
     * step.
     */
    clearTrail: {
      tiers: {
        1: {
          w: 10,
          h: 7,
          boulders: 2,
          logs: 0,
          sideways: true,
          moves: [4, 8],
          turns: 3,
          rocks: 0.14,
          sec: 45,
        },
        2: {
          w: 12,
          h: 8,
          boulders: 3,
          logs: 1,
          sideways: true,
          moves: [8, 14],
          turns: 5,
          rocks: 0.14,
          sec: 60,
        },
        3: {
          w: 14,
          h: 9,
          boulders: 4,
          logs: 1,
          sideways: true,
          moves: [12, 20],
          turns: 7,
          rocks: 0.15,
          sec: 75,
        },
        4: {
          w: 16,
          h: 10,
          boulders: 4,
          logs: 2,
          sideways: false,
          moves: [16, 26],
          turns: 9,
          rocks: 0.16,
          sec: 90,
        },
        5: {
          w: 18,
          h: 11,
          boulders: 5,
          logs: 2,
          sideways: false,
          moves: [20, 32],
          turns: 11,
          rocks: 0.2,
          sec: 110,
        },
      },
      bigFrom: 3,
      movesPerPlayer: 1,
      perSec: 6,
      holdSec: 0.22,
      togetherSec: 0.4,
      backSec: 2,
      foodSec: 15,
      botSec: 0.25,
    },

    /**
     * TLC Needed (docs/design/98-new-games.md, section 6): the TrailMate's
     * broken, and the Repair Manual says how to fix it.
     *
     * By tier: the parts it can have (`from`) and how many (`parts`), how many
     * wires and battery cells, the mistakes that end it, the battery (s) with
     * two devices and with one, and how long one device's switch takes (s).
     *
     * The bezel turns `turnDeg` a step. The light's code: a short and a long
     * blink, the gap between them, between letters and before it starts again
     * (s). The crank's signal empties over `emptySec` and fills in `fillSec`,
     * and while it's empty the battery drains `drains` times as fast. Prepare's
     * two cards; how long it stays up once it's over (s); and the bot, which waits between two things it does (s),
     * reads a page for `readSec`, and turns things a step every `stepSec`.
     * With a person as its reader it starts a part by itself after `aloneSec`.
     * TODO(wyatt): every number here.
     */
    tlcNeeded: {
      tiers: {
        1: {
          from: ['wires', 'keys', 'power'],
          parts: 3,
          wires: [3, 4],
          cells: [2, 3],
          mistakes: 4,
          sec: 120,
          aloneSec: 150,
          switchSec: 3,
        },
        2: {
          from: ['wires', 'keys', 'power', 'north'],
          parts: 4,
          wires: [3, 5],
          cells: [2, 4],
          mistakes: 4,
          sec: 150,
          aloneSec: 190,
          switchSec: 3.5,
        },
        3: {
          from: ['wires', 'keys', 'power', 'north', 'dial', 'light'],
          parts: 5,
          wires: [3, 6],
          cells: [2, 4],
          mistakes: 3,
          sec: 180,
          aloneSec: 230,
          switchSec: 4,
        },
        4: {
          from: ['wires', 'keys', 'power', 'north', 'dial', 'light'],
          parts: 5,
          wires: [3, 6],
          cells: [2, 4],
          mistakes: 3,
          sec: 210,
          aloneSec: 260,
          switchSec: 4.5,
        },
        5: {
          from: ['wires', 'keys', 'power', 'north', 'dial', 'light'],
          parts: 6,
          wires: [3, 6],
          cells: [2, 4],
          mistakes: 3,
          sec: 240,
          aloneSec: 300,
          switchSec: 5,
        },
      } as Record<MgTier, TlcTier>,
      turnDeg: 5,
      blink: { short: 0.25, long: 0.75, gap: 0.25, letter: 0.75, again: 2.5 },
      crank: { emptySec: 30, fillSec: 3, drains: 2 },
      batterySec: 30,
      fuse: 1,
      /** From here its time blinks red (s). */
      lowSec: 20,
      wonSec: 2.8,
      lostSec: 2.6,
      bot: { least: 1.5, most: 3, readSec: 2, stepSec: 0.07, aloneSec: 6, crankAt: 0.45 },
    },
    /**
     * Water Filter (98-new-games.md, section 4). TODO(wyatt): every number
     * here is a first guess (the spec's are its table's: colors, layers,
     * spares, muddy layers and seconds). `colors` is the least there are:
     * creek canteens make them up when there are fewer hikers. `spareHolds`:
     * Tier V's one spare is a small one. (The spec has none there, but no
     * table can be sorted with less room than this.) `moves` is the quickest
     * answer's range with the least colors, and `movesPerColor` more for each
     * one past that; each adds `colorSec` too. A pour takes `pourSec`, or
     * `answerPourSec` while the answer plays; a refused one clinks for
     * `clinkSec`. Online, one held up for `holdSec` goes back down by itself.
     * Prepare: `foodSec` each. The bot pours every `botSec`.
     */
    waterFilter: {
      tiers: {
        1: {
          colors: 3,
          layers: 3,
          spares: 3,
          spareHolds: 3,
          filter: false,
          muddy: 0,
          moves: [5, 8],
          movesPerColor: 3,
          sec: 60,
        },
        2: {
          colors: 3,
          layers: 4,
          spares: 2,
          spareHolds: 4,
          filter: false,
          muddy: 0,
          moves: [7, 10],
          movesPerColor: 4,
          sec: 75,
        },
        3: {
          colors: 4,
          layers: 4,
          spares: 2,
          spareHolds: 4,
          filter: true,
          muddy: 2,
          moves: [13, 16],
          movesPerColor: 4,
          sec: 90,
        },
        4: {
          colors: 4,
          layers: 4,
          spares: 1,
          spareHolds: 4,
          filter: true,
          muddy: 4,
          moves: [16, 19],
          movesPerColor: 4,
          sec: 100,
        },
        5: {
          colors: 5,
          layers: 4,
          spares: 1,
          spareHolds: 3,
          filter: true,
          muddy: 5,
          moves: [18, 22],
          movesPerColor: 6,
          sec: 110,
        },
      },
      mostColors: 6,
      colorSec: 10,
      pourSec: 0.6,
      answerPourSec: 0.32,
      clinkSec: 0.35,
      foodSec: 15,
      holdSec: 8,
      botSec: 0.9,
    },
    /**
     * Tumble Box (98-new-games.md, section 3). TODO(wyatt): every number here
     * is a first guess (the spec's are its table's: size, acorns, undos, moves
     * and seconds). `size` is the inside of the box, without the walls round
     * it; `walls` to `ledges` say how many the box maker
     * (tools/tumble-box/gen.mjs) puts in. A slide takes `slideSec` a square,
     * `answerSlideSec` while the answer plays; the box leans `leanDeg` as it
     * slides; `oopsSec` shows OUCH or CAUGHT before the box starts over;
     * `dropSec` is the drop through the hatch. Prepare: `foodSec` each, and
     * `moreUndos` once. `botSec`: the bot waits this long between tilts.
     */
    tumbleBox: {
      tiers: {
        1: {
          size: 6,
          acorns: 2,
          walls: [4, 8],
          thorns: [0, 0],
          crates: [0, 0],
          ledges: [0, 0],
          bears: 0,
          undos: 5,
          moves: [3, 5],
          sec: 45,
        },
        2: {
          size: 7,
          acorns: 3,
          walls: [5, 10],
          thorns: [2, 4],
          crates: [0, 0],
          ledges: [0, 0],
          bears: 0,
          undos: 4,
          moves: [5, 8],
          sec: 55,
        },
        3: {
          size: 8,
          acorns: 3,
          walls: [7, 12],
          thorns: [1, 3],
          crates: [1, 2],
          ledges: [1, 2],
          bears: 1,
          undos: 3,
          moves: [7, 11],
          sec: 70,
        },
        4: {
          size: 9,
          acorns: 4,
          walls: [9, 16],
          thorns: [2, 4],
          crates: [1, 2],
          ledges: [1, 3],
          bears: 1,
          undos: 2,
          moves: [9, 14],
          sec: 80,
        },
        5: {
          size: 9,
          acorns: 4,
          walls: [9, 16],
          thorns: [2, 4],
          crates: [1, 2],
          ledges: [1, 3],
          bears: 2,
          undos: 2,
          moves: [10, 16],
          sec: 90,
        },
      },
      slideSec: 0.12,
      answerSlideSec: 0.045,
      leanDeg: 6,
      oopsSec: 0.9,
      dropSec: 0.35,
      foodSec: 15,
      moreUndos: 2,
      botSec: 0.6,
    },
    /**
     * Sun Spark (98-new-games.md, section 2): bounce the sun onto the tinder.
     * tools/sun-spark/gen.mjs reads these to build the bank (puzzles.ts).
     *
     * By tier (section 2.4): the board's size, how many mirrors and how many
     * of them are bolted (from–to), packs and logs, rocks (from–to), the
     * prism, whether the glass moves, clouds, fires, the quickest answer's
     * moves (from–to) and the clock. `away`: how far a piece can start from
     * where it's needed. TODO(wyatt): every number in the table; packs, rocks
     * and `away` are Claude's.
     */
    sunSpark: {
      tiers: {
        1: {
          board: [6, 5],
          mirrors: 2,
          bolted: [0, 0],
          packs: [0, 0],
          rocks: [2, 4],
          prism: false,
          glassMoves: false,
          clouds: 0,
          fires: 1,
          moves: [2, 4],
          away: 2,
          sec: 50,
        },
        2: {
          board: [7, 6],
          mirrors: 3,
          bolted: [0, 0],
          packs: [2, 3],
          rocks: [3, 5],
          prism: false,
          glassMoves: false,
          clouds: 0,
          fires: 1,
          moves: [4, 7],
          away: 3,
          sec: 60,
        },
        3: {
          board: [9, 7],
          mirrors: 4,
          bolted: [1, 2],
          packs: [1, 2],
          rocks: [6, 9],
          prism: true,
          glassMoves: false,
          clouds: 0,
          fires: 2,
          moves: [6, 10],
          away: 4,
          sec: 75,
        },
        4: {
          board: [9, 7],
          mirrors: 4,
          bolted: [1, 2],
          packs: [2, 3],
          rocks: [10, 14],
          prism: true,
          glassMoves: true,
          clouds: 0,
          fires: 2,
          moves: [8, 13],
          away: 5,
          sec: 90,
        },
        5: {
          board: [10, 7],
          mirrors: 4,
          bolted: [1, 2],
          packs: [2, 3],
          rocks: [10, 14],
          prism: true,
          glassMoves: true,
          clouds: 2,
          fires: 2,
          moves: [10, 16],
          away: 6,
          sec: 100,
        },
      } as Readonly<
        Record<
          MgTier,
          {
            board: readonly [number, number];
            mirrors: number;
            bolted: readonly [number, number];
            packs: readonly [number, number];
            rocks: readonly [number, number];
            prism: boolean;
            glassMoves: boolean;
            clouds: number;
            fires: number;
            moves: readonly [number, number];
            away: number;
            sec: number;
          }
        >
      >,
      /** Hot sun on the tinder this long, unbroken, and it lights. TODO(wyatt): [1.5] s. */
      catchSec: 1.5,
      /** A cloud drifts a square in this long. TODO(wyatt): [2.5] s. */
      cloudSec: 2.5,
      /**
       * Tier V's clouds never keep the sun off a finished answer longer than
       * this, whenever it's finished (Claude's call). TODO(wyatt): [8] s.
       */
      cloudWaitSec: 8,
      /** The middle of a mirror's square, as a share of its side: a click there flips it. TODO(wyatt): [36]%. */
      middle: 0.36,
      /** The sun sets: the screen dims over the last of the clock. TODO(wyatt): [5] s. */
      duskSec: 5,
      /** Prepare: LONGER DAY. TODO(wyatt): +[15] s. */
      foodSec: 15,
      /** Prepare: A HINT flashes the answer's first move this long, or until something moves. TODO(wyatt): [4] s. */
      hintSec: 4,
      /** Online: a piece under another player's pointer is theirs until it's been still this long. TODO(wyatt): [4] s. */
      holdSec: 4,
      /** The bot makes a move this often. TODO(wyatt): [0.8] s. */
      botSec: 0.8,
    },

    /**
     * Hiker Dice (49-tutorial-gallery-and-rewards.md, section 5): Pig Dice for
     * prizes, an opportunity.
     *
     * - `faces`: the six, luckiest first (Claude's order). Each hiker's turn
     *   starts with the rightmost `redsToStart` red; from hiker
     *   `purple.fromHiker` on, the rightmost prize face left turns purple.
     * - Every `rollsPerRed` rolls (Prepare: `prepareRollsPerRed` more) the
     *   rightmost prize face turns red.
     * - Energy, Appetite, Morale and a resource give `amounts` by tier; ×2
     *   doubles the next prize, up to ×`maxMultiplier`.
     * - The bot stops at `bot.stopAtPrizes` prizes in its pot or
     *   `bot.stopAtReds` red faces, after `bot.thinkSec` each time.
     * - `most`: the highest the testing tab and the Gallery's sliders go
     *   (and the bars' length).
     * - `tumbleSec`: the die's tumble; `afterSec`: the pause after a bust, a
     *   stop or a wipe out.
     *
     * TODO(wyatt): [1] red to start; a red every [2] rolls (Prepare [+1]);
     * amounts [1, 1, 2, 2, 3]; ×[4] the most; the bot's [3] prizes and [3]
     * reds; the timings.
     */
    hikerDice: {
      faces: ['item', 'double', 'energy', 'appetite', 'resource', 'morale'] as const,
      redsToStart: 1,
      rollsPerRed: 2,
      prepareRollsPerRed: 1,
      amounts: { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3 } as Readonly<Record<MgTier, number>>,
      maxMultiplier: 4,
      purple: { fromHiker: 3 },
      bot: { stopAtPrizes: 3, stopAtReds: 3, thinkSec: 0.7 },
      most: { reds: 4, rollsPerRed: 5 },
      tumbleSec: 0.8,
      afterSec: 1.5,
    },

    /**
     * Leaf Search and its Beach Glass skin (52-gallery-dodge-biome-games-and-muffin.md,
     * section 4.1; big leaves and stones, 53-dec-7-fixes-games-and-dodge-weather.md,
     * section 16): the whole party clears one board against one clock to
     * find each hiker's mitten (or sea glass) under the leaves (or stones).
     * By tier: the clock (`sec`), the leaves and the stones, the decoys
     * (gray gloves or plain glass), and the falling cover (a leaf drifts
     * down, or a wave shifts the stones) every `fallEvery` seconds (0: none).
     *
     * TODO(wyatt): 52 section 4.1's numbers: time [30, 28, 26, 24, 20] s,
     * decoys [3, 4, 6] from Tier III, falling cover every [3] s at IV and
     * [2] s at V, found at [60] % uncovered. 53 section 16's: leaves
     * [18, 24, 30, 36, 44], stones [14, 18, 22, 26, 30]. Everything else
     * here is Claude's call.
     */
    leafSearch: {
      tiers: {
        1: { sec: 30, leaves: 18, stones: 14, decoys: 0, fallEvery: 0 },
        2: { sec: 28, leaves: 24, stones: 18, decoys: 0, fallEvery: 0 },
        3: { sec: 26, leaves: 30, stones: 22, decoys: 3, fallEvery: 0 },
        4: { sec: 24, leaves: 36, stones: 26, decoys: 4, fallEvery: 3 },
        5: { sec: 20, leaves: 44, stones: 30, decoys: 6, fallEvery: 2 },
      } as Readonly<
        Record<
          MgTier,
          { sec: number; leaves: number; stones: number; decoys: number; fallEvery: number }
        >
      >,
      /** A hiker's thing is found once this share of it is uncovered. TODO(wyatt): [60] %. */
      foundShare: 0.6,
      /**
       * Prepare: FEWER LEAVES (FEWER STONES) starts the board with this many
       * fewer: Wyatt's change to Find the Object's −1 TO FIND, at the same
       * cost. TODO(wyatt): 52 section 4.1 says [20], of 60 to 150 small
       * leaves; with 53 section 16's 18 to 44 big ones, Claude's call scales
       * it to 6.
       */
      fewerStep: 6,
      /** Prepare's +time card, as Find the Object's: seconds a use. */
      plusSec: 5,
      /** The board never starts with fewer than this (Prepare, or a slider). Claude's call. */
      minCover: 6,
      /**
       * The big leaves (53, section 16; mock-up `docs/mockups/dec7/leaf-search-big.png`):
       * almond leaves `long` units tip to tip (a stem past that), and maples
       * `across` units across their middle (the mock-up's: their points
       * reach past it). Each lies one of `turns` ways round, and is an
       * almond, a nibbled almond or a maple, by `kinds` (weights, the
       * mock-up's mix). TODO(wyatt): [46] long, [44] wide; the rest is
       * Claude's.
       */
      leaf: { long: 46, across: 44, turns: 16, kinds: { almond: 12, nibbled: 3, maple: 5 } },
      /**
       * The mittens and sea glass are drawn at this many scene units a
       * pixel: 3× (53, section 16, as its mock-ups draw them), so they still
       * peek out from the big leaves. TODO(wyatt): [3].
       */
      thingScale: 3,
      /** Where the leaves' (stones') middles stay: under the HUD, above the hint. Claude's call. */
      field: { left: 4, right: 316, top: 26, bottom: 190 },
      /**
       * Where the things hide (their middles), at least `spacing` apart: clear
       * of the found strip at the top. Claude's call (wider apart for the
       * big leaves, so each pile hides one).
       */
      things: { left: 20, right: 300, top: 52, bottom: 176, spacing: 56 },
      /**
       * The cover lies in piles of about `size`, each within `spread` of the
       * pile's middle. Every thing (and decoy) is under a pile; the other
       * piles hide nothing. A thing's pile starts with leaves over its
       * uncovered spots (up to `jitter` off), up to `tries` leaves, so it
       * starts fully covered. Claude's calls.
       */
      pile: { size: 3, spread: 24, jitter: 6, tries: 12 },
      /**
       * Stones' sizes (Beach Glass, 53 section 16 and its mock-up): width and
       * height ranges. TODO(wyatt): about [34–58] × [22–34].
       */
      stone: { w: [34, 58] as const, h: [22, 34] as const },
      /**
       * A quick tap (let go within `tapSec`, having moved less than
       * `tapMove`) flicks the leaf or stone `flick` units away from the
       * finger. Claude's calls (a longer flick for the big leaves).
       */
      tapSec: 0.3,
      tapMove: 4,
      flick: 40,
      /** A falling leaf lands within this of a thing still hidden (Tier IV and V). Claude's call. */
      fallNear: 20,
      /** Each wave (Beach Glass, Tier IV and V) shifts this many stones up to `dist` units. Claude's call. */
      wave: { stones: 3, dist: 10 },
      /** The look: a found thing's hop, a leaf drifting in, a wave's wash and the found words (seconds). */
      hopSec: 0.5,
      driftSec: 0.7,
      waveSec: 0.8,
      foundWordSec: 1.4,
      /**
       * The demo's bot: each drag takes `dragSec`, then it waits `waitSec`;
       * it drops things at least `clear` from any thing still hidden, and a
       * `missShare` of its drags dig a pile that hides nothing.
       */
      bot: { dragSec: 0.35, waitSec: 0.2, clear: 56, missShare: 0.1 },
      /** The still (the pop-up's and the Gallery's): the bot plays this long first (short: the big leaves go quickly). */
      stillSec: 2,
    },

    /**
     * Pile Jump and its Cliff Dive skin (52-gallery-dodge-biome-games-and-muffin.md,
     * section 4.3; 53-dec-7-fixes-games-and-dodge-weather.md, section 14):
     * one hiker at a time jumps off a cliff top and steers down a tall
     * shaft, missing branches and birds (rock outcrops and gulls), to land
     * in the leaf pile (the deep water). By tier: the drop in screens,
     * things in the way a screen (few, more, more, many, many), birds a
     * screen, the fall speed (units a second), the target's width (scene
     * units), and gusts (from Tier III).
     *
     * TODO(wyatt): 52 section 4.3's numbers: drop [3, 4, 4, 5, 6] screens,
     * target [64, 56, 48, 40, 34] units, [2] hearts. 53 section 14's: fall
     * [85, 100, 115, 130, 150] units a second, birds [1, 1.2, 1.5, 1.8, 2]
     * a screen. "Few, more, many" as [1.5, 2, 2, 3, 3] a screen and every
     * other number here are Claude's calls.
     */
    pileJump: {
      tiers: {
        1: { screens: 3, perScreen: 1.5, birds: 1, fall: 85, target: 64, gusts: false },
        2: { screens: 4, perScreen: 2, birds: 1.2, fall: 100, target: 56, gusts: false },
        3: { screens: 4, perScreen: 2, birds: 1.5, fall: 115, target: 48, gusts: true },
        4: { screens: 5, perScreen: 3, birds: 1.8, fall: 130, target: 40, gusts: true },
        5: { screens: 6, perScreen: 3, birds: 2, fall: 150, target: 34, gusts: true },
      } as Readonly<
        Record<
          MgTier,
          {
            screens: number;
            perScreen: number;
            birds: number;
            fall: number;
            target: number;
            gusts: boolean;
          }
        >
      >,
      /** Hearts each hiker has. TODO(wyatt): [2]. */
      hearts: 2,
      /** A screen of drop, in scene units. */
      screen: 200,
      /** The shaft between the cliff and the trees (the rock walls): the hiker stays inside it. */
      shaft: { left: 106, right: 270 },
      /**
       * The ledge they jump from: its far edge (past the shaft's left wall),
       * how thick it is (no steering above its foot) and where they stand.
       */
      ledge: { right: 132, h: 14, standX: 118 },
      /** Falling: gravity up to the tier's fall speed (units a second), and the jump off the top. */
      gravity: 240,
      jump: { up: 70, out: 60 },
      /**
       * Steering: A D or ← → push this hard; the drift dies off at `drag` a
       * second, up to `max`. At full speed a hiker coasts about max ÷ drag
       * (22 units) after letting go. TODO(wyatt): "a little drift" (Claude's
       * numbers).
       */
      steer: { accel: 560, drag: 5, max: 110 },
      /** The hiker's box: `halfW` each side of their middle, `h` tall from their feet. */
      hiker: { halfW: 6, h: 24 },
      /** The target's middle stays this far in from the walls, past its half-width. */
      targetMargin: 6,
      /**
       * Branches or outcrops: each reaches this share of the shaft in from
       * its side, `half` thick each way, spaced a screen ÷ `perScreen` ×
       * `spacing` apart, from `startSec` of falling below the top to
       * `landSec` of falling above the landing (at the tier's fall speed,
       * so a faster fall still has time to steer clear of the first and
       * onto the target). Two in a row from opposite sides always leave a
       * `passage` this wide between their tips, so there's always a way down.
       */
      obstacle: {
        reach: [0.3, 0.55] as const,
        half: 6,
        spacing: [0.7, 1.3] as const,
        startSec: 1.3,
        landSec: 0.7,
        passage: 36,
      },
      /**
       * Birds or gulls (53, section 14): each stays in the shaft at its own
       * depth and flies a pattern. `halfW` and `halfH` are its box. The
       * kinds and the tier each starts at: hovering (bobbing `bob` units
       * up and down, once every `bobSec`) and patrolling (back and forth
       * `patrol` units each way of its middle) from Tier I, circling
       * (`circle` units round) from III and figure eights (`eight`: half
       * its width and height) from IV. They fly at `speed` units a second.
       * The drop is cut into a slot for each bird; it lives inside its own.
       * Spread like the branches so there's always a way down: a bird's
       * whole path, with everything within `near` units above or below it,
       * leaves a branch's `passage`, and so does it with the nearest thing
       * above and below. It first tries `tries` places `keepOff` clear of
       * the branches' heights (then the same again over them). Claude's
       * calls (the patterns).
       */
      bird: {
        halfW: 7,
        halfH: 4,
        from: { hover: 1, patrol: 1, circle: 3, eight: 4 } as Readonly<
          Record<'hover' | 'patrol' | 'circle' | 'eight', MgTier>
        >,
        bob: 3,
        bobSec: 1.4,
        patrol: [20, 42] as const,
        circle: [12, 18] as const,
        eight: { w: [22, 36] as const, h: [7, 11] as const },
        speed: [30, 48] as const,
        near: 40,
        keepOff: 6,
        tries: 40,
      },
      /** A hit: no more hits for `invulnSec`, knocked sideways at `knock`. */
      hit: { invulnSec: 1, knock: 110 },
      /**
       * Gusts (Tier III and up): about every `everySec` seconds (± `jitter`),
       * for `sec`, pushing this hard; planned for the longest fall there
       * could be, plus `spareSec`.
       */
      gust: { everySec: 3.5, jitter: 0.3, sec: 0.9, accel: 270, spareSec: 4 },
      /** Standing on the ledge before the jump, and a moment after landing. */
      readySec: 0.9,
      landedSec: 1.5,
      /**
       * The camera keeps the hiker `above` units below the top of the view
       * (from `top`, under the HUD) and stops with the landing at `groundAt`.
       * The faster the fall, the higher the hiker rides, to see more coming:
       * `above` at Tier I's fall, down to `aboveFast` at Tier V's (in
       * between by the fall speed). At Tier V that's about 1.1 s of warning
       * instead of 0.8. Claude's call.
       */
      camera: { top: 20, above: 50, aboveFast: 14, groundAt: 158 },
      /**
       * The way down (`pileJump/ways.ts`): worked out with a hiker steering
       * at `share` of their top speed, so a person has some to spare. A
       * bird only goes where it leaves one. Claude's call.
       */
      way: { share: 0.7, grow: 4 },
      /**
       * The demo's bot: it works out the way down keeping the first of
       * `room` (units) round everything that still leaves one, then looks
       * `planSec` ahead along it from where it is (give or take `slack`
       * units), keeping `clearance` inside it, and steers for the way
       * `leadSec` ahead, with gain `kp`, holding still within `deadband`
       * and leaning `lean` (units a second) into a gust. It aims up to
       * `aimOff` of the target's width off its middle.
       */
      bot: {
        room: [10, 6, 3] as const,
        planSec: 0.6,
        leadSec: 0.15,
        slack: 2,
        clearance: 8,
        kp: 7,
        deadband: 12,
        lean: 20,
        aimOff: 0.2,
      },
      /** The still: this far into the first hiker's turn. */
      stillSec: 2.4,
    },

    /**
     * Leaf Raker (52-gallery-dodge-biome-games-and-muffin.md, section 4.2;
     * 53-dec-7-fixes-games-and-dodge-weather.md, section 15): one rake for
     * the party. The first hiker in line walks a lawn and rakes everyone's
     * leaves (each hiker's in their color) onto the tarp in its corner. The
     * rake points the way the pointer is from the screen's middle; leaves
     * its head touches move with it. By tier: each hiker's leaves to get on
     * the tarp (`goal`), the plain leaves in the way, gusts every so many
     * seconds (0: none) and whether leaves near the tarp's edge can blow off
     * in a gust.
     *
     * TODO(wyatt): 53 section 15's numbers: [6, 7, 8, 9, 10] leaves each,
     * time [30] s plus [10] s a hiker. 52 section 4.2's: gusts every
     * [6, 5, 4] s from Tier III, the tarp's edge from Tier IV, reach [26]
     * units, walk [70] units a second. The plain leaves, the extra of each
     * color and every other number here are Claude's calls (first guesses).
     */
    leafRaker: {
      tiers: {
        1: { goal: 6, plain: 6, gustEvery: 0, edge: false },
        2: { goal: 7, plain: 8, gustEvery: 0, edge: false },
        3: { goal: 8, plain: 10, gustEvery: 6, edge: false },
        4: { goal: 9, plain: 12, gustEvery: 5, edge: true },
        5: { goal: 10, plain: 14, gustEvery: 4, edge: true },
      } as Readonly<
        Record<MgTier, { goal: number; plain: number; gustEvery: number; edge: boolean }>
      >,
      /** The clock: `base` seconds, plus `perHiker` for each hiker. TODO(wyatt): [30] s + [10] s. */
      time: { base: 30, perHiker: 10 },
      /** Each hiker's leaves on the lawn: their goal and this many extra. Claude's call. */
      extra: 2,
      /** The hiker walks this fast (scene units a second). TODO(wyatt): [70]. */
      walk: 70,
      /** From the hiker's middle to the rake head's middle. TODO(wyatt): [26]. */
      reach: 26,
      /** The screen's middle: the rake points the way the pointer is from here (53, section 15). */
      middle: { x: 160, y: 120 },
      /** Where the leaves' middles stay: under the HUD, above the hint. A first guess. */
      lawn: { left: 6, right: 314, top: 30, bottom: 188 },
      /** Where the hiker's middle (at hand height) stays. A first guess. */
      hikerBox: { left: 10, right: 310, top: 34, bottom: 178 },
      /** Where the raker starts: the lawn's middle. A first guess. */
      start: { x: 150, y: 116 },
      /**
       * The tarp, top right (the mock-up's): a leaf counts while its middle
       * is on it. It reaches past the lawn's top and right edges, so a leaf
       * pushed into its corner stays on it.
       */
      tarp: { x: 238, y: 28, w: 77, h: 50 },
      /**
       * Scattering the leaves: at least `tarpGap` off the tarp, `startGap`
       * from where the hiker starts, `edge` in from the lawn's edges (room
       * to get behind them) and `spacing` apart (`tries` each). A first guess.
       */
      scatter: { tarpGap: 14, startGap: 30, edge: 14, spacing: 9, tries: 40 },
      /** A leaf's size for the rake (its middle's reach). A first guess. */
      leafR: 6,
      /** The rake's head: `half` its width each way, `thick` through. A first guess. */
      head: { half: 9, thick: 2 },
      /** How close a leaf can be to the head's face and still move along with it. A first guess. */
      grip: 1.5,
      /**
       * A leaf against the face moves along with it unless the head pulls
       * away faster than this share of how far it moved. A first guess.
       */
      carrySlack: 0.2,
      /** The rake turns toward the pointer this fast (radians a second). A first guess. */
      turnRate: 14,
      /** A pointer this close to the screen's middle leaves the rake where it is. A first guess. */
      minAim: 6,
      /**
       * Gusts (Tier III and up) blow each loose leaf `dist` units (a range),
       * up to `spread` radians off the gust's way, slowing at `drag` a second
       * and stopping under `stopSpeed`; the wind shows for `sec`. A first guess.
       */
      gust: { dist: [10, 24] as const, spread: 0.5, drag: 4, sec: 0.9, stopSpeed: 0.5 },
      /** From Tier IV, leaves this close to the tarp's edge can blow off. A first guess. */
      edgeBand: 10,
      /** The longest step the physics takes (seconds), so the head can't skip a leaf. */
      maxStep: 1 / 120,
      /** Rake sounds at most this often (seconds). A first guess. */
      catchGapSec: 0.35,
      /** The words at the end ("ENOUGH LEAVES!", "TIME'S UP!") stay this long. */
      doneSec: 1.5,
      /**
       * The demo's bot: it stands `gap` past touching a leaf, arrives
       * within `arrive`, turns the rake to within `turnTol` radians, rakes
       * until the leaf is `depth` inside the tarp, and weighs a leaf's stroke
       * `pushWeight` against the walk to it (each score up to `jitter` worse
       * at random).
       * A walk to a leaf taking `slackSec` longer than it should is given up,
       * and that leaf left for `skipSec`. After a stroke it steps back for up
       * to `backOffSec`; it gives up turning the rake after `swingSec`, and
       * a leaf it hasn't touched for `lostSec`. It points the rake `aimAhead`
       * units out.
       */
      bot: {
        gap: 4,
        arrive: 4,
        turnTol: 0.2,
        depth: 14,
        pushWeight: 0.7,
        jitter: 0.3,
        slackSec: 1.5,
        skipSec: 4,
        backOffSec: 1.5,
        swingSec: 1,
        lostSec: 0.4,
        aimAhead: 50,
      },
      /** The still: the bot rakes this long first. */
      stillSec: 4,
    },

    /**
     * The count-in (59-injuries-slots-and-black-diamond.md, section 4): after
     * Line up, the games with `countIn` sit still while 3, 2, 1 and GO! show
     * in the middle of the scene, in Edit Undo at `fontPx` scene px. Each
     * number pops in (scale `popFrom` to 1 over `popSec`) and is up for
     * `numberSec` in all; GO! is up `goSec`, then the game runs.
     * TODO(wyatt): [75] px, [1.4] to 1 over [0.15 s], [0.6 s] a number, GO! [0.4 s].
     */
    countIn: { fontPx: 75, popFrom: 1.4, popSec: 0.15, numberSec: 0.6, goSec: 0.4 },
  },

  /** Screen timings (Nov 14 update). */
  /**
   * Sound (32-audio-system.md, Phase 12). The files are mastered at their
   * levels already, so a sound plays at 1.0 unless the manifest says
   * otherwise.
   */
  audio: {
    /**
     * Settings → Sound: the starting levels, 0 to 1 (the Sound effects slider
     * sets the ui, sfx and minigame buses). TODO(wyatt): Master [0.8], Music
     * [0.6], Ambience [0.7], Sound effects [0.8].
     */
    defaults: { master: 0.8, music: 0.6, ambience: 0.7, effects: 0.8 },
    /**
     * Phone mode's sound runs at this sample rate (75-phone-memory-for-real.md,
     * section 2): every decoded song and sound is half the size of 48 kHz.
     * TODO(wyatt): listen on the phone; 32000 if it sounds dull.
     */
    phoneSampleRate: 24000,
    /**
     * Decoded sounds kept at most (MB, length × channels × 4) before the least
     * recently played go (75, section 3). Sounds playing now and pinned ones
     * stay. TODO(wyatt): [24] MB on a phone, [96] MB on a computer.
     */
    soundBudgetMb: { phone: 24, computer: 96 },
    /**
     * A sound shorter than this (s), from one of the title's common groups
     * (`ui.`, `select.`, `card.` …), is pinned: never let go (75, section 3).
     * TODO(wyatt): [1.5 s].
     */
    pinSec: 1.5,
    /**
     * After a sudden ending, the reopened hike's toast stays this long (s),
     * with its PLAY MUSIC button (75, section 6). TODO(wyatt): [8 s], mine; the
     * spec gives no time.
     */
    suddenToastSec: 8,
    /**
     * The music player (section 5). Crossfades in seconds: a piece's
     * versions at dusk and dawn, and for weather; a new piece, starting on
     * the next bar line. Wind sweeps a low-pass between two frequencies;
     * heat wobbles the pitch; a minigame's last seconds play faster.
     * Ducking under a window over the map and under stingers (a stinger
     * whose length isn't known yet ducks `stingerSec`). TODO(wyatt): [8 s],
     * [4 s], [2 s]; [1200–4000 Hz] over [6 s]; [±8 cents] at [0.2 Hz]; the
     * last [10 s] at [1.06]; [−3 dB] and [−6 dB].
     */
    music: {
      /** `cut`: a scene that stops the old piece at once (the Woods Monster; 84, section 6). */
      fade: { dayNight: 8, weather: 4, piece: 2, cut: 0.03 },
      /**
       * Only what plays stays decoded (75-phone-memory-for-real.md, section 1):
       * a piece that faded out goes this long (s) after its fade, and a
       * preloaded piece that hasn't started goes after `preloadDropSec`.
       * TODO(wyatt): [1 s] and [30 s].
       */
      fadeHoldSec: 1,
      preloadDropSec: 30,
      wind: { lowHz: 1200, highHz: 4000, sweepSec: 6 },
      heat: { cents: 8, hz: 0.2 },
      hurry: { lastSec: 10, rate: 1.06 },
      /** Rain plays Premonition from this biome on (40-music-placeholders.md, section 4.1). */
      highRainFrom: 'alpine' as BiomeId,
      duckDb: { window: -3, stinger: -6 },
      stingerSec: 3,
      stingers: [
        'levelUp',
        'mg.passed',
        'mg.failed',
        'map.checkpoint',
        'day.morning',
        'day.night',
        'hike.start',
        'wonder.open',
      ],
    },
    /**
     * A random change of pitch (± this fraction) and volume (± dB) on sounds
     * with versions and on footsteps, so repeats don't sound copied. Never on
     * a sound that sets its own rate. TODO(wyatt): [±3%] and [±1 dB].
     */
    jitter: { pitch: 0.03, volumeDb: 1 },
    /**
     * How many sounds play at once. Over a limit, the oldest stops.
     * TODO(wyatt): [3] of the same sound ([2] footsteps, [4] ticks and
     * brushing), [24] in all, and the same sound can't start twice within
     * [30 ms].
     */
    limits: { perSound: 3, footsteps: 2, ticks: 4, total: 24, retriggerMs: 30 },
    /** A sound still loading after this long (ms) is dropped rather than played late. */
    lateMs: 250,
    /** A sound for each resource gained, at most this many per action, this far apart. TODO(wyatt): [3] and [70 ms]. */
    resources: { max: 3, gapMs: 70 },
    /**
     * The night event: its creature's own sound comes this long (s) after the
     * group's sting; when nobody is hit, `night.good` ends it after this long.
     * TODO(wyatt): [0.6 s]; the end is a first guess.
     */
    night: { creatureDelaySec: 0.6, endDelaySec: 1.8 },
    /**
     * Hiker voices (36-phase-12b.md, section 10): at most one every `gapSec`,
     * at `volume`. TODO(wyatt): [1.5 s], [70%].
     */
    voices: { gapSec: 1.5, volume: 0.7 },
    /** Dodge's warning sound plays at most once every `warnGapSec`. TODO(wyatt): [0.4 s]. */
    dodge: { warnGapSec: 0.4 },
    /** The TrailMate hum fades in and out over this long. TODO(wyatt): [0.4 s]. */
    tmHum: { fadeSec: 0.4 },
    /** Wrong Turn: the needle's ratchet ticks every this many degrees ("every few degrees"). A first guess. */
    compassTickDeg: 10,
    /** Spooky Ghost!: the heartbeat plays while sanity is under this share. A first guess. */
    lowSanity: 0.35,
    /** Sketchy Bridge: it creaks this many times on the way from whole to broken. A first guess. */
    bridgeCreaks: 8,
    /** Crossroads: each arrow of the row blips this far apart (s) as the row shows. A first guess. */
    arrowGapSec: 0.12,
    /** Sleeping Bear: a tiptoe every this many seconds while a hiker sneaks. A first guess. */
    tiptoeSec: 0.45,
    /** A card's reveal chimes come this far apart (ms) after its flip. TODO(wyatt): [90 ms]. */
    revealGapMs: 90,
    /**
     * Scavenging: each card's deal sound this far apart (s), and several
     * flips (Flip all) this far apart (s). TODO(wyatt): [0.16 s] and [0.3 s].
     */
    dealGapSec: 0.16,
    flipGapSec: 0.3,
    /**
     * Footsteps while a token walks along a line: a step every this many ms
     * (people, dogs and cats, plush), cats at this level, panned from −pan at
     * the screen's left edge to +pan at its right. TODO(wyatt): [300], [200]
     * and [340 ms], [60%], [0.6].
     */
    footsteps: { stepMs: { people: 300, paws: 200, plush: 340 }, catVolume: 0.6, pan: 0.6 },
    /**
     * A moving token walks along its line for this long (s) (Wyatt: about a
     * second); reduced motion jumps, and the steps still play. TODO(wyatt): [1 s].
     */
    walkSec: 1,
    /**
     * Ambience (section 4). The bed crossfades over `bedFadeSec` at dusk and
     * dawn (`placeFadeSec` when the place changes: title, trail, station);
     * layers fade over `layerFadeSec`. One-shots come every so many seconds
     * ([min, max]), panned ±pan, at a random level. TODO(wyatt): [6 s],
     * [3 s], Meadow [6–14 s], Boreal Forest [5–12 s], Alpine [12–25 s], night
     * [10–25 s], the far wolf about every [4 min], thunder [40–120 s], pan
     * [0.8], level [0.4–1.0]; the place fade is a first guess.
     */
    ambience: {
      bedFadeSec: 6,
      placeFadeSec: 1.5,
      /**
       * The menu's biome sounds play quieter than on the trail, as the title's
       * did: the bed and the one-shots times this (46-menu-and-trail-passes.md,
       * section 7). TODO(wyatt): [0.6].
       */
      titleVolume: 0.6,
      /**
       * Black Diamond's areas (56-custom-black-diamond-and-shop.md, section
       * 11.4): the Ashes' quieter Boreal Forest night bed, the Embers' Lava
       * Lands beds, and the Blaze's louder. TODO(wyatt): the volumes are mine.
       */
      nightmareVolume: [0.6, 0.8, 1] as readonly number[],
      layerFadeSec: 3,
      dayEvery: {
        meadow: [6, 14] as [number, number],
        rainforest: [5, 12] as [number, number],
        alpine: [12, 25] as [number, number],
      },
      nightEvery: [10, 25] as [number, number],
      /** A gull on the Oregon Coast by day (44-phase-12g.md, section 11). TODO(wyatt): every [8–20 s]. */
      gullEvery: [8, 20] as [number, number],
      wolfEvery: [180, 300] as [number, number],
      thunderEvery: [40, 120] as [number, number],
      pan: 0.8,
      volume: [0.4, 1] as [number, number],
      /**
       * No ambience during a minigame (36-phase-12b.md, section 8): from Play
       * to the end screen it fades to `minigameDuck` (silence) over
       * `minigameFadeSec`, and back after. TODO(wyatt): [0.4 s].
       */
      minigameDuck: 0,
      minigameFadeSec: 0.4,
    },
    /** Settings → Sound: how quickly (s) a new level or the mute takes effect. */
    levelRampSeconds: 0.05,
  },
  ui: {
    /**
     * The Art gallery's sections (76-daily-paths-geocache-and-gallery.md,
     * section 5): the section buttons' height, an item card on its tile and
     * in its big view, and a trait badge on its tile (stage px); how long an
     * unseen tile's hint stays beside the count after it shakes (ms).
     * TODO(wyatt): the spec's [44], [112], [260] and [58]; hintMs is Claude's.
     */
    artGallery: { chipPx: 44, itemCardPx: 112, itemBigPx: 260, traitBadgePx: 58, hintMs: 1800 },
    /**
     * Injury diamonds (55-medium-fixes-caps-and-the-shop.md, section 3): a
     * taken one's side in pixels on the party frames (was 10).
     */
    injuryDiamond: { size: 12 },
    /**
     * The party frames' pack counts while something is dragged (55, section
     * 4): how long the badges fade in and out (s), and the refused drop's
     * shake (s and px). Claude's numbers.
     */
    dragCounts: { fade: 0.18, shake: 0.35, shakePx: 6 },
    /**
     * The night event window's trailcam stamp (48-hikers-games-and-gallery.md,
     * section 8): the temperature in snow and in a heatwave, otherwise the
     * biome's night temperature (°F) moved by the weather and a seeded few
     * degrees either way; the time between 11 PM (`fromHour`) and 4 AM, seeded;
     * the moon's phase by the night (an 8-night cycle). Claude's guesses past
     * the spec's 34 and 88. TODO(wyatt): every number.
     */
    trailcam: {
      snowF: 34,
      heatwaveF: 88,
      rainF: -3,
      windF: -5,
      jitterF: 3,
      biomeF: {
        meadow: 50,
        oregonCoast: 48,
        highDesert: 41,
        lakeCountry: 46,
        borealForest: 38,
        marshland: 55,
        paintedHills: 45,
        autumnHardwoods: 44,
        alpine: 30,
        lavaLands: 62,
        glacierFields: 22,
        nightmareLands: 70,
      } as Readonly<Record<string, number>>,
      fromHour: 23,
      spanMinutes: 300,
      moonNights: 8,
    },
    /**
     * The bear jumpscare (48-hikers-games-and-gallery.md, sections 7 and 11),
     * in seconds from the catch: the screen dims over `dimSec`, goes black for
     * `blackSec`, the bear lunges in from `lungeFrom` past `overshoot` to full
     * size over `lungeSec` (a hard shake of `shakePx`), the four claws slash
     * from `slashAtSec`, `slashGapSec` apart and `slashSec` each (another
     * shake), it holds to `holdUntilSec`, then dissolves to black with a 4 × 4
     * ordered dither over `dissolveSec`. With Jump scares off, the bear's face
     * shows still for `offStillSec`, with only the roar.
     * TODO(wyatt): every number (Claude's timing, after the preview video).
     */
    jumpscare: {
      dimSec: 0.25,
      blackSec: 0.08,
      lungeSec: 0.26,
      lungeFrom: 0.55,
      overshoot: 1.12,
      slashAtSec: 0.54,
      slashGapSec: 0.03,
      slashSec: 0.1,
      holdUntilSec: 1.5,
      dissolveSec: 0.45,
      shakePx: 7,
      offStillSec: 1,
      /** The claws sheet's frames (320 × 240 each, side by side). */
      clawFrames: 7,
    },
    /**
     * The Gallery's Minigames tab (48-hikers-games-and-gallery.md, section
     * 10.2): stills `columns` across, and a hovered still plays its demo after
     * `hoverSec`. TODO(wyatt): [5] and [0.4 s].
     */
    gallery: { columns: 5, hoverSec: 0.4 },
    /**
     * The card reveal's name ribbon (49-tutorial-gallery-and-rewards.md,
     * section 8.3): a long name shrinks from 22 px down to this before it
     * would cut off. TODO(wyatt): [14 px].
     */
    ribbon: { maxFontPx: 22, minFontPx: 14 },
    /**
     * The skill tree's level boxes (47-opportunities-and-new-challenges.md,
     * section 15.2): a learned level's text at this strength, a later one's
     * at this. TODO(wyatt): [55%] and [70%].
     */
    levelBoxes: { learnedText: 0.55, laterText: 0.7 },
    /**
     * The card reveal (47-opportunities-and-new-challenges.md, sections 3.1
     * and 3.4), in seconds from the hiker landing (`map.challengeLand`, which
     * plays `audio.walkSec` after the challenge opens): the "!" pops at
     * `bangAtSec`, scaling 0 → `bangScale` → 1 over `bangPopSec`, and the
     * music stops over `musicStopSec`; the card deals at `dealAtSec` over
     * `dealSec`, tilted `dealTiltDeg` and settling to 0°; it flips at
     * `flipAtSec` over `flipSec`, and the game's music starts as it ends;
     * CLICK TO OPEN fades in `hintAfterSec` later; the map dims to `dim`; a
     * click lifts the card into the window over `liftSec`.
     * TODO(wyatt): [0.15], [0.2], [1.25], [0.08], [0.5], [0.35], [−8°],
     * [0.95], [0.3], [55%], [1 s], [0.35 s].
     */
    cardReveal: {
      bangAtSec: 0.15,
      bangPopSec: 0.2,
      bangScale: 1.25,
      musicStopSec: 0.08,
      dealAtSec: 0.5,
      dealSec: 0.35,
      dealTiltDeg: -8,
      flipAtSec: 0.95,
      flipSec: 0.3,
      dim: 0.55,
      hintAfterSec: 1,
      liftSec: 0.35,
      /**
       * Claude's guesses (not in the spec): a Split Path's second card deals
       * this long after the first; the face-up card bobs this many px over
       * this many seconds; the "!" shakes this many px.
       * TODO(wyatt): [0.08 s], [5 px], [2.4 s], [3 px].
       */
      splitGapSec: 0.08,
      bobPx: 5,
      bobSec: 2.4,
      shakePx: 3,
      /**
       * The Woods Monster's entrance (84-woods-monster-entrance-gift-and-song.md,
       * section 2; its mock-up's numbers, docs/mockups/dec22c/entrance.html),
       * in seconds from the landing. Each version's steps, from and to: the
       * VHS screen comes (`vhs`) and his song starts, the card trembles, his
       * arms reach in, the hand closes (`grab`) and pulls (the card off the
       * right side; the gift's: torn in two), he rises, blinks and finishes
       * rising, his eyes flare, his two lines slam in, and then he waits for
       * a press (`wait`) or makes room for the tomes (`hold`, `tomes`, each
       * [0.12] s after the last).
       * TODO(wyatt): every number here is spec 84's or its mock-up's.
       */
      monster: {
        dodge: {
          vhs: [2.45, 3.05] as const,
          tremble: 2.45,
          reach: [2.9, 3.25] as const,
          grab: 3.25,
          pull: [3.6, 4.05] as const,
          rise1: [4.7, 6.8] as const,
          blink: [7.0, 7.14] as const,
          rise2: [7.25, 8.5] as const,
          flare: [8.5, 8.9] as const,
          line1: 8.75,
          line2: 9.15,
          wait: 10.3,
        },
        gift: {
          vhs: [2.2, 2.8] as const,
          tremble: 2.2,
          reach: [2.6, 2.95] as const,
          grab: 2.95,
          pull: [3.25, 3.85] as const,
          rise1: [4.3, 6.1] as const,
          blink: [6.25, 6.38] as const,
          rise2: [6.5, 7.6] as const,
          flare: [7.6, 8.0] as const,
          line1: 7.85,
          line2: 8.2,
          wait: 9.6,
        },
        /** The words: how long a line slams in, and each color shows. */
        slamSec: 0.16,
        colorSec: 0.3,
        /** PRESS ANY BUTTON blinks: on, then off. */
        promptOnSec: 0.5,
        promptOffSec: 0.5,
        /** The press: the screen glitches out, then the static clears over his Dodge. */
        glitchSec: 0.5,
        clearSec: 0.4,
        /**
         * The gift: each tome rises over `tomeSec`, `tomeGapSec` apart, while
         * he looms up `loomPx`. After a pick: it glides to the middle, the
         * result shows, and then he sinks and the VHS clears (from and how long).
         */
        gifts: {
          loomPx: 170,
          tomeSec: 0.7,
          tomeGapSec: 0.12,
          glideSec: 0.3,
          resultSec: 0.45,
          sink: [2.25, 0.8] as const,
          vhsOut: [2.55, 0.8] as const,
        },
        /**
         * The VHS screen (section 2.4): the map's copy blurred, greyed and
         * tinted, in slices that wobble, a band rolling down it, grain and
         * scan lines. It's drawn at `scale` of the stage's size, this often.
         */
        vhsLook: {
          tint: { dodge: '#B3261E', gift: '#2F6FA8' },
          blurPx: 3,
          grey: 0.7,
          dark: 0.38,
          slicePx: 8,
          band: { px: 90, pxPerSec: 150 },
          grain: 0.16,
          grainFps: 15,
          scanLines: 0.32,
          scale: 0.5,
          fps: 30,
          lighterFps: 12,
        },
      },
    },
    /**
     * The crash guard (68-hike-lag-and-crashes.md, section 5): a busy marker
     * left behind less than `freshMin` minutes ago means the page closed while
     * a heavy moment was on screen, so the game picks up there in its lightest
     * form. Where there's no CONTINUE button to sit under (the night's reel,
     * the summit, a pack opening), its line shows as a note for `noteSec`.
     */
    crashGuard: {
      freshMin: 10, // TODO(wyatt): [10], spec 68 §5
      noteSec: 6, // TODO(wyatt): Claude's guess, [6 s] ("a few seconds"), spec 68 §5
    },
    /**
     * Crash breadcrumbs (74-stamps-daily-and-pass-and-play.md, section 5.3):
     * where the game was is written this often (s) while a hike or the
     * station is open, and on every screen change. TODO(wyatt): [1], spec 74 §5.3.
     */
    crumbs: { everySec: 1 },
    /**
     * A recipe slot that takes several resources shows each in turn, this
     * long apiece, with a quick fade (39-phase-12c.md, #13; Claude's idea).
     * TODO(wyatt): [1.5 s].
     */
    recipeCycleMs: 1500,
    /**
     * After the pick in a crafting deal (44-phase-12g.md, section 6.2): the
     * cards not flipped turn over this far apart, each with the flip sound at
     * this volume; then it waits for CONTINUE. TODO(wyatt): [180 ms], [35%].
     */
    craftReveal: { gapMs: 180, flipVolume: 0.35 },
    /**
     * Gains and losses by the party frames (42-phase-12e.md, section 1): a
     * strip holds [2.5 s] plus [0.3 s] for each chip after the first; several
     * for one hiker come [0.4 s] apart. A drop that can't be given shows why
     * on the frame for [2.5 s]. TODO(wyatt): first guesses.
     */
    strips: { holdMs: 2500, perChipMs: 300, gapMs: 400, outMs: 450, noteMs: 2500 },
    /** SLEEP ALL shows at night while at least this many hikers haven't acted (42-phase-12e.md, section 6). TODO(wyatt): [2]. */
    sleepAllFrom: 2,
    /**
     * The side grid's action buttons (Actions setting: Side grid) at this
     * share of their old size (39-phase-12c.md, #18). Text keeps a readable
     * floor. TODO(wyatt): [80%].
     */
    sideGridScale: 0.8,
    /**
     * Weather on the map (41-phase-12d.md, section 6; the prototype's
     * weather.js). Stage pixels and seconds. It fades in and out over
     * `fadeSec`. Rain: `drops` streaks at full (speeds, lengths, the slant),
     * a cool wet `tint` and `rings` opening on the land. Snow: `flakes`
     * drifting and swaying, a pale `veil`, and a dusting that builds up over
     * `dustSec` (to `dustMax`) and melts over `meltSec`. Wind: `swirls` and
     * `leaves`. Heat wave: a warm `tint` with warmer `edge`s, the land's
     * shimmer (`shimmerPx`, drawn by the land itself) and rising `lines`.
     * `light`: the Light setting's share of the particles (no shimmer).
     * `night`: the particles at night.
     * TODO(wyatt): [2.5 s], [520], [20%], [320], [40 s], [12], [64],
     * [2.4 px], [70%]; the rest are the prototype's.
     */
    mapWeather: {
      fadeSec: 2.5,
      rain: {
        drops: 900,
        speed: [620, 900] as const,
        len: [14, 30] as const,
        slant: 0.28,
        tint: 0.3,
        rings: 14,
        /**
         * 42-phase-12e.md, section 8: an overcast shade. A grey tint, the map
         * under it a little greyer and darker, and soft cloud shadows drifting
         * across. TODO(wyatt): [900] drops, [0.3] tint, [72%] colour, [93%]
         * light, [6] cloud shadows at [0.12], drifting [14 px] a second.
         */
        overcast: { saturate: 0.72, brightness: 0.93, clouds: 6, cloudAlpha: 0.12, cloudSpeed: 14 },
      },
      snow: {
        flakes: 320,
        speed: [26, 64] as const,
        size: [1.6, 4.2] as const,
        sway: 18,
        veil: 0.1,
        dustMax: 0.32,
        dustSec: 40,
        meltSec: 8,
      },
      wind: { swirls: 12, leaves: 64, speed: [280, 440] as const },
      /**
       * 42-phase-12e.md, section 8: more orange. TODO(wyatt): [0.22] tint,
       * [0.34] at the edges, the map under it [20%] sepia and [115%] colour.
       */
      heat: {
        tint: 0.22,
        edge: 0.34,
        shimmerPx: 2.4,
        lines: 18,
        warm: { sepia: 0.2, saturate: 1.15 },
      },
      light: 0.5,
      night: 0.7,
    },
    /**
     * The Oregon Coast's waves (55-medium-fixes-caps-and-the-shop.md, section
     * 1), in world pixels and seconds. The band is built from the painted
     * sea's own outline on a `maskPx` grid, with a distance-from-shore field
     * over the water.
     * - Surf: `fronts` wave fronts, each a line of that field, rolling in from
     *   `reachPx` out to the shore in `periodSec` (so one lands every
     *   `periodSec / fronts`). Each is a `soft` pale line with a `crest` that
     *   fades in over `fadeIn` of its run, brightens from `crest.far` to
     *   `crest.near` as it nears the shore, and fades over the last
     *   `fadeOut`. The fronts are drawn from lines worked out every
     *   `levelStepPx`.
     * - The `foam` line `atPx` from the water's edge, breathing between its
     *   two alphas and brightest as a front lands.
     * - The sand darkens up to `wet.reachPx` in as each wave pulls back.
     * - Wavelets: one per `waveletArea` px² of open sea beyond the surf,
     *   `length` long; each drifts east `drift.px` a second (times the
     *   ripples' wind factor in wind weather) over a `drift.runPx` run, fading
     *   in and out, and bobs `bob.px` over `bob.sec`. They fade in over
     *   `fade.inPx` past the surf, and from `fade.near` to `fade.far` over
     *   `fade.outPx` further out. Light: `light` of them.
     * TODO(wyatt): [3] fronts and 1 per [7000] px² are the spec's; the rest
     * are Claude's first guesses.
     */
    coastWaves: {
      maskPx: 4,
      fronts: 3,
      reachPx: 96,
      periodSec: 7.5,
      levelStepPx: 1.5,
      soft: { width: 7, alpha: 0.16 },
      crest: { width: 1.8, far: 0.3, near: 0.85 },
      fadeIn: 0.15,
      fadeOut: 0.15,
      foam: { atPx: 2, width: 1.6, alpha: [0.5, 0.85] as const },
      wet: { reachPx: 12, alpha: 0.27 },
      waveletArea: 7000,
      length: [10, 18] as const,
      waveletWidth: 1.4,
      drift: { px: 16, runPx: 48 },
      bob: { px: 1.5, sec: 2.6 },
      fade: { inPx: 24, outPx: 480, near: 0.85, far: 0.3 },
      light: 0.5,
    },
    /**
     * The UI overhaul (35-ui-overhaul.md). Sizes are stage pixels (the
     * prototype's 1440 × 900 numbers times 10/9).
     */
    /**
     * The big DONE at the bottom middle once a co-op player has nothing left
     * to do (97-co-op-changes.md, section 3.1). Its size is in
     * `BigDoneButton.module.css`: [360] × [84], the label at [34] px.
     * - `showMs`: how long after the last action it comes, so it never flashes
     *   up before a challenge opens. TODO(wyatt): 500, Claude's call.
     * - `longFrom`: a label with more letters than this is drawn smaller
     *   (DONE · MOM'S TURN). TODO(wyatt): 8, Claude's call.
     */
    bigDone: { showMs: 500, longFrom: 8 },

    overhaul: {
      /**
       * A stat change floats up for this long (ms); the bar's ghost drains
       * over 0.35 s after it (in CSS). TODO(wyatt): [1.1 s] and [0.35 s].
       */
      floatMs: 1100,
      /** The selected tag slides out this far (stage px). TODO(wyatt): [8 px]. */
      selectedSlide: 9,
      /**
       * The action wheel (section 4): the arc's radius and the buttons' size
       * (stage px), the delay between buttons popping out (ms), how far the
       * arc sits off the token's middle, and the room the bubble needs above
       * it (near the top edge it opens below). TODO(wyatt): radius [122 px]
       * and buttons [54 px] at the prototype's size (136 and 60 here), and
       * [28 ms] apart; the rest are first guesses.
       */
      /**
       * The round wheel (42-phase-12e.md, section 9): the ring's radius and
       * the buttons' sizes. TODO(wyatt): [150 px]; big [70], normal [54],
       * small [44]. Mine: the stagger, the bubble's room above the ring, and
       * the margins the map scrolls to keep the ring inside the view (under
       * the top bar, over the map tools, a button's name).
       */
      wheel: {
        radius: 150,
        sizes: { big: 70, normal: 54, small: 44 },
        staggerMs: 28,
        bubbleRoom: 96,
        fit: { top: 80, bottom: 80, side: 16, label: 24 },
      },
      /**
       * Scavenging (section 5): each card lands with a random tilt (± degrees)
       * and height (± px); a flip pops over this long (ms); the NEEDED ribbon
       * shows this long after the flip (ms); after a take, the window stays
       * this long (ms) while the rest fall away. TODO(wyatt): [±4°], [±8 px]
       * (9 stage px), [0.38 s]; the ribbon's 0.26 s and the 0.8 s are from
       * the prototype.
       */
      /**
       * After taking an item find, its TrailMate card shows this long before
       * it flies to the pack (36-phase-12b.md, section 8). TODO(wyatt): [1.2 s].
       */
      itemRevealMs: 1200,
      deal: { tiltDeg: 4, heightPx: 9, popMs: 380, ribbonMs: 260, leaveMs: 800 },
      /**
       * The brush reveal: the cover's canvas size, the brush's width on it
       * (the prototype's 64 px on its 316 px canvas), a brushing sound every
       * so many ms of movement, and the share that has to be clear before the
       * rest blows away. TODO(wyatt): [64 px], [110 ms], [50%].
       */
      brush: { canvasPx: 316, brushPx: 64, soundMs: 110, clearShare: 0.5 },
      /**
       * Crafting (section 6): the bench shows at least this many slots and
       * holds up to `maxSlots`; a recipe fills itself one resource every
       * `fillGapMs`, each flying `flyMs`; crafting hops the resources in
       * (`hopMs`), then three hammer hits `hammerGapMs` apart. TODO(wyatt):
       * [10] slots, [0.08 s] apart, hits [0.25 s] apart; the rest are the
       * prototype's.
       */
      craft: {
        slotsShown: 6,
        maxSlots: 10,
        fillGapMs: 80,
        flyMs: 240,
        hopMs: 300,
        hammerGapMs: 250,
        newMs: 1500,
      },
      /**
       * The night camp recap (36-phase-12b.md, section 5): after `startMs`
       * the strip of nights slides over `rollMs` to tonight; the XP chips
       * come in `chipGapMs` apart, then the day's total. The bar fills
       * smoothly, `fillMsPerXp` an XP but at least `fillMinMs`, its
       * `xp.fill` loop rising from 1 to `fillRate`; a level-up holds
       * `levelMs` before the bar fills again from 0. The screen is a navy
       * cover at `cover` (`coverSolid` where the browser can't blur).
       * TODO(wyatt): [1.1 s], [70 ms] an XP, at least [0.3 s], [1.6],
       * [1.2 s], [45%], [85%]; the rest are the prototype's.
       */
      camp: {
        startMs: 700,
        rollMs: 1100,
        chipGapMs: 90,
        todayMs: 600,
        fillMsPerXp: 70,
        fillMinMs: 300,
        fillRate: 1.6,
        levelMs: 1200,
        buttonsMs: 400,
        cover: 0.45,
        coverSolid: 0.85,
        fireflies: 26,
        dealGapMs: 110,
        /**
         * The level-up reel (44-phase-12g.md, section 14.3), stage px and
         * seconds. It opens `afterStampMs` after a PARTY LEVEL stamp; a
         * special lands, then the reel spins again after `againMs`.
         * TODO(wyatt): every bracketed number in 14.3.
         */
        reel: {
          afterStampMs: 900,
          width: 1080,
          height: 176,
          tileW: 128,
          tileH: 140,
          gap: 12,
          /** Tiles in the strip, drawn from the roll's own odds. */
          tiles: 90,
          speed: 2600,
          hintAfterSec: 4,
          stopSec: 2.4,
          /** It lands about this many tiles on from where STOP was pressed. */
          landTiles: 26,
          settleSec: 0.26,
          againMs: 2200,
          /** Reduced motion: the result fades in after this long. */
          fadeMs: 350,
          /** The tick as a tile passes the marker: a square wave, these two pitches in turn. */
          tick: { lowHz: 1100, highHz: 1500, sec: 0.04, volume: 0.05 },
          /** Landing on points this rare plays card.reveal.rare, this rare card.reveal.veryRare. */
          rare: 0.2,
          veryRare: 0.06,
        },
      },
      /**
       * When everyone has acted (36-phase-12b.md, section 7): the big button
       * shows `showMs` after the last action; with "Move on when everyone has
       * acted" on, its ring fills and the phase ends after `autoMs`.
       * TODO(wyatt): [1.5 s]; the 0.35 s is the prototype's.
       */
      next: { showMs: 350, autoMs: 1500 },
      /**
       * The ranger station (36-phase-12b.md, sections 6, 14 and 15).
       * - The ranger's box (stage px, 465 × 800 pictures) grows from its
       *   bottom right by the shopkeeper's `scale`; the speech bubble's right
       *   edge stays `bubbleGapPx` left of it and the bubble is never
       *   narrower than `bubbleMinPx`.
       * - The typewriter: each shopkeeper's `letterMs` a letter, plus
       *   `stopMs` after . ! ? … and `commaMs` after a comma. Every
       *   `blipEvery` letters (not spaces or punctuation) plays the ranger's
       *   `talk.<voice>` at `blipVolume`, its pitch jittered ±`blipJitter`.
       * - The radio's loop at `radioVolume`, fading over `radioFadeSec`;
       *   the record player's music fades over `recordPlayerFadeSec` and
       *   starts `recordPlayerStartMs` after it's turned on. Both are at least `hitPx`.
       * TODO(wyatt): [24 px], [420 px], [+170 ms], [+90 ms], every [2]
       * letters, ±[4%], [1 s], [0.9 s], [44 px]. The ranger's box (where
       * Finn stands today), the bubble's left edge, the blip's volume and
       * the radio's (the prototype's 0.55) are first guesses.
       */
      station: {
        keeper: { right: 1360, bottom: 447, width: 268, height: 461 },
        bubbleLeft: 420,
        bubbleGapPx: 24,
        bubbleMinPx: 420,
        stopMs: 170,
        commaMs: 90,
        blipEvery: 2,
        blipJitter: 0.04,
        blipVolume: 0.7,
        radioVolume: 0.55,
        radioFadeSec: 0.6,
        recordPlayerFadeSec: 1,
        recordPlayerStartMs: 900,
        hitPx: 44,
        /**
         * The shelf (43-phase-12f.md, section 3): [6] goods across and [2]
         * high, then it scrolls sideways. TODO(wyatt): [6], [2]; the column
         * width (1000 px across, less the gaps) is mine.
         */
        shelf: { across: 6, high: 2, columnPx: 160 },
      },
      /**
       * Night on the map (36-phase-12b.md, section 4): a navy darkness at
       * `darkness` from dusk to dawn, with soft pools of light (world px at
       * 100% zoom): each hiker's lantern, beside their token, and the
       * campfire on the party's tile. They flicker ±`flickerPx`; a sleeping
       * hiker's lantern is at `sleepingDim`; `warmth` is the orange glow's
       * strength at a pool's middle (over the land's blue night grade).
       * Redrawn `fps` times a second. TODO(wyatt): [80%], [110 px],
       * [190 px], [±4 px], [60%], [12]; the warmth is a first guess.
       */
      night: {
        darkness: 0.8,
        warmth: 0.45,
        lanternPx: 110,
        firePx: 190,
        flickerPx: 4,
        sleepingDim: 0.6,
        fps: 12,
        /**
         * Headlamps (39-phase-12c.md, #17): each hiker's beam, how long and
         * how wide (degrees), and the small glow around the token so it
         * stays visible. TODO(wyatt): first guesses (Claude's).
         */
        beamPx: 240,
        beamDeg: 40,
        glowPx: 38,
      },
      /**
       * Loading screens (section 9): shown at least `minMs`; a tip every
       * `tipMs`; a bar of `segments`; the Node wheel's photos `photoMs` each;
       * the Runner's sprites at `pixel`× and its speed in stage px a second.
       * Once loaded (and the trail painted), it stays `readyMs` more with
       * READY so the tip can be read (a click or key skips it). Nothing else
       * plays meanwhile: the ambience waits (`ambience` 0) (36-phase-12b.md,
       * section 2). TODO(wyatt): [1.5 s], [3.4 s], [24], [2.4 s], [5×],
       * [2.5 s]; the speed and the jump are the prototype's.
       */
      loading: {
        minMs: 1500,
        readyMs: 2500,
        tipMs: 3400,
        segments: 24,
        photoMs: 2400,
        pixel: 5,
        runSpeed: 300,
        jumpMs: 600,
        jumpPx: 150,
        ambience: 0,
      },
      /**
       * The spotlight (section 10): closes to `minR` px around the click in
       * `closeMs`, holds `holdMs`, closes to black in `blackMs`, then opens
       * in `openMs`. Reduced motion: a `fadeMs` fade. Checking in
       * (36-phase-12b.md, section 6): on black the sign drops in and swings
       * to a stop over `signDropMs` (`trans.sign` as it lands, `signLandMs`
       * in), holds `signHoldMs`, then a clock wipe reveals the station over
       * `wipeMs`; reduced motion, a `signFadeMs` fade. TODO(wyatt):
       * [0.52 s] to [90 px], [0.2 s], [0.2 s], [0.7 s]; fade [0.2 s]; the
       * sign [1.25 s], held [1.1 s], the wipe [0.85 s], the fade [0.4 s].
       * The 0.12 s before opening and the landing are the prototype's.
       */
      spotlight: {
        closeMs: 520,
        minR: 90,
        holdMs: 200,
        blackMs: 200,
        gapMs: 120,
        openMs: 700,
        fadeMs: 200,
        signDropMs: 1250,
        signLandMs: 470,
        signHoldMs: 1100,
        wipeMs: 850,
        signFadeMs: 400,
      },
    },
    /**
     * The TrailMate item cards (31-trailmate-item-cards.md, section 1): the
     * item's art is turned into LCD greens at this size (art pixels), drawn
     * at 2× on a full-size card. TODO(wyatt): [58 px].
     */
    itemCards: { greenPx: 58 },
    /**
     * Nothing cut off (Phase 10.6): a card row that doesn't fit shrinks evenly
     * down to this scale, then wraps onto another row. TODO(wyatt): [80%].
     */
    cardRowMinScale: 0.8,
    /** Tooltips and hover windows keep this far from the game screen's edges (px). TODO(wyatt): [8 px]. */
    popupMargin: 8,
    /** Hovering a card or item this long (ms) opens its preview. TODO(wyatt): [400 ms]. */
    previewHoverMs: 400,
    /** A long-press on a phone: this long (ms) opens the preview instead of a tap. */
    longPressMs: 450,
    /**
     * The forest outside a station's windows drifts left: seconds for the
     * farthest layer to loop, and for the nearest; the ones between are
     * spaced evenly. TODO(wyatt): [180 s] and [70 s].
     */
    stationDrift: { farSeconds: 180, nearSeconds: 70 },
    /** Multi-select: each grouped hiker acts this long (ms) after the last. TODO(wyatt): first guess. */
    groupStepMs: 350,
    /** A hiker card turns over in this long (ms). TODO(wyatt): [0.35 s]. */
    cardFlipMs: 350,
    /**
     * A hiker card this far outside the window (px) counts as out of view, and
     * its moving colors and shine hold still (awayCards.ts; 63's Hiker Select
     * measuring). TODO(wyatt): 100, Claude's call.
     */
    cardAwayMarginPx: 100,
    /**
     * Hiker Select without the lag (66-hiker-select-light.md, sections 3 and 7).
     * TODO(wyatt): all of these are the spec's [brackets].
     */
    selectLight: {
      /** A list card is built once it's this many screens away or nearer, in any direction. */
      nearScreens: 1,
      /** A built list card is kept until it's this many screens away. */
      keepScreens: 2,
      /** Opening (and after sorting, grouping or SHOW LOCKED): these first cards… */
      eagerCards: 6,
      /** …of these first groups are built at once. */
      eagerGroups: 2,
      /** The targets at 852 × 393, for the measuring and the tests. */
      targets: {
        builtCards: 24,
        elements: 3000,
        layers: 150,
        layerMB: 150,
        fpsStill: 45,
        fpsMoving: 30,
        /** Dragging a card (69-hiker-select-tap-and-drag.md, section 3). TODO(wyatt): [40], spec 69 §3. */
        fpsDrag: 40,
      },
    },
    /**
     * Phone memory and the audit (71-phone-select-and-audit.md, sections 2 to
     * 7). TODO(wyatt): the spec's [brackets], but [500] for menuMapNapMs and [2] for
     * nearBuildsPerFrame are mine.
     */
    phoneMemory: {
      /** A poster drawn narrower than this (stage px) uses its 400 × 600 thumb. */
      thumbBelowPx: 300,
      /** A big picture waits this long (ms) to be decoded before its animation starts. */
      decodeWaitMs: 150,
      /** The galleries' tiles: built within this many screens, dropped past this many. */
      galleryNearScreens: 1,
      galleryKeepScreens: 2,
      /** Tiles that come near are built this many a frame, so a fast scroll doesn't build a screen at once. Mine, not the spec's. */
      nearBuildsPerFrame: 2,
      /** The Art wall's decoded pictures after a full scroll down and back stay under this (MB). */
      artWallMB: 60,
      /** The Infoboard's posters stay under this (MB). */
      infoboardMB: 20,
      /** Under Lighter: the trail's reveal grows at this many frames a second. */
      revealGrowFps: 15,
      /** Under Lighter: the menu's map draws at this many frames a second. */
      menuMapFps: 30,
      /** Covered by a window, the menu's map looks this often (ms) whether it's uncovered. Mine, not the spec's. */
      menuMapNapMs: 500,
      /**
       * The WebKit check before a phone PR (75-phone-memory-for-real.md,
       * section 7.2; `tools/webkit-memory/`): the web process's memory (MB)
       * at the end of `biomes.json` and settled in `station-continue.json`,
       * and each one's peak. Nothing in the game reads these.
       * TODO(wyatt): [1,050] / [1,250] and [900] / [1,000] MB.
       */
      webkitBudgetMb: {
        biomes: { end: 1050, peak: 1250 },
        stationContinue: { settled: 900, peak: 1000 },
      },
    },
    /**
     * The bar every screen is measured against (71, section 7), and the
     * Memory line's refresh. TODO(wyatt): the spec's [brackets].
     */
    audit: {
      /** No screen over this many MB of decoded pictures. */
      pictureMB: 150,
      /** No picture decoded at more than this many times the pixels it's drawn at. */
      oversize: 3,
      /** No frame over this (ms) at 4× slower, after a screen opens. */
      worstFrameMs: 500,
      /** The Memory line refreshes this often (ms) while it's showing. */
      memoryLineMs: 2000,
      /**
       * On the phone stage, nothing with `will-change` or an endless
       * animation may be a layer bigger than this many screens of device
       * pixels (74-stamps-daily-and-pass-and-play.md, section 5.4;
       * docs/mockups/dec20/tools/dec20-layerish.js.txt measures it).
       * TODO(wyatt): [2], spec 74 §5.4.
       */
      layerMaxScreens: 2,
    },
    /**
     * The trading card's hover (41-phase-12d.md, section 1): it tilts toward
     * the pointer, `tiltUpDown` degrees up and down and `tiltSideways` side
     * to side, and rises `liftPx` (card pixels), with a holo shine.
     * TODO(wyatt): [6°], [5°], [6 px].
     */
    hikerCard: { tiltUpDown: 6, tiltSideways: 5, liftPx: 6 },
    /**
     * A hiker card lifted to the middle (42-phase-12e.md, section 19): its
     * height on the screen, how long it takes to lift, to turn over and to
     * fly back. TODO(wyatt): [84%], [0.42 s], [0.55 s], [0.38 s]. Mine:
     * a list card waits `waitMs` after a click before it lifts, so a
     * double-click can still add the hiker to the party.
     *
     * Its sides (44-phase-12g.md, section 1): TODO(wyatt): the outer [25%] of
     * each side turns it, with a [40 px] arrow and a [38%] cream light that
     * fade in [0.15 s].
     */
    /**
     * The map's tools (44-phase-12g.md, section 8.2): dropped within [60 px]
     * of an edge, they stick to it [14 px] in. Mine: home is where 12e put
     * them, centred at x 892, 24 px off the bottom.
     *
     * 53-dec-7, section 2: they move anywhere on the 1600 × 1000 stage, over
     * the side panels too, and only the top and bottom edges hold them.
     */
    mapTools: {
      area: { x: 0, y: 0, w: 1600, h: 1000 },
      edgePx: 60,
      insetPx: 14,
      home: { centreX: 892, bottomPx: 24 },
    },
    /**
     * Hiker select's rows (44-phase-12g.md, section 4). TODO(wyatt): an arrow
     * scrolls [80%] of the row; a chip or the sidebar puts the row's top
     * [20 px] from the list's top; the row in view is the last whose top is
     * above [40%] of the list. Mine: the rows leave 66 px for the sidebar
     * (the prototype's).
     */
    selectRows: { arrowShare: 0.8, topPx: 20, inViewShare: 0.4, sidebarPx: 66 },
    cardLift: {
      height: 0.84,
      liftMs: 420,
      turnMs: 550,
      backMs: 380,
      waitMs: 220,
      side: { share: 0.25, arrowPx: 40, light: 0.38, fadeSec: 0.15 },
      /**
       * ADD TO PARTY (69-hiker-select-tap-and-drag.md, section 2): one row
       * under the lifted card, ◂ TURN · ADD TO PARTY · TURN ▸, this tall, the
       * button at least this wide (stage px), an easy thumb target on a phone.
       * TODO(wyatt): [56] / [260], spec 69 §2.
       */
      button: { rowPx: 56, minWidthPx: 260 },
    },
    /**
     * Past Hikes (51-past-hikes-pop-up-shops-and-trail-signs.md, section 1.2):
     * each pass keeps its newest finished hikes. TODO(wyatt): [50].
     * `keepTrails` (80, section 1.6): only this many of the newest keep their
     * trail record, for TRAIL RECAP. TODO(wyatt): [5].
     */
    pastHikes: { max: 50, keepTrails: 5 },
    /**
     * The trail recap at a hike's end (80-trail-recap-icon-costs-and-tier-v.md,
     * section 1). Every number is TODO(wyatt).
     * - `keepSections`: sections kept in the hike's trail record (only Endless gets near it).
     * - `zoomOutSeconds`: from where the hike ended out to every biome.
     * - `replaySeconds`: about how long the moves take together; each one gets
     *   its share, kept inside `stepSeconds`.
     * - `glideSeconds`: the camera from one section's end to the next's trailhead.
     * - `easeSeconds` and `holdSeconds`: into the replay and back out of it, and
     *   how long the whole trail holds still before each (Claude's calls).
     * - `sectionGap`: between two sections' maps, in world px.
     * - `sectionZoom`: how much of the screen's height one section fills.
     * - `fastForward`: how much faster holding the screen (or Space) plays.
     * - `landScale`: the maps' resolution, as a share of the hike's own.
     * - `landsFromRows`: how close to the last checkpoint someone is when the
     *   maps start being drawn (97-co-op-changes.md, section 2; Claude's call).
     * - `waitSeconds`: the longest the recap waits for its maps before it
     *   plays; one that's later still fades in (97, section 2; Claude's call).
     */
    recap: {
      keepSections: 8,
      zoomOutSeconds: 2.5,
      replaySeconds: 20,
      stepSeconds: { min: 0.12, max: 0.45 },
      glideSeconds: 0.8,
      easeSeconds: 1.1,
      holdSeconds: 0.7,
      sectionGap: 160,
      sectionZoom: 0.8,
      fastForward: 3,
      landScale: 0.5,
      landsFromRows: 2,
      waitSeconds: 5,
    },
    /**
     * The Trail Sign on the map (51, section 6.2): the banner stays this long
     * before it folds into its tag, the pops come this far apart (as the
     * icons start bouncing), and a bounce is two hops of this height, then a
     * rest. The first pop waits for the reveal's notes (Claude's call).
     * TODO(wyatt): the banner [5] s and the pops [0.18] s.
     */
    trailSign: { bannerSec: 5, popStartSec: 0.45, popGapSec: 0.18, hopPx: 9, restSec: 1.2 },
    /**
     * The Nightmare Lands on the map (56-custom-black-diamond-and-shop.md,
     * sections 11.4 and 14). TODO(wyatt): the flames redrawn every [0.15] s,
     * the ground's glow [2] s, the smog rolling in and lifting over [2] s and
     * drifting [30] s across. The rest are Claude's: the share of the Embers'
     * stamps that smolder, the embers and ash a second, and the caps on both.
     */
    nightmare: {
      flickerSec: 0.15,
      glowSec: 2,
      smogFadeSec: 2,
      smogDriftSec: 30,
      embersShare: 0.12,
      blazeEmbersPerSec: 0.25,
      embersPerSec: 0.08,
      ashPerSec: 6,
      maxSources: 260,
      maxEmbers: 220,
      /** The area banner stays this long, or until the map is clicked. */
      bannerSec: 6,
      /**
       * The backdrop's grade by area (56, section 11.4): The Ashes, The
       * Embers and The Blaze, with The Embers' ember glow along the bottom.
       * TODO(wyatt): the ember glow [0.25]. The Blaze's orange glow in the
       * sky and along the bottom (0.35 and 0.3) are Claude's.
       */
      backdrop: {
        grades: [
          'grayscale(.75) brightness(.55)',
          'grayscale(.5) sepia(.35) brightness(.6)',
          'sepia(.6) saturate(1.6) hue-rotate(-12deg) brightness(.7)',
        ] as readonly string[],
        emberGlow: 0.25,
        blazeSkyGlow: 0.35,
        blazeGroundGlow: 0.3,
      },
    },
    /**
     * Summit Reached and Hike Abandoned (43-phase-12f.md, sections 12 and 13),
     * in seconds from when the screen opens. TODO(wyatt): the climb's [3%]
     * between hikers, the pole's [0.35 s], the title's letters [0.06 s] apart,
     * the rows every [1.15 s] with the name [0.35 s], the count [0.5 s] and the
     * stamp [0.22 s], the overall [0.6 s] after the rows, the portraits [1.0 s]
     * after it and the buttons [1.6 s]; Hike Abandoned's lightning every [5.3 s]
     * and glitch every [2.6 s]. The rest (when the stamp lands, the abandoned
     * screen's quicker timings) are the prototype's.
     */
    summit: {
      climb: { pan: 3.6, top: 3.4, behind: 0.03, pole: 0.35 },
      summit: { title: 3.8, letterGap: 0.06, sub: 5.0, board: 5.2, rows: 5.8, rowGap: 1.15 },
      abandoned: { title: 0.6, letterGap: 0.05, sub: 1.6, board: 1.8, rows: 2.4, rowGap: 1.0 },
      // `stack`: co-op's bar of everyone's shares, after the row counts (92, section 2). TODO(wyatt).
      row: { name: 0.35, count: 0.5, stamp: 0.9, stack: 0.35 },
      overallAfter: 0.6,
      partyAfter: 1.0,
      buttonsAfter: 1.6,
      lightningSec: 5.3,
      glitchSec: 2.6,
    },
    /**
     * The Trail Post hiker cards (43-phase-12f.md, sections 1 and 2).
     * TODO(wyatt): the stamp's colors mixed [42%] toward #1E1A2A, the window's
     * [55%] toward the paper, white words up to luminance [0.42]; the drift
     * over [9 s], a pick fading in over [0.5 s]; the morale foil's lap [6 s]
     * and glint every [3.2 s]. The shine: none at rest, [80%] hovered,
     * [60%] picked up and [45%] dragged still (full at [12 px] a frame), the
     * sweep [0.9 s] at [70%], the back at [70%]; a drag leans [1.1°] a px
     * sideways up to [16°] and [0.9°] up and down up to [12°], the bands
     * sliding [0.55×] and [0.25×]; it straightens after [90 ms]; the lift
     * [1.05×]; a sparkle at most every [0.65 s] for [0.55 s]. Mine, from the
     * prototype: "moving fast" is over 9 px a frame, and picking a card up
     * pops a sparkle 380 ms in, near the top right.
     */
    trailPost: {
      darkTo: '#1E1A2A',
      dark: 0.42,
      light: 0.55,
      lightInk: 0.42,
      driftSec: 9,
      fadeSec: 0.5,
      foilLapSec: 6,
      foilGlintSec: 3.2,
      shine: { hover: 0.8, pickedUp: 0.6, dragStill: 0.45, fullAtPx: 12, sweep: 0.7, back: 0.7 },
      sweepSec: 0.9,
      lean: { x: 1.1, maxX: 16, y: 0.9, maxY: 12 },
      slide: { x: 0.55, y: 0.25 },
      settleMs: 90,
      lift: 1.05,
      sparkle: { everySec: 0.65, sec: 0.55, fastPx: 9, pickUpMs: 380 },
      /**
       * A trait tab's tooltip on the list and spot cards (44-phase-12g.md,
       * section 3). TODO(wyatt): it shows after [0.15 s]. Mine: 232 px wide,
       * the prototype's.
       */
      tip: { delaySec: 0.15, width: 232 },
    },
    /**
     * Hovering a flipped hiker card lifts it to the middle of the screen at
     * this size (times a full 300 × 420 card). TODO(wyatt): [1.2×].
     */
    cardLiftScale: 1.2,
    /**
     * The hiker selection screen's swirling background (src/shaders/
     * hiker-select-bg.frag). TODO(wyatt): swirl [1.2], pixels [150] and pull
     * [0.5] are from the plan; the drift and ease are first guesses.
     */
    /**
     * The level-up screen's opening (mockups/LevelUp.png), in seconds from
     * when it opens. TODO(wyatt): the blur [10 px], the bar's fill [1.2 s]
     * and the deal [0.15 s apart] are bracketed in the plan.
     */
    /**
     * Opening a Present (holiday hikers): the box shakes, the lid pops, then
     * the item flips in like a Mystery Item (520 ms). Choosy's cards are dealt
     * a little apart. Wreck the Halls' confetti burst. TODO(wyatt): first guesses.
     */
    presentOpen: { shakeMs: 700, popMs: 350, flipMs: 520, dealGapMs: 150 },
    /**
     * The reward crates' screen (49-tutorial-gallery-and-rewards.md, section
     * 6.2): the trail blurred and darkened behind; the crates drop in one
     * after another and land with a bounce; once everyone has picked, a short
     * wait, then the picked ones open together and the rewards rise out.
     * TODO(wyatt): Claude's guesses.
     */
    crates: {
      blurPx: 8,
      dim: 0.7,
      dropGapMs: 120,
      dropMs: 560,
      openDelayMs: 450,
      lidMs: 380,
      riseMs: 650,
      continueAfterMs: 900,
    },
    levelUp: {
      blurPx: 10,
      portraitAt: 0.1,
      barAt: 0.6,
      barSeconds: 1.2,
      badgeAt: 1.8,
      cardsAt: 2.0,
      dealGapSeconds: 0.15,
      traitsAt: 2.5,
    },
    /**
     * The Trading Post (55-medium-fixes-caps-and-the-shop.md, section 10).
     * Its background (10.2) runs on hiker select's loop (`selectBackground`'s
     * drift and ease, drawn at its chunky size): [150] pixel rows, [10] rays, the purple
     * and red sets crossing once each way every [16] s, the rays' center
     * leaning `pull` toward the pointer (Claude's, like hiker select's). A
     * pack opens over it dimmed to [0.55]. TODO(wyatt): [150], [10], [16],
     * [0.55].
     */
    shop: {
      background: {
        pixels: 150,
        rays: 10,
        cycleSec: 16,
        pull: 0.5,
        purple: { deep: '#160A28', mid: '#3A1766', high: '#7A3FC0' },
        red: { deep: '#24060E', mid: '#5E1426', high: '#B4344C' },
        seams: '#E9B44C',
        openDim: 0.55,
      },
      /**
       * The vending machine (55, section 11.1 and 11.3), in stage pixels and
       * seconds: a shelf row's height, a pack's height in it, how far the
       * picked item lifts, and how long the coil turns before the item drops.
       * TODO(wyatt): [162], [118], [10], [0.8].
       * Then (Claude's numbers): how long it falls, how long a bought key sits
       * in the tray before it flies to the wallet, and a pack's length lying
       * in the tray.
       * A slot's width: four columns now (56, section 22.1). TODO(wyatt): [190]
       * px (was 154).
       */
      machine: {
        slotPx: 190,
        rowPx: 162,
        packPx: 118,
        liftPx: 10,
        coilSec: 0.8,
        fallSec: 0.45,
        keyWaitSec: 0.3,
        trayPackPx: 82,
      },
      /**
       * Opening a pack (55, sections 14 and 14.1), from the Pack opening
       * preview Wyatt played. Stage px and seconds.
       *
       * - **The rip:** a drag across [60] % of the tear line tears it; the
       *   tear's sound starts at [20] %. A click shakes the pack, then tears
       *   it along the line.
       * - **The build** (`build`), by the best card's rarity: how long the
       *   choir swells before its climax, how many beams, and the shake it
       *   grows to. The rays hold the pack's color for `colorHold` of it,
       *   then turn to the rarity's. Beams reach `beamPx + beamPerSize ×
       *   size`, the core glow `corePx + corePerSize × size` (size 1, 1.22,
       *   1.44, 1.66 by rarity).
       * - **The climax:** Legendary's white flash lasts `flashSec`; Epic gets a
       *   soft purple wash.
       * - **The cards** fly `cardGapSec` apart, bob ±`bobPx`, and turn in
       *   `turnSec`. Their glow by rarity (`glow`: strength, pulse, size,
       *   blur and edge px); `glowBeforeTurn` shows it face down too.
       * - Clicking during the rays skips to the cards; the choir fades in
       *   `skipFadeSec`.
       *
       * TODO(wyatt): [60], [20], the build table [1.1] [1.6] [2.2] [3.0],
       * [8] [10] [12] [16], [6] [11], [1250] [420], [260] [150], [45] %,
       * [0.35], [0.14], [6], [0.5], the glows [0.38]/[8], [0.5]/[12],
       * [0.9]/[26], and [0.2].
       */
      opening: {
        ripShare: 0.6,
        ripSoundShare: 0.2,
        packW: 380,
        build: {
          common: { sec: 1.1, beams: 8, shake: 0 },
          rare: { sec: 1.6, beams: 10, shake: 0 },
          epic: { sec: 2.2, beams: 12, shake: 6 },
          legendary: { sec: 3.0, beams: 16, shake: 11 },
        },
        colorHold: 0.45,
        beamPx: 1250,
        beamPerSize: 420,
        corePx: 260,
        corePerSize: 150,
        flashSec: 0.35,
        cardGapSec: 0.14,
        flySec: 0.95,
        bobPx: 6,
        turnSec: 0.5,
        glow: {
          common: null,
          rare: { a: 0.38, amp: 0.08, spread: 0.7, blur: 18, rim: 8, speed: 2.2 },
          epic: { a: 0.5, amp: 0.12, spread: 1, blur: 24, rim: 12, speed: 3 },
          legendary: { a: 0.9, amp: 0.2, spread: 1.45, blur: 32, rim: 26, speed: 4.2 },
        } as Readonly<
          Record<
            'common' | 'rare' | 'epic' | 'legendary',
            {
              a: number;
              amp: number;
              spread: number;
              blur: number;
              rim: number;
              speed: number;
            } | null
          >
        >,
        glowBeforeTurn: true,
        skipFadeSec: 0.2,
        /**
         * The light's bits (rays.ts), from the preview: dust motes in the
         * room; sparks as a card turns, this many per rarity step (Common
         * 1×, Legendary 4×); sparks rising from the pack's mouth each frame
         * of the rays, Common's and one more per step; and white ribbons,
         * Common's and one more per step, up to this many more. Lighter
         * effects draws fewer (`BALANCE.phone.lighter`).
         * TODO(wyatt): 70, 14, 2, 2 and 2, the preview's (moved here in 63).
         */
        bits: { motes: 70, burstPerRank: 14, rise: 2, ribbons: 2, ribbonsMore: 2 },
      },
    },
    selectBackground: {
      /** How much the paint twists toward the edges. */
      swirl: 1.2,
      /**
       * How many pixel rows tall the screen is (chunkier when lower). The
       * canvas is drawn this many pixels tall and scaled up (63, section 2).
       */
      pixels: 150,
      /** How much the paint bends toward the pointer. */
      pull: 0.5,
      /** With the pointer away, the bend drifts in a loop this long (s)... */
      driftSeconds: 40,
      /** ...this far from the middle (0 to 0.5 of the screen). */
      driftRadius: 0.25,
      /** How quickly the bend follows the pointer (higher is snappier). */
      pointerEase: 2.5,
      /**
       * The packing screen's TrailMate look uses the same paint in a dark
       * preset, every color times this (28-packing-screen-trailmate.md,
       * section 1). TODO(wyatt): [0.8].
       */
      darkDim: 0.8,
    },
    /**
     * How Hard? (54-difficulty-storm-and-food.md, section 5.3), in seconds:
     * the start sliding along the trail when the length changes, and a newly
     * picked trail drawing itself in. TODO(wyatt): [0.3], [0.5].
     */
    howHard: { slideSec: 0.3, drawInSec: 0.5 },
    /**
     * The menu: the trail map (46-menu-and-trail-passes.md, sections 4 and 9).
     * Stage px and seconds.
     */
    menu: {
      /**
       * Every biome with a map picture (`public/assets/menu/maps/`), in
       * `BIOME_IDS` order: Custom, the Daily and the Art gallery show these (79,
       * section 2.2).
       */
      stills: [
        'meadow',
        'oregonCoast',
        'highDesert',
        'lakeCountry',
        'borealForest',
        'marshland',
        'paintedHills',
        'autumnHardwoods',
        'alpine',
        'lavaLands',
        'glacierFields',
        'nightmareLands',
      ] as const,
      /**
       * The title's loop, in order, taking turns by slot. The Nightmare Lands stay
       * out: they're Black Diamond's surprise (79, section 2.2).
       */
      maps: [
        'meadow',
        'borealForest',
        'alpine',
        'highDesert',
        'marshland',
        'lavaLands',
        'oregonCoast',
        'autumnHardwoods',
        'glacierFields',
        'lakeCountry',
        'paintedHills',
      ] as const,
      /** The map is this wide on the stage. */
      mapWidth: 2100,
      /** Where the trail sits across. */
      trailX: 1090,
      /** The trailhead and the top tile on screen. */
      startY: 700,
      topY: 420,
      /** The climb (stage px/s). TODO(wyatt): 70, as in the video, or slower (around 45)? */
      scrollSpeed: 70,
      holdAtTop: 2.5,
      crossfade: 1.6,
      hikersPerScene: 3,
      /** The hikers' first decisions, then one every 1.0–1.9 s. */
      firstHops: [0.9, 1.35, 1.8] as const,
      hopEvery: [1.0, 1.9] as const,
      hopTime: 0.55,
      hopHeight: 80,
      landSquash: 0.4,
      /** Each hiker's target height on screen, so they spread out. */
      targetY: [510, 560, 610] as const,
      /** Neighbors: tiles within this many times the median nearest-tile distance. */
      neighborReach: 1.9,
      scoreJitter: 170,
      backtrackCost: 90,
      sharedTileCost: 45,
      /** Tiles under the panel (screen x below `panelX`) cost this much more. */
      panelCost: 400,
      panelX: 660,
      stayNear: 140,
      stayChance: 0.3,
      /** Standing offsets on a tile (stage px), one per hiker. */
      standAt: [
        [0, -18],
        [-26, 12],
        [26, 12],
      ] as const,
      /** Reduced motion: each biome shows this long (s). */
      reducedMotionScene: 20,
      /**
       * The intro, in beats of the `title` song (shade = [beat, seconds]); the
       * pieces' own lengths are in seconds.
       */
      intro: {
        shade: [4, 2] as const,
        title: 6,
        kicker: 6.5,
        woods: 6.6,
        buttons: 7,
        buttonStagger: 0.06,
        buttonTime: 0.28,
        chips: 8,
        titleDrop: 0.5,
        kickerWrite: 0.6,
        woodsFlash: 0.6,
        pulse: 0.3,
        chipsDrop: 0.45,
      },
      /** The `title` song's beat, until the music manifest has loaded. */
      beat: { bpm: 97.509, firstBeat: 0.2047 },
    },
    /**
     * Who's Hiking? and the trail passes (46-menu-and-trail-passes.md,
     * sections 2 and 9). Seconds from the click unless said; the prototype
     * (docs/mockups/menu/prototype/whohiking.html) clicks at 3.7 s.
     */
    who: {
      maxPasses: 6,
      nameMax: 12,
      slots: 3,
      /**
       * The 6 pass colors, in the form's order. TODO(wyatt): the colors
       * (46, section 11, question 4).
       */
      passColors: {
        blue: '#2F6FA8',
        orange: '#D9642E',
        green: '#2E7D6B',
        purple: '#7A5AA6',
        gold: '#D99A2B',
        red: '#C1502E',
      },
      /**
       * Launch (the prototype's flow, Claude's reading of it): the black
       * fades up over `black`; the banner drops at `banner` [start, s]; each
       * pass deals in `deal[1]` s long, the first at `deal[0]` and each next
       * `dealGap` after; the bottom buttons rise at `bottom`.
       */
      launch: {
        black: 1.0,
        banner: [0.6, 0.6] as const,
        deal: [1.0, 0.7] as const,
        dealGap: 0.2,
        bottom: [1.6, 0.5] as const,
      },
      /** A pass dealt in later (added from a save code). */
      dealIn: 0.7,
      /** The row: full size with up to this many passes (plus New Pass); past it, smaller and paged. */
      fullRow: 2,
      smallScale: 0.85,
      smallShown: 4,
      press: [0, 0.08] as const,
      stampFall: [0.08, 0.35] as const,
      /** The ink settles from 1.25× and the pass squashes from 0.97 over this long. */
      inkSettle: 0.12,
      /** The pass shakes ±4 px, dying away, over this long. */
      shake: 0.25,
      stampLift: [0.42, 0.72] as const,
      stampGone: 0.8,
      flyOff: [0.8, 1.55] as const,
      /** The other passes drop, each this long after the last. */
      othersDrop: [0.8, 1.3] as const,
      othersGap: 0.05,
      whiteUp: [1.05, 2.05] as const,
      songAt: 1.9,
      whiteDown: [2.4, 5.6] as const,
      /** The eyes adjust from `songAt` over this long. */
      adjust: 5.0,
      /** Waiting for the menu at full white, at most this long (s). */
      holdWhiteMax: 3,
      /** Reduced motion: a fade through white this long... */
      reducedFade: 0.6,
      /** ...after the ink mark has shown this long (Claude's guess). */
      reducedInk: 0.5,
      /** The song while switching passes from the menu (dB). */
      duckWhenSwitching: -8,
      background: { deep: '#0A110E', moss: '#1A2C25', mist: '#3E5449', glow: '#E9B44C', dim: 0.82 },
    },
  },
};
