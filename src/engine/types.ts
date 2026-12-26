/**
 * The shape of the whole game. Everything here is plain JSON data so a game
 * can be saved, loaded, replayed and compared in tests.
 */
import type { DifficultyId, HikeLength, HikeRules } from '../config/difficulty';
import type { PlayerColorId } from '../content/playerColors';
import type { CustomRules } from './custom';
import type { StationThemeId } from './station/types';
import type { WonderPick, WonderState } from './wonders/types';

export type HikerId = string;
export type TileId = string;
export type LineId = string;
export type TraitId = string;
export type ConditionId = string;
export type ItemId = string;
export type ResourceId = string;

// ── Stats ──────────────────────────────────────────────────────────────────

export type StatName = 'energy' | 'appetite' | 'morale';
export const STAT_NAMES: readonly StatName[] = ['energy', 'appetite', 'morale'];

/** Energy, Appetite and Morale, 0–10. 10 is best for all three. */
export type Stats = Record<StatName, number>;

/** An amount of each stat, used for costs and gains. */
export type StatAmounts = Record<StatName, number>;

// ── Time ───────────────────────────────────────────────────────────────────

export type Phase = 'morning' | 'afternoon' | 'night';
export const PHASES: readonly Phase[] = ['morning', 'afternoon', 'night'];

// ── Map ────────────────────────────────────────────────────────────────────

/** The four resource nodes, each with its own Abundance meter. */
export type NodeType = 'forest' | 'river' | 'wildlife' | 'mountain';
export const NODE_TYPES: readonly NodeType[] = ['forest', 'river', 'wildlife', 'mountain'];
/** What can sit in a tile's node spot: a resource node, or a Cap node (acorn caps more likely). */
export type NodeKind = NodeType | 'caps';
export type LineKind = 'normal' | 'paved' | 'steep' | 'muddy' | 'rough';
export const LINE_KINDS: readonly LineKind[] = ['normal', 'paved', 'steep', 'muddy', 'rough'];
/**
 * The biomes (43-phase-12f.md, section 4): each run picks one per slot.
 * Biome 1: the Meadow, the Oregon Coast, the High Desert or Lake Country;
 * Biome 2: the Boreal Forest, the Marshland, the Painted Hills or the Autumn
 * Hardwoods; Biome 3: the Alpine, Lava Lands or Glacier Fields. The
 * Nightmare Lands (56-custom-black-diamond-and-shop.md, section 10) is in no
 * run slot: Black Diamond's trail and Custom pick it by name.
 */
export type BiomeId =
  | 'meadow'
  | 'oregonCoast'
  | 'highDesert'
  | 'lakeCountry'
  | 'borealForest'
  | 'marshland'
  | 'paintedHills'
  | 'autumnHardwoods'
  | 'alpine'
  | 'lavaLands'
  | 'glacierFields'
  | 'nightmareLands';
export type TileKind = 'trailhead' | 'normal' | 'checkpoint';
export type SpecialSpace =
  | 'opportunity'
  | 'challenge'
  /** A challenge 2 or more tiers higher, with more crates (49, section 7). */
  | 'extreme'
  | 'choice'
  | 'trailSign'
  | 'geoCache'
  | 'campsite'
  | 'overlook'
  | 'narrowPath'
  | 'mystery';
export const SPECIAL_SPACES: readonly SpecialSpace[] = [
  'opportunity',
  'challenge',
  'choice',
  'trailSign',
  'geoCache',
  'campsite',
  'overlook',
  'narrowPath',
  'mystery',
  // Last, so the specials of a first section (none extreme) roll as before.
  'extreme',
];
/** Side features attach to a normal tile and add an extra option there. */
export type SideFeature = 'merchant' | 'trader';

/**
 * What weather did to a node (Phase 6). Weather no longer changes nodes
 * (Phase 10.6); this stays for old trail log lines.
 */
export type NodeWeatherState = 'flooded' | 'frozen' | 'fire';

export interface TileNode {
  type: NodeKind;
  /** Shown on the map. Hidden nodes show as ? until a hiker enters or scouts the tile. */
  revealed: boolean;
  /** A Bounty node: extra resources are more likely, at an extra Abundance cost. */
  bounty?: true;
}

export interface Tile {
  id: TileId;
  /** 0 is the trailhead row; rows count up toward the checkpoint. */
  row: number;
  /**
   * Position on a staggered hex grid, in half-tile steps: tiles in one row are
   * 2 apart, and a tile's neighbours in the next row are at col ± 1.
   */
  col: number;
  kind: TileKind;
  special: SpecialSpace | null;
  /** Narrow Path only: how many hikers it holds at once. */
  narrowCapacity?: number;
  /** A Geocache space that's been opened (76, section 3.2): its button never comes back. */
  geoCacheOpened?: true;
  feature?: SideFeature;
  /** A side feature's wares, rolled the first time someone stands here (Phase 9). */
  shop?: TrailShop;
  /** A hiker has landed here. The special icon moves to the corner once true. */
  visited?: true;
  /** Its challenge will be this many tiers higher, or lower (Warning Bird, Predator Bait). */
  tierBonus?: number;
  /** Raised once already by Predator's Den (each tile only once). */
  denRaised?: true;
  /**
   * Its card, picked early and shown on the map (Old Firewatch Tower). It opens
   * as usual when someone lands here, with its numbers rolled then.
   */
  revealedCard?: {
    cardId: string;
    tier: 1 | 2 | 3;
    scale: number;
    /** The tier it shows (I to V; above III, a Tier III card scaled up). Older saves: `tier`. */
    shownTier?: number;
    alternative?: string;
    /** Picked early by a scouting tool to know its kind, but not shown (Security Camera); placed with the pool. */
    hidden?: true;
    /** A minigame challenge's version, picked by the tile (24-challenges-reset.md, section 4). */
    version?: number;
    /**
     * An opportunity left face up (47-opportunities-and-new-challenges.md,
     * section 5.2): the hikers who've used it. A hiker who lands here and
     * isn't on the list gets it; one who is passes through.
     */
    usedBy?: HikerId[];
    /** Hot Springs (47, section 7.8): soaks left, for anyone; gone at none. */
    soaks?: number;
    /**
     * A challenge nobody faced (58, section 3: Tiny sat Leah out, alone): it
     * stays here, shown or not as it was, and opens when someone lands again.
     */
    waits?: true;
    /** Shown without its tier (58, section 4: Always Prepared before II). */
    tierHidden?: true;
  };
  /**
   * A pair tile (89-co-op-games.md, section 1), in online hikes only: the co-op
   * game it plays when hikers of two or more players land in one round.
   * Otherwise its own card plays. It's kept beside the card, not in it, since
   * the card may be picked again (a tier lower, or another game) and this stays.
   */
  together?: { cardId: string; version?: number };
  /** No card here: a quiet tile (Phase 10.6 difficulty), or a Fire Flower burned it away. */
  quiet?: true;
  /** A plain tile that holds an opportunity, not a challenge (Phase 10.6 difficulty). */
  opportunity?: true;
  /** What scouting found out, shown on the map: a card or not, and maybe its kind and tier. */
  scan?: {
    has: boolean;
    kind?: 'challenge' | 'opportunity' | 'trial';
    tier?: number;
    /** Marked safe by Nose for Trouble (42-phase-12e.md, section 20): moving here can cost less. */
    nose?: true;
    /**
     * Learned by Wywee's Seeker (58-hikers-unlocks-and-crafters.md, section
     * 5): `has` is a challenge (`!`, with its Tier from Seeker's level 2) or
     * none (`–`). It shows until the card is revealed or the party leaves
     * the tile behind.
     */
    seeker?: true;
    /** Redolph's Red Nose smelled no challenge here (85, section 5.2): just the mark. */
    sensed?: true;
  };
  /**
   * Marked safe by Nose for Trouble, kept when the smog forgot the scan that
   * showed it (56-custom-black-diamond-and-shop.md, section 14.4): not shown
   * on the map, but moving here still costs less (Nose for Trouble III).
   */
  noseSafe?: true;
  /** Binoculars (Phase 12c): the challenges it could be, one of them right, shuffled. */
  guess?: string[];
  /** Its challenge has had its one roll to drop a tier when Wink revealed it (Prepper II). */
  lowerRolled?: true;
  /** Its challenge was lowered this many tiers (58, section 4: a small down arrow by its tier). */
  lowered?: number;
  /** Shelters placed on this tile, by a hiker or Ruins. */
  shelters?: PlacedShelter[];
  /** Scavenging here gets extra Luck until a phase number (Hungry Animals). */
  luckBonus?: { amount: number; until: number; cause: string };
  /** This biome's Wonder (one per section). Its tile has no nodes and never draws a card. */
  wonder?: WonderState;
  /** Items working for everyone on this tile this phase (a Wheelbarrow). */
  boosts?: ItemBoost[];
  /**
   * A Trail Sign's tiles (51-past-hikes-pop-up-shops-and-trail-signs.md,
   * section 6.1): their cards show face up while a hiker stands here. Picked
   * when the biome is made, from tiles with a card.
   */
  signTargets?: TileId[];
  /** An Overlook someone has looked out from: it reveals its neighbors once (51, section 6.3). */
  overlooked?: true;
  /** A Camping Lamp keeps watch here tonight. */
  lampTonight?: true;
  /**
   * Items that didn't fit in a bag (85, section 2.2): each waits here for the
   * hiker it was for, and goes in their bag once there's room (then in anyone
   * else's here, once they've gone).
   */
  waiting?: { item: ItemInstance; for: HikerId }[];
  /**
   * Red Nose sensed a challenge here (85, section 5.2): the map shows a red
   * `!` until the card is known.
   */
  challengeSensed?: true;
  /**
   * Forgotten in the smog (56-custom-black-diamond-and-shop.md, section 14.3):
   * what was revealed here was put back (nodes to `?`, a scouted card face
   * down) when the smog rolled in. Revealing it again clears it.
   */
  fogged?: true;
  nodes: TileNode[];
}

/** A line between two tiles. Hikers can cross it either way. */
export interface Line {
  id: LineId;
  a: TileId;
  b: TileId;
  kind: LineKind;
  /**
   * The first hiker to cross it, either way, and never changed after (Phase
   * 10.5): its path takes their party color. A Move All counts its mover.
   */
  walkedBy?: HikerId;
  /**
   * A crossing where there's no line (Trespasser, 42-phase-12e.md, section 15):
   * made for the move only, never stored. Each hiker who crosses pays this
   * much more Appetite.
   */
  offTrail?: { appetite: number };
  /**
   * A move to a tile more than one line away (Shifty II; 55, section 31):
   * made for the move only, never stored. It has the first line's kind, so it
   * costs that crossing; `lines` are the real lines on the way.
   */
  far?: { lines: LineId[] };
}

export interface Section {
  biome: BiomeId;
  tier: number;
  tiles: Record<TileId, Tile>;
  lines: Line[];
  trailheadId: TileId;
  checkpointId: TileId;
  /**
   * The biome's challenge pool, placed on its tiles when the section is made
   * (25-challenges-on-the-map.md, section 1). Missing on sections made before.
   */
  pool?: string[];
  /** The Trail Infoboard: posters pinned face up, and tiles found with WHERE IS IT? (section 2). */
  infoboard?: { faceUp: string[]; found: TileId[] };
  /** Goggle Maps: every card shows on the map through this phase (a phaseIndex). */
  goggles?: { until: number; cause: string };
  /** This biome's Merchant: the moving pop-up (51-past-hikes-pop-up-shops-and-trail-signs.md, section 2.3). */
  popup?: PopupState;
  /**
   * The Woods Monster has come in this biome. No longer read: he rests by days
   * now (`GameState.woodsMonsterDay`; 84, section 1.4). Older saves hold it.
   */
  monsterMet?: boolean;
}

/**
 * The Merchant's pop-up in a biome: a ranger's version on a tile for a few
 * days, then packed up for a day, then on another tile with another ranger.
 * Its stock is the tile's `shop`.
 */
export interface PopupState {
  themeId: StationThemeId;
  /** Its tile while it's up; null while it's packed up. */
  tileId: TileId | null;
  /** The day it opened, and its last day there. */
  opened: number;
  until: number;
  /** While it's packed up: the morning it pops up again. */
  back?: number;
  /** The tile it left: it pops up somewhere else. */
  left?: TileId;
  /** How many times it has opened in this biome (it seeds the next one's stream). */
  count: number;
  /**
   * New stock bought here (53-dec-7, section 7): every NEW STOCK and ↻ so
   * far, which seeds the next one's stream. Missing is 0.
   */
  rolls?: number;
  /** Free NEW STOCK or ↻ used at this opening (58, section 2: Knows a Guy). Missing is 0. */
  freeRefreshes?: number;
}

// ── The trail record (80, section 1.1) ─────────────────────────────────────

/** A tile of a recorded map: what drawing it again needs, and nothing else. */
export interface TrailTile {
  id: TileId;
  row: number;
  col: number;
  kind: TileKind;
  special?: SpecialSpace;
  /** Narrow Path only: the number its icon shows. */
  narrowCapacity?: number;
  feature?: SideFeature;
  /** Its nodes' kinds, as the section started (the land is drawn from those). */
  nodes?: NodeKind[];
}

/** A section's map as it started, trimmed to what the recap draws. */
export interface TrailMap {
  tiles: TrailTile[];
  lines: Pick<Line, 'id' | 'a' | 'b' | 'kind'>[];
  trailheadId: TileId;
  checkpointId: TileId;
}

/** A band of the Illustrated map's land, from a row up (Black Diamond's areas). */
export interface TrailBand {
  fromRow: number;
  palette: import('../content/areas').AreaDef['palette'];
}

export interface TrailSection {
  /** Its sectionIndex (an Endless loop has its own). */
  index: number;
  biome: BiomeId;
  /** The day it started. */
  day: number;
  /** Black Diamond's area bands, as the map used them. */
  bands?: TrailBand[];
  map: TrailMap;
  /** Filled in when the section ends: who first walked each line, and the tiles visited. */
  walked?: Record<LineId, HikerId>;
  visited?: TileId[];
}

export interface TrailMove {
  /** The section's index. */
  s: number;
  day: number;
  phase: Phase;
  /** Who moved: the one who led. */
  by: HikerId;
  from: TileId;
  to: TileId;
  /** Hikers brought along (Move All) or carried. */
  with?: HikerId[];
  /** A move more than one line long (Shifty II): the real lines on the way. */
  via?: LineId[];
}

/** The hike's trail so far: each section's map and every move (80, section 1.1). */
export interface TrailRecord {
  /** Each section the party has hiked, oldest first: the newest BALANCE.ui.recap.keepSections. */
  sections: TrailSection[];
  /** Every move, in order. A move whose section is no longer kept goes with it. */
  moves: TrailMove[];
}

// ── Night events ───────────────────────────────────────────────────────────

/** One hiker a night event hit: what happened, as a sentence and a short chip. */
export interface NightHit {
  hikerId: HikerId;
  outcomeId: string;
  text: string;
  chip: string;
}

// ── Weather ────────────────────────────────────────────────────────────────

/** Storm and Fog are gone for now; Wind is new (Phase 10.6). */
export type WeatherId = 'clear' | 'rain' | 'snow' | 'wind' | 'heatwave';

export interface WeatherState {
  today: WeatherId;
  /** The day this weather began. Its hiker effect starts the day after (a grace day). */
  since: number;
  /** The weather on each coming day, tomorrow first (at least the forecast's length). */
  ahead: WeatherId[];
  /** Its own RNG stream for the schedule, so planning ahead doesn't shift other draws. */
  rng: RngState;
  /** Debug and tests: the weather stays as it is. */
  hold?: true;
}

// ── Hikers ─────────────────────────────────────────────────────────────────

/** Plush (Nov 20 update): stuffed animals that aren't quite real (07-characters.md). */
export type Family = 'human' | 'dog' | 'cat' | 'plush';
export const FAMILY_IDS: readonly Family[] = ['human', 'dog', 'cat', 'plush'];
export type HikerStatus = 'active' | 'passedOut' | 'abandoned' | 'checkedIn';

/** Trail, Utility or Morale. */
export type TraitType = 'T' | 'U' | 'M';
/**
 * What a slot holds: one type, either of two, any (W), or a Duo's Tag Team
 * trait (`tag`), which only a Tag Team trait fits.
 */
/**
 * `trail`: a learned Skill Trails trait (Phase 10.7). A designed hiker has no
 * slots to fill: their `slots` list what their trees give them, kept in step
 * with `trails` by src/engine/trails.ts. Nothing can be put in one by hand.
 */
export type SlotType = TraitType | 'T/U' | 'T/M' | 'U/M' | 'W' | 'tag' | 'trail';
export const SLOT_TYPES: readonly SlotType[] = ['T', 'U', 'M', 'T/U', 'T/M', 'U/M', 'W', 'tag'];

/**
 * What a character is good at (09-hikers.md, "Names and classes"; Phase 10.7).
 * A designed hiker's classes are their 3 trees' classes, in tree order. Tank
 * is now Leader, Guardian is Watcher and Moneymaker is Merchant.
 */
export type ClassId =
  | 'leader'
  | 'follower'
  | 'scout'
  | 'trekker'
  | 'scavenger'
  | 'crafter'
  | 'chef'
  | 'smith'
  | 'tailor'
  | 'architect'
  | 'packer'
  | 'naturalist'
  | 'moneymaker'
  | 'support'
  | 'controller'
  | 'entertainer'
  | 'academic'
  | 'hardy'
  | 'challenger'
  | 'jack';
/** In area order: Movement, Resources, Utility. */
export const CLASS_IDS: readonly ClassId[] = [
  'leader',
  'follower',
  'scout',
  'trekker',
  'scavenger',
  'crafter',
  'chef',
  'smith',
  'tailor',
  'architect',
  'packer',
  'naturalist',
  'moneymaker',
  'support',
  'controller',
  'entertainer',
  'academic',
  'hardy',
  'challenger',
  'jack',
];

/**
 * Morale types (09-hikers.md; Phase 10.7): one per hiker, checked at the end
 * of every phase for +1, −1 or nothing. They replace the Morale traits.
 * Stinky is the Grinch's alone (85-holiday-hikers-skill-trails.md, section
 * 6.2): nothing rolls or offers it to anyone else.
 */
export type MoraleTypeId =
  | 'extrovert'
  | 'introvert'
  | 'ambivert'
  | 'foody'
  | 'energetic'
  | 'wanderlust'
  | 'homebody'
  | 'stinky';
export const MORALE_TYPE_IDS: readonly MoraleTypeId[] = [
  'extrovert',
  'introvert',
  'ambivert',
  'foody',
  'energetic',
  'wanderlust',
  'homebody',
  'stinky',
];

/** A class's area: what its tree is named for (Leader Path, Moneymaker Path, Challenger Path). */
export type ClassArea = 'movement' | 'resources' | 'utility';
export const CLASS_AREAS: readonly ClassArea[] = ['movement', 'resources', 'utility'];

/**
 * A trait's setting, stored with it on the hiker: a node ([Node] Finder,
 * Conservationist [X]), two nodes (Location [X/Y]), or one or two actions
 * (Traveler [X], Action [X/Y]).
 */
export interface TraitSetting {
  x?: string;
  y?: string;
}

export interface TraitSlot {
  type: SlotType;
  traitId: TraitId | null;
  /** The trait's setting, when it has one. */
  setting?: TraitSetting;
  /**
   * Today's pick, for a trait that changes each morning: the trait Quirky or
   * Zany is today, Nosework's node, Moody's condition. Only counts on `day`.
   */
  daily?: { day: number; pick: string };
}

/**
 * Where XP comes from (01-design-doc.md, "XP"). Craft, scavenge and fire are
 * action XP, under the row rule; the rest are milestones. `trait` is XP a
 * trait gives (Storyteller); `shared` is XP passed on (Wise, VR Headset),
 * which nothing adds to or passes on again.
 */
/** How a challenge went without being played (59, section 20). */
export type RemovedHow = 'burned' | 'skipped' | 'mastered';

export type XpSource =
  | 'checkpoint'
  | 'objective'
  | 'challenge'
  | 'reward'
  | 'wonder'
  | 'item'
  | 'trait'
  | 'craft'
  | 'scavenge'
  | 'fire'
  | 'shared'
  | 'debug';

/** One choice in a trait pick: a trait (with its setting, if it has one) or a new empty slot. */
export type TraitOption =
  { kind: 'trait'; traitId: TraitId; setting?: TraitSetting } | { kind: 'slot'; slot: SlotType };

/**
 * A trait pick waiting for the player, rolled with the seeded RNG so a reload
 * shows the same choices: a level-up's offer (opened at the camp step, or
 * from the debug panel), or an Old Photo's 3 traits for one slot.
 */
export interface TraitPick {
  hikerId: HikerId;
  source: 'levelUp' | 'oldPhoto';
  /** The level being reached (a level-up). */
  level?: number;
  options: TraitOption[];
  /** Old Photo: the slot whose trait the pick replaces. */
  slot?: number;
}

/** A timed condition on a hiker. Phase 5 gives it timing; Phase 6 its effects. */
/**
 * How a condition's time is counted. Phases tick down at the end of every
 * phase; days and nights at camp. 'weather' never ticks: it lasts until the
 * weather that caused it ends (Shivering, Burning).
 */
export type ConditionUnit = 'days' | 'phases' | 'nights' | 'weather';

export interface ConditionInstance {
  id: ConditionId;
  remaining: number;
  unit: ConditionUnit;
  /** Allergies: which node. */
  node?: NodeType;
  /** A condition that starts when this one ends ("Hangry, then Nauseous"). */
  then?: { id: ConditionId; remaining: number; unit: 'days' | 'phases' | 'nights' };
  /**
   * Added during this phase (or, for days, during the camp step): its first
   * tick doesn't count.
   */
  fresh?: true;
  /** Stacking conditions (Shivering, Burning): how many. */
  stacks?: number;
  /** What its stat change actually moved, given back or taken back when it ends (Sleepy, Energized). */
  applied?: Partial<Record<StatName, number>>;
}

export type EquipSlot = 'body' | 'feet' | 'gear';

/** An item's effect that lasts a while after it's used (docs/design/03-items.md). */
export interface ItemBoost {
  itemId: ItemId;
  quality?: 1 | 2 | 3 | 4 | 5;
  /** Phases or nights left, counting this one. */
  remaining: number;
  unit: 'phases' | 'nights';
  /** What was picked when it was used (the Swiss Army Knife's resource). */
  choice?: string;
  /** Only works on this tile (a Supply Map). */
  tileId?: TileId;
  /** Gone after one scavenge on its tile (a Supply Map). */
  once?: true;
}

/** One item a hiker carries (docs/design/03-items.md). */
/**
 * A shelter set up on a tile (Phase 10.6: carried and set up, not left
 * behind). While it's up it takes no pack slot, and everyone on the tile is
 * sheltered.
 */
export interface PlacedShelter {
  uid: string;
  itemId: ItemId;
  /** Times it can still be set up after this one. At 0 it's thrown away when packed. */
  deploymentsLeft: number;
  /** Who set it up; none when Ruins built it. It packs itself when they leave. */
  by?: HikerId;
  /** The pack item it came from, so packing it gives the same card back. */
  itemUid?: string;
  /** Medic Tent: hikers it has healed, as "hikerId@sectionIndex" (once per hiker in each biome). */
  healed?: string[];
  /** Its Quality (Phase 12c): sets its sleep Energy. 3 when missing (an older save, Ruins). */
  quality?: 1 | 2 | 3 | 4 | 5;
}

export interface ItemInstance {
  uid: string;
  itemId: ItemId;
  /** Quality 1–5 (3 when missing). Shelters and trinkets have one since Phase 12c. */
  quality?: 1 | 2 | 3 | 4 | 5;
  /** Tools: uses left. */
  usesLeft?: number;
  /**
   * Tools: uses it was made with on top of its Quality's (Beautiful View II,
   * Gorgeous View II; 77, section 2.1), counted in `usesLeft` and in the
   * card's most.
   */
  madeUses?: number;
  /** Tools: carries The Proper Way's extra use (counted in usesLeft), lost when it leaves that pack. */
  extraUse?: true;
  /** Food: bites left. */
  bitesLeft?: number;
  /** Shelters (Phase 10.6): times it can still be set up (full when missing). */
  deploymentsLeft?: number;
  /** Clothes: days of durability left. Trinkets that work while carried: Mana left (days). */
  durability?: number;
  /** Food eaten one bite a day (Advent Calendar): the day of the last bite. */
  lastBiteDay?: number;
  /** Food: gives this much more (or less) Appetite (a challenge's −1, Meatball Soup's +1). */
  appetiteMod?: number;
  /**
   * Food: why `appetiteMod` is what it is, by source words ("Meatball Soup":
   * 1, "a challenge": −1), for the card (59-injuries-slots-and-black-diamond.md,
   * section 16). Changed only through `changeFoodAppetite`. Missing on a card
   * from before: its change reads by its sign.
   */
  appetiteFrom?: Record<string, number>;
  /**
   * Food that remembers who has eaten from it (54-difficulty-storm-and-food.md,
   * section 1): the Old Spaghetti Factory's Happy once per hiker, Meatball
   * Soup's and Butterfinger's first bite. Empty or missing: nobody yet.
   */
  eatenBy?: HikerId[];
  /** Made with a node, which its effect needs (Birkenstocks), or rolled (a Resource Pack). */
  node?: NodeType;
  /** A Resource Pack that rolled every node (37-item-tiers.md, section 7): any resource. */
  everyNode?: true;
  /** Clothes: a full durability above the usual (Fort Rock's reward, an Engineering Vest). */
  maxDurability?: number;
  /** Clothes a Stylish hiker has put on: their extra days were given (once per item). */
  styled?: true;
  /**
   * A small look of its own: an Advent Chocolate's wrapper (1–6; 85-holiday-
   * hikers-skill-trails.md, section 4.5), picked at random when it's made.
   */
  colorway?: number;
  /**
   * Who crafted it (58, section 2; missing on items made before Dec 9): a
   * maker's steps can change what it does (Mitchell's Wine). Puked Nuggets a
   * Nugget Puker made (44-phase-12g.md, section 13) stay in that hiker's bag
   * until Nugget Puker III, and anyone else who eats them hears of it.
   */
  madeBy?: HikerId;
  /** A Present: its color, tier and Quality, and what its maker's steps put in it (85, section 2). */
  present?: PresentInside;
  /** An Advent Chocolate: what each bite does, set when it's made (85, section 4.5). */
  chocolate?: ChocolateInside;
}

/**
 * A Present's color (85-holiday-hikers-skill-trails.md, section 2): it says
 * how it's made, its wrapping, and how it opens.
 */
export type PresentColor = 'red' | 'yellow' | 'purple' | 'green' | 'black';
export const PRESENT_COLORS: readonly PresentColor[] = [
  'red',
  'yellow',
  'purple',
  'green',
  'black',
];

/** A Present's tier, set when it's made. Everything inside is at this tier. */
export type PresentTier = 1 | 2 | 3;

/** What a Red or a Green Present can be full of. */
export type PresentType = 'food' | 'clothes' | 'tool' | 'shelter';
export const PRESENT_TYPES: readonly PresentType[] = ['food', 'clothes', 'tool', 'shelter'];

export interface PresentInside {
  color: PresentColor;
  tier: PresentTier;
  /** 1 to 5; a Yellow's is always 5. */
  quality: 1 | 2 | 3 | 4 | 5;
  /** A Green Present's: what it's full of. */
  type?: PresentType;
  /** Who made it. None for one nobody in the party made. */
  maker?: HikerId;
  /** The maker's steps at the levels they had when it was made, for whoever opens it (section 2.3). */
  kept?: PresentKept;
}

export interface PresentKept {
  /** Red Present IV: the deal's bottom row is another type (1), and its top row too (2). */
  rows?: 1 | 2;
  /** Yellow Present: each item's chance to be a tier higher, for an opener with this much Morale. */
  higher?: { chance: number; morale: number };
  /** Yellow Present II and III: 1 more item for each of these the opener's Morale reaches. */
  extras?: number[];
  /** Yellow Present IV: it opens as a deal of one type, or with a type for each row. */
  grid?: 'one' | 'rows';
  /** Purple Present: the flips (2 is the second) that don't lose Quality. */
  steady?: number[];
  /** Purple Present IV: the opener's random good condition, for this long. */
  good?: { n: number; unit: 'phases' | 'days' };
}

/** What each bite of an Advent Chocolate does. */
export interface ChocolateInside {
  appetite: number;
  /** The condition it gives, if any, and for how long. */
  condition?: string;
  n: number;
  unit: 'phases' | 'days';
  /** How many bites it was made with (Advent Calendar II). */
  bites: number;
}

export interface Inventory {
  bag: ItemInstance[];
  equipped: Partial<Record<EquipSlot, ItemInstance>>;
  resources: Partial<Record<ResourceId, number>>;
}

/** How many times an ability was used in its current period (day, phase or biome). */
export interface AbilityUse {
  period: string;
  count: number;
}

export interface Hiker {
  id: HikerId;
  name: string;
  family: Family;
  /** Their party color, from their spot when the run started (Phase 10b): the still shade. */
  color?: string;
  /**
   * Their player color (56-custom-black-diamond-and-shop.md, section 19.5),
   * from their spot's color on the pass when the run started, so the hike
   * keeps its look if the pass changes colors later. An older save has none
   * (plain colors).
   */
  colorId?: PlayerColorId;
  placeholder?: boolean;
  /** Their classes: which Trail and Utility traits level-ups offer them. */
  classes: ClassId[];
  /** Who they are, for special and unique traits that belong to certain characters. */
  characterId?: string;
  /** A dev-only test hiker (no art). Never in the real roster. */
  test?: true;
  /** A Duo: the two characters sharing this hiker card (Boss & Gracie). */
  duo?: readonly [string, string];
  status: HikerStatus;
  tileId: TileId;
  stats: Stats;
  /** A move their shoes gave them that doesn't use their action (Hiking Crocs, Work Boots). */
  freeMove?: { itemId: ItemId; day: number };
  /** Blueprints this hiker knows: crafted, taught or found. They leave if the hiker abandons. */
  blueprints?: ItemId[];
  /** The tier they craft each type at, when above BALANCE.items.craft.startTier (a workbench). */
  craftTier?: Partial<Record<ItemTypeName, number>>;
  /**
   * What they crafted on this hike, by type and then tier (58-hikers-unlocks-
   * and-crafters.md, section 12.2): enough of a tier teach the next
   * (items/learnTier.ts). Save v61; a hike from before counts from the update.
   */
  crafted?: Partial<Record<ItemTypeName | 'present', Partial<Record<number, number>>>>;
  /** Strikes toward passing out. */
  injuries: number;
  /**
   * Lost, from the Storm (54-difficulty-storm-and-food.md, section 6.3): 0
   * until the storm first catches them, then it only goes up. Not a
   * condition, so cures never touch it; it lasts the whole hike.
   */
  lost: number;
  slots: TraitSlot[];
  conditions: ConditionInstance[];
  inventory: Inventory;
  /**
   * Skill Trails (Phase 10.7): the steps learned, in order, and the toggles
   * switched off (by trait id; every toggle starts on). Only the designed
   * hikers have it.
   */
  /**
   * Steps learned, toggles switched off, and steps raised past level 1
   * (26-fixes-and-wyatt-trees.md, section 5.1).
   */
  trails?: {
    learned: string[];
    off?: string[];
    levels?: Partial<Record<string, number>>;
    /**
     * What a step rolled for this hiker as it was learned and raised, by step
     * id, in order (Golden Crafter's item types; 55, section 32). Save v53.
     */
    rolled?: Partial<Record<string, string[]>>;
  };
  /** Sitting by the fire this phase (39-phase-12c.md, section 22), and whether its Morale came. */
  byFire?: true;
  fireMorale?: true;
  /** Stat changes waiting for the start of the next phase (LaCroix's −1 Energy). */
  later?: { stat: StatName; n: number; cause: string }[];
  /**
   * Luck for their scavenging and crafting until a phase number, counting it
   * (58, section 1: Singer III's "+1 Luck for a phase").
   */
  luckBonus?: { amount: number; until: number; cause: string };
  /** Their morale type, checked at the end of every phase (Phase 10.7). */
  moraleType?: MoraleTypeId;
  /** Has used their action this phase. */
  acted: boolean;
  /** Has slept this night. */
  slept: boolean;
  /** Is keeping watch tonight: hikers on this tile are safe from the night event. */
  watching?: true;
  /**
   * Passed out: camp steps left before they abandon the hike. It drops at each
   * camp step where no active hiker shares their tile.
   */
  countdown?: number;
  /**
   * The area reached (`state.stage`, 0 to 2) when they left the hike
   * (59-injuries-slots-and-black-diamond.md, section 12): their Nightmare
   * card counts only to there. Kept on hikes with areas.
   */
  leftAtStage?: number;
  /** The passed-out hiker this hiker is carrying: they travel along on every move. */
  carrying?: HikerId;
  /** Items used for an effect that lasts a while (a Shovel this phase, Bear Spray for nights). */
  boosts?: ItemBoost[];
  /** The tile this hiker last moved from (Tourist Trap sends them back). */
  cameFrom?: TileId;
  abilityUses: Record<string, AbilityUse>;
  /** XP this hiker earned. Since Phase 10.7 it all goes into the party bar too. */
  xp: number;
  /** The old system's levels (before Phase 10.7). Hikers no longer level up on their own. */
  level: number;
  /** Levels reached that still wait for the camp step to be picked. */
  pendingLevels?: number;
  /**
   * The XP row rule: the furthest row reached in this section, and the day
   * they first got there. Action XP only counts on that row, that day.
   */
  xpRow?: { section: number; row: number; day: number };
  /** Permanent raises to a stat's maximum (Sleeping Giant's +2 maximum Energy). */
  maxBonus?: Partial<Record<StatName, number>>;
  /** The last day they moved (Wanderlust: "didn't move the day before"). */
  lastMovedDay?: number;
  /** The last day they faced a challenge (Thrill-Seeker: "facing no challenge the day before"). */
  lastChallengeDay?: number;
}

// ── Scavenging ─────────────────────────────────────────────────────────────

/** Card rarity, from most to least common. */
export type Rarity = 'common' | 'uncommon' | 'rare' | 'veryRare' | 'legendary' | 'mythic';
export const RARITIES: readonly Rarity[] = [
  'common',
  'uncommon',
  'rare',
  'veryRare',
  'legendary',
  'mythic',
];

/** Every kind of scavenge card (docs/design/01-design-doc.md, "Scavenge cards"). */
export type ScavengeCardType =
  | 'resource'
  | 'x2'
  | 'x3'
  | 'pair'
  | 'trio'
  | 'mixed'
  | 'wild'
  | 'wildX2'
  | 'varietyWild'
  | 'varietyPair'
  | 'varietyBundle'
  | 'choice'
  | 'choiceX2'
  | 'pickOfTheWild'
  | 'pairOfTheWild'
  | 'bundleOfTheWild'
  | 'caps'
  | 'toolFind'
  | 'foodFind'
  | 'clothesFind'
  | 'shelterFind'
  | 'trinketFind'
  | 'choiceTool'
  | 'choiceFood'
  | 'choiceClothes'
  | 'choiceShelter'
  | 'choiceTrinket'
  /** Item cards (Nov 14 update): the real item, Quality rolled, face up when flipped. */
  | 'toolCard'
  | 'foodCard'
  | 'clothesCard'
  | 'shelterCard'
  | 'trinketCard';

/**
 * Why a hiker was safe from a night event: someone kept watch, a shelter, a
 * Camping Lamp on or next to their tile, or an item of their own (Bear Spray).
 */
export interface NightSafe {
  hikerId: HikerId;
  why: 'watch' | 'shelter' | 'lamp' | 'item';
  by?: HikerId;
  item?: ItemId;
}

/** One dealt card. Its contents are rolled when it's dealt; a Wild's stay hidden until taken. */
export interface ScavengeCard {
  type: ScavengeCardType;
  rarity: Rarity;
  /**
   * The node the card came from (its art and resources); taking it drains the
   * biome's Abundance. Null only on a tile with nothing but Cap nodes.
   */
  node: NodeType | null;
  /** A resource card that came up Empty (low Abundance): it gives nothing. */
  empty?: true;
  /** Mixed cards: the second node. */
  node2?: NodeType;
  /** Came from a Bounty node (extra Abundance cost). */
  bounty?: true;
  /** What the card gives, when it's fixed (Resource, ×2, Pair, Wild, Variety…). */
  resources?: ResourceId[];
  /** Choice cards: the player picks `count` resources from a node or from all 16, `each` of every pick. */
  pick?: { count: number; from: NodeType | 'all'; each: number };
  caps?: number;
  /** Item finds: the item. Choice items: the items to pick 1 from. */
  items?: ItemId[];
  /** An item card's Quality, rolled when it was dealt (the plain curve); kept as it is. */
  itemQuality?: 1 | 2 | 3 | 4 | 5;
  flipped: boolean;
  /** Already taken, on a scavenge that keeps more than one card (a Sack). */
  taken?: true;
  /** Turned into the weather's node's resources by the weather (Phase 10.6): shows its icon. */
  weather?: WeatherId;
  /** Greyed out by Fatigued (42-phase-12e.md, section 13): it can't be flipped or taken. */
  tired?: true;
  /** Came from a random node (Lost; 42-phase-12e.md, section 20). */
  lost?: true;
}

/** A line in the scavenge window's bonuses pop-over: what's changing this draw, and why. */
export interface ScavengeBonus {
  source: string;
  label: string;
  /**
   * Luck (green), extra cards or better odds (gold), a drawback (red), or
   * just how this place is (the biome's resources, 43-phase-12f.md section 5).
   */
  tone: 'luck' | 'bonus' | 'warning' | 'info';
}

/** Bonus resources a trait offers on this scavenge (Copier, Copydog). */
export interface ScavengeBonusOffer {
  source: string;
  /** Extra copies of the first resource taken. */
  count: number;
  /** Appetite for each one; 0 means they come free and are always taken. */
  appetiteEach: number;
}

/** Item types (the same as ItemType in effects.ts, here for the state's shape). */
/** The types a recipe can make (a Present is wrapped, not crafted: `wrapPresent`). */
export type ItemTypeName = 'tool' | 'clothes' | 'food' | 'shelter' | 'trinket';

/** One resource in one space of a recipe, and who gives it. */
export interface PaidSlot {
  from: HikerId;
  resource: ResourceId;
}

/** A basic craft, paid for and dealt, waiting for the crafter to pick 1. */
export interface PendingCraft {
  hikerId: HikerId;
  type: ItemTypeName;
  /**
   * `changed`: a card Chaotic Crafter turned into another type (42-phase-12e.md,
   * section 20). `raised`: a card a Magic Hammer made a tier higher (53-dec-7,
   * section 20); keeping it spends the Hammer's Mana. An older deal has none.
   */
  /** `faceUp`: started face up (Art Gallery); `interpreted`: changed type (Up to Interpretation). */
  options: {
    itemId: ItemId;
    quality?: 1 | 2 | 3 | 4 | 5;
    changed?: true;
    raised?: true;
    faceUp?: true;
    interpreted?: true;
  }[];
  /**
   * The 3×3 deal (37-item-tiers.md, section 4): how many cards can be flipped,
   * and which are face up so far. Only a face-up card can be kept. An older
   * save's deal has neither: every card counts as face up.
   */
  flips?: number;
  flipped?: number[];
  /** Extra durability for clothes (Engineering Vest). */
  durability?: number;
  /** Food: Appetite added to every bite (Garbage Connoisseur's swaps; Phase 10.7). */
  biteMod?: number;
  /** Cards greyed out by Fatigued (42-phase-12e.md, section 13): they can't be flipped or kept. */
  tired?: number[];
  /** What was paid, for the log. */
  paid: PaidSlot[];
  /** The tier dealt (44-phase-12g.md, section 7.1); an older save's deal has none. */
  tier?: number;
  /**
   * The craft's Energy, paid after the take (44-phase-12g.md, section 7.2).
   * An older save's deal has none: its Energy was paid already.
   */
  energyCost?: number;
  /**
   * Software Engineer II (58, section 1): the flip (0 for the first) whose
   * card is swapped, as it's turned over, for this one a tier higher.
   */
  swapUp?: { flip: number; card: PendingCraft['options'][number] };
  /** The deal is a Present being opened, not a craft (85, section 2.2). */
  present?: OpenPresent;
}

/** A Present's deal: whose cards, how many are still to keep, and the ones kept so far. */
export interface OpenPresent {
  color: PresentColor;
  tier: PresentTier;
  /** The Quality it's opened at (Slop Lover raises a Quality 1 one's). */
  quality: 1 | 2 | 3 | 4 | 5;
  /** Cards still to keep: 1, and more with Present Peeker IV or a Yellow's extra items. */
  keeps: number;
  /** The cards kept so far (by index): the rest of the deal stays open. */
  taken: number[];
  /** Purple: the flips (2 is the second) that don't lose Quality. */
  steady?: number[];
}

/** An open scavenge: dealt, waiting for the hiker to take a card. */
export interface PendingScavenge {
  hikerId: HikerId;
  tileId: TileId;
  cards: ScavengeCard[];
  luck: number;
  bonuses: ScavengeBonus[];
  /** The RNG before the deal. "Not now" puts it back, so dealing again gives the same cards. */
  rngBefore: RngState;
  bonusOffers?: ScavengeBonusOffer[];
  /** Butterfingers: the chance the card taken slips away. */
  dropChance?: number;
  /** A Sack: how many more cards can be kept after the first. */
  keeps?: number;
  /** Glasses: cards left to reroll in this scavenge. */
  rerolls?: number;
  /** Cards taken so far (with a Sack, the window stays open for the next). */
  took?: number;
}

/** Who scavenged where today (Copier, Copydog, and the night's Abundance recovery). */
export interface ScavengeRecord {
  hikerId: HikerId;
  tileId: TileId;
  nodes: NodeType[];
  /** The phase it was in (Copydog's "earlier this phase"; Phase 10.7). Older records have none. */
  phase?: Phase;
}

// ── Challenges, opportunities and Trials ───────────────────────────────────

/** A card's rolled numbers (see src/engine/challenges/rolls.ts). */
export interface CardRolls {
  x: Record<string, number>;
  /** Each hiker's own Y values. */
  y: Record<HikerId, Record<string, number>>;
  /** Which "(25%)" parts made it onto the card. */
  includes: Record<string, boolean>;
  /** Fox with a Specific Taste: the resources it'll take. */
  options?: ResourceId[];
  /** The Luck used for X (the average of the hikers entering). */
  luck: number;
}

/**
 * A challenge waiting on the party (Phase 5). It opens when the first hiker
 * lands on a tile and blocks everything else until it's resolved.
 */
export interface OpenChallenge {
  cardId: string;
  tileId: TileId;
  /** A minigame challenge: traits that act when one opens have looked at it (Minigame Master). */
  looked?: true;
  /** The hiker who led the group onto the tile, if a Move All did (Alpha Dog). */
  leaderId?: HikerId;
  /** The tier it plays at, and its range scale (Tier III one tier up: ×1.5). */
  tier: 1 | 2 | 3;
  scale: number;
  /** The tier it shows (I to V; above III, a Tier III card scaled up). Older saves: `tier`. */
  shownTier?: number;
  /** The hikers on the tile when it was revealed: only they're affected. */
  hikerIds: HikerId[];
  rolls: CardRolls;
  /**
   * Opened on a challenge space or an extreme one: passing it opens the
   * reward crates (49-tutorial-gallery-and-rewards.md, sections 6 and 7).
   */
  special?: 'challenge' | 'extreme';
  /** An extreme space: the tiers it added over the biome's, after the cap (0 when capped). */
  extraTiers?: number;
  /** A Choice space: the other challenge, with its own rolls, until the party picks one. */
  alternative?: { cardId: string; rolls: CardRolls };
  /**
   * Its card was face up on the map before anyone landed (scouted, a peek, a
   * passing challenge left face up): the card reveal deals it face up, with
   * no "!" and no sting (47-opportunities-and-new-challenges.md, section 3.1).
   */
  faceUp?: true;
  /** An opportunity (47, section 5.2): the hikers who've used it, this time or before. */
  usedBy?: HikerId[];
  /** Secret Tunnel: the hikers who'll go through together when it closes. */
  going?: HikerId[];
  /** Hot Springs: soaks left (47, section 7.8). */
  soaks?: number;
  /** A Trial's targets, picked when it's revealed so the pop-up can show them. */
  trial?: { targetTile?: TileId; resource?: ResourceId; itemType?: ItemTypeName };
  /** Button opportunities: presses so far, by button (and hiker, for per-hiker buttons). */
  presses?: Record<string, number>;
  /** A minigame challenge's version, picked by the tile (24-challenges-reset.md, section 4). */
  version?: number;
  /**
   * Hikers on the tile who sit this one out, and why (Alpha Dog II: "Alpha
   * Dog"), with their own line when the trait has one (Hidden: "Pepper is
   * hiding. He sits this one out.").
   */
  sitOut?: { hikerId: HikerId; source: string; line?: string }[];
  /**
   * The Woods Monster took this card's place (53-dec-7, section 17): its id,
   * the tier it showed (I to V) and its version. He plays its punishment at
   * his own tier, and the reveal deals its back before he shows.
   */
  replaced?: ReplacedCard;
  /** The Woods Monster's gift: what his three tomes hold, from the left (84, section 4). */
  gifts?: MonsterGift[];
  /** Online: the hiker who met him, whose player settles a tie over the gifts (87, section 4.7). */
  metBy?: HikerId;
}

/**
 * One of the Woods Monster's gifts, for the whole party
 * (84-woods-monster-entrance-gift-and-song.md, section 4.2): a stat to full,
 * an injury healed, a good condition for a few days, or an item each.
 */
export type MonsterGift =
  | { kind: 'appetite' | 'energy' | 'morale' | 'heal' | 'item' }
  | { kind: 'condition'; condition: string };

/** The card the Woods Monster replaced (53-dec-7-fixes-games-and-dodge-weather.md, section 17). */
export interface ReplacedCard {
  cardId: string;
  /** The tier it showed, I to V. */
  tier: number;
  version?: number;
}

/**
 * Counts kept over the whole run, for Wonder goals (Nov 6 update, 3c). Saved
 * and migrated like everything else.
 */
/** What the score counts as the hike goes (43-phase-12f.md, section 11). */
export interface ScoreTally {
  /** Challenges the party took on: one each, however many hikers tried. */
  faced: number;
  /** Each hiker's try at a challenge, retries included. */
  attempts: number;
  /** Each hiker who passed a try. */
  passes: number;
  /** Every cap the party gained, from any source (spending doesn't lower it). */
  capsGained: number;
  crafted: number;
  /** Every injury any hiker took, Submit to Injury included. */
  injuries: number;
  /** The challenges already counted in `faced` ("section:tile"). */
  seen: string[];
  /**
   * Challenges beaten (54-difficulty-storm-and-food.md, section 7.1): each
   * one once, when any hiker passes it. Black Diamond's board and the hike
   * graph read it.
   */
  beaten: number;
  /** The challenges already counted in `beaten` ("section:tile"). */
  beatenSeen: string[];
  /**
   * Running totals by hiker, for the hike graph (54-difficulty-storm-and-food.md,
   * section 9.1): each challenge they passed, and each item they crafted.
   */
  passedBy: Record<HikerId, number>;
  craftedBy: Record<HikerId, number>;
  /**
   * The results table's running totals by hiker (55-medium-fixes-caps-and-the-shop.md,
   * section 7.3), counted from the log as it grows.
   */
  by: Record<HikerId, HikerTotals>;
  /** Each hiker's tries at challenges (the Perfection Tracker; 56, section 2.7). Older saves: none. */
  triedBy?: Record<HikerId, number>;
  /** The next event id to count into `by` (events before it are counted). */
  counted: number;
  /**
   * Pass and play (72-pass-and-play.md, section 8): each hiker's own counts,
   * so each player's column adds up their hikers. Single player has none.
   */
  byHiker?: Record<HikerId, HikerScore>;
  /** Pass and play: caps no hiker earned (a night event, a Wonder, the station). */
  sharedCaps?: number;
  /** Co-op: XP no hiker earned (92-co-op-shared-grade.md, section 3): a level roll's, a head start. */
  sharedXp?: number;
  /** Counted only from when scoring arrived (an older save). */
  partial?: true;
}

/**
 * A hiker's own score counts in pass and play (72-pass-and-play.md, section
 * 8). Over every hiker, with the shared caps, they add up to the party's.
 */
export interface HikerScore {
  attempts: number;
  passes: number;
  capsGained: number;
  crafted: number;
  injuries: number;
  /**
   * XP they added to the party's bar (92-co-op-shared-grade.md, section 3).
   * Over every hiker, with `sharedXp`, it adds up to the party's. A hike
   * begun before this has none.
   */
  xp?: number;
}

/**
 * A hiker's running totals for the results table (55-medium-fixes-caps-and-the-shop.md,
 * section 7.3). Challenges passed and items crafted are kept beside them
 * (`passedBy`, `craftedBy`).
 */
export interface HikerTotals {
  /** Caps found: what they scavenged, sold or won, and the party's rewards for challenges they passed. */
  caps: number;
  /** Resources gathered: scavenged, or given to them by a card. */
  resources: number;
  /** Food eaten: each bite and drink. */
  food: number;
  /** Tiles walked: each move, theirs or one they were brought along on (not carried). */
  tiles: number;
  /** Injuries taken (healing doesn't lower it). */
  injuries: number;
  /** Energy spent on their turns (not what the night or the storm took). */
  energy: number;
  scavenges: number;
  /** Nights on watch. */
  watches: number;
  /** Lost, from the storm (it only goes up). */
  lost: number;
}

/**
 * The hike graph's row for one phase (54-difficulty-storm-and-food.md,
 * section 9.1): taken at the end of every phase, and once when the hike ends.
 */
export interface PhaseSnap {
  day: number;
  phase: Phase;
  section: number;
  /** The area reached (56-custom-black-diamond-and-shop.md, section 11.3), where the hike has areas. */
  stage?: number;
  /** Endless's loop, once the party is on one (56, section 15). */
  loop?: number;
  caps: number; // the party's purse
  hikers: Record<
    HikerId,
    {
      energy: number;
      appetite: number;
      morale: number;
      injuries: number;
      resources: number; // resources held
      passed: number; // running totals
      crafted: number;
      status: 'active' | 'passedOut' | 'checkedIn' | 'abandoned';
      notes: string[]; // what happened this phase, at most [4]
      /** The results table's running totals (55, section 7.3); older snapshots have none. */
      totals?: HikerTotals;
    }
  >;
}

/** One hiker's row in a phase's snapshot. */
export type PhaseSnapHiker = PhaseSnap['hikers'][HikerId];

export interface RunCounters {
  /** Challenges each hiker passed and failed (not Risk challenges). */
  passed: Record<HikerId, number>;
  failed: Record<HikerId, number>;
  /** Items each hiker crafted, by type. Stays empty until Phase 8. */
  crafted: Record<HikerId, Partial<Record<string, number>>>;
  /** Nights in a row each hiker hasn't slept, counted at camp. */
  daysSinceSleep: Record<HikerId, number>;
  /** Shelters built in each section (by section index). */
  sheltersPlaced: Record<number, number>;
  /**
   * Food crafted, and its Appetite over all its bites (an estimate), for the
   * debug panel's stats (Phase 10.6 tuning). Missing in older saves.
   */
  foodCrafted?: { count: number; appetite: number };
  /**
   * Minigame challenges failed, one for each hiker who failed one (58-hikers-
   * unlocks-and-crafters.md, section 17: the Golden TrailMate wants none).
   * A hike from before counts from when it was loaded.
   */
  minigameFails?: number;
  /**
   * Tier V minigame challenges beaten: one a challenge, when at least one
   * hiker passed it (section 17: the Nightmare TrailMate). SKIP IT isn't a
   * win. A hike from before counts from when it was loaded.
   */
  tierVWins?: number;
  /**
   * What the pass's stamps need from this hike (74-stamps-daily-and-pass-
   * and-play.md, section 3.4). Missing until the first count, so a hike
   * from before counts from when it was loaded.
   */
  stamps?: StampCounts;
}

/** One player's share (or the whole hike's) of a hike's stamp counts. */
export interface StampShare {
  /** Challenges beaten by their shown tier, I..V: one a challenge, when it's first beaten. */
  beatenByTier: [number, number, number, number, number];
  /** Minigames beaten (a hiker passed; SKIP IT and Minigame Master don't count) or opportunity games played. */
  gamesBeaten: string[];
  /** Opportunities played, one each time a hiker plays one. */
  opportunities: number;
  /** Dodge challenges won with no life lost. */
  dodgeClean: number;
  /** Items crafted by type ('present' too), by item tier I..V, and the item ids. */
  craftedByType: Partial<Record<string, number>>;
  craftedByTier: [number, number, number, number, number];
  craftedIds: string[];
}

export interface StampCounts extends StampShare {
  /** The lowest Morale any hiker reached (it starts at the party's lowest). */
  lowMorale: number;
  /** Pass and play: each player's share, by the owner of the hikers who did it. */
  byPlayer?: StampShare[];
}

/** A tile a hiker landed on while a challenge was open: it opens next. */
export interface QueuedReveal {
  tileId: TileId;
  hikerIds: HikerId[];
  /** A card's effect starts a challenge of this tier and node (Bear Country). */
  forced?: { tier: 1 | 2 | 3; node: NodeType };
  /** The hiker who led the group onto the tile (Alpha Dog). */
  leaderId?: HikerId;
}

/** A reward crate's label (49-tutorial-gallery-and-rewards.md, section 6.2). */
export type CrateLabel = 'resources' | 'energy' | 'appetite' | 'morale' | 'item';
export const CRATE_LABELS: readonly CrateLabel[] = [
  'resources',
  'energy',
  'appetite',
  'morale',
  'item',
];

/** One crate: its label, and what's inside (rolled as the crates come out, hidden until they open). */
export interface Crate {
  label: CrateLabel;
  /** How many: of one resource, or Energy, Appetite or Morale. 1 for an item. */
  amount: number;
  /** Resources: the one kind inside. */
  resource?: ResourceId;
  /** An item: which one, and its Quality. */
  itemId?: ItemId;
  quality?: 1 | 2 | 3 | 4 | 5;
}

/**
 * The reward crates after a passed challenge space (49, section 6): each
 * hiker who passed picks one, in party order. Everything else waits for them.
 */
export interface CrateOffer {
  /** The log's next event id when they came out: tells one offer from the next. */
  id: number;
  tileId: TileId;
  cardId: string;
  /** The challenge's shown tier (I to V): it sets the amounts. */
  tier: number;
  /** An extreme space: one more crate, and Quality 5 items. */
  extreme?: true;
  crates: Crate[];
  /** The hikers who passed, in party order: they pick in this order. */
  pickers: HikerId[];
  /** Each picker's crate, by its index in `crates`. */
  picks: Record<HikerId, number>;
}

/** The item types a Geocache capsule can hold (76, section 3.2: no shelters). */
export type GeoCacheType = 'tool' | 'clothes' | 'food' | 'trinket';

/** One Geocache capsule: rolled when the cache opens, shown when its opener opens it. */
export interface GeoCacheCapsule {
  type: GeoCacheType;
  /** Its tier (I to the crates' item cap). */
  tier: number;
  itemId: ItemId;
  quality: 1 | 2 | 3 | 4 | 5;
  /** The hiker who opened it. */
  openedBy?: HikerId;
  /** Who got its item, or `'lost'` when every bag on the tile was full. */
  givenTo?: HikerId | 'lost';
}

/**
 * An opened Geocache (76, section 3): 1 to 4 capsules for the hikers on the
 * tile, one each in party order. Everything else waits until it closes.
 */
export interface GeoCacheOffer {
  /** The log's next event id when it opened: tells one offer from the next. */
  id: number;
  tileId: TileId;
  capsules: GeoCacheCapsule[];
  /** The active hikers on the tile when it opened, in party order. */
  openers: HikerId[];
}

/** One thing handed in toward a challenge cost, into requirement `req` of the option. */
export type Gift =
  | { kind: 'resource'; req: number; from: HikerId; resource: ResourceId; count: number }
  | { kind: 'item'; req: number; from: HikerId; uid: string }
  | { kind: 'caps'; req: number; count: number }
  | { kind: 'stat'; req: number; from: HikerId; stat: StatName; count: number }
  /** Clothing durability, from an item the giver is wearing. */
  | { kind: 'durability'; req: number; from: HikerId; uid: string; count: number }
  /** Uses from a tool in the giver's bag. */
  | { kind: 'toolUse'; req: number; from: HikerId; uid: string; count: number };

/** What the party decided for one section of the pop-up. */
export interface ChallengeSection {
  /** The hiker this section judges; left out on a party challenge. */
  hikerId?: HikerId;
  /** Pay the cost, or take the penalty. */
  pay: boolean;
  /** A Harness turns the fail into a pass, for its durability (with `pay: false`). */
  harness?: true;
  /** Which cost option ("or" alternative) was paid. */
  option?: number;
  gifts: Gift[];
}

/** What a section paid, for the trail log. */
export interface ChallengePaid {
  resources: ResourceId[];
  items: ItemId[];
  caps: number;
  stats: Partial<Record<StatName, number>>;
  /** Clothing durability and tool uses spent. */
  durability?: number;
  toolUses?: number;
}

/**
 * A Trial in progress (04-challenges.md, "Trials"). Its goal is checked at the
 * end of every phase; meeting it early ends it, and missing the deadline
 * brings the penalty. At most BALANCE.challenges.maxTrials at once.
 */
export interface ActiveTrial {
  uid: string;
  cardId: string;
  tileId: TileId;
  /** The hikers it covers: those on the tile when it was revealed. */
  hikers: HikerId[];
  rolls: CardRolls;
  /** Phase numbers since the start of the hike: when it started, and the phase it's judged at the end of. */
  startedAt: number;
  endsAt: number;
  /** The row it was revealed on (Avalanche Warning), and each hiker's row then (Smoke on the Wind). */
  row: number;
  startRows: Record<HikerId, number>;
  /** A marked tile (Rocco's red tile). */
  targetTile?: TileId;
  /** A picked resource (Rocco's Resource Trial, Ranger's Request). */
  resource?: ResourceId;
  /** Hikers who've met their part of the goal (or reached Rocco's tile). */
  done: HikerId[];
  /** Hikers already penalized along the way (Jogger, The Grim Sleeper!). */
  penalized: HikerId[];
  /** Ranger's Request: how much of the resource each hiker has scavenged since it started. */
  gathered?: Record<HikerId, number>;
  /** Rocco's Rebuilding Trial: the item type to craft. */
  itemType?: ItemTypeName;
  /** Overfished: the biome's Abundance when it started (it has to rise from here). */
  startAbundance?: number;
}

// ── Randomness ─────────────────────────────────────────────────────────────

/** sfc32 state: four unsigned 32-bit integers. */
export type RngState = [number, number, number, number];

// ── Actions ────────────────────────────────────────────────────────────────

/** What one hiker hands over in a trade (97, section 5): bag items by uid, and resources. */
export interface TradeSide {
  items: string[];
  resources: Partial<Record<ResourceId, number>>;
}

export type Action =
  | { type: 'move'; hikerId: HikerId; toTileId: TileId }
  /** `ride`: a SLEIGH RIDE, 2 lines at once (Sleigh Puller IV; 85, section 5.1). */
  | { type: 'moveAll'; hikerId: HikerId; toTileId: TileId; bring: HikerId[]; ride?: true }
  | { type: 'sleep'; hikerId: HikerId }
  /** Night: every hiker who hasn't acted and can sleep goes to sleep, in party order (42, section 6). */
  | { type: 'sleepAll' }
  /** Night only: keeps watch, so hikers on this tile are safe from tonight's night event. */
  | { type: 'keepWatch'; hikerId: HikerId }
  | { type: 'useAbility'; hikerId: HikerId; abilityId: string; choice?: string }
  /** Skill Trails (free): learn a step for party points, at night or at a ranger station. */
  | { type: 'learnStep'; hikerId: HikerId; stepId: string }
  /** Switch a toggle trait on or off (free, on the hiker's turn; Leash Puller). */
  | { type: 'toggleTrait'; hikerId: HikerId; traitId: TraitId }
  /** Deals the scavenge cards, face down. Nothing is paid until a card is taken. */
  | { type: 'scavenge'; hikerId: HikerId }
  | { type: 'scavengeFlip'; cards: number[] }
  /** "Not now": only before any card is flipped. Costs nothing. */
  | { type: 'scavengeCancel' }
  /** Takes a card, with the exact resources (Choice cards) or item (Choice items) picked. */
  | {
      type: 'scavengeTake';
      card: number;
      picks?: ResourceId[];
      item?: ItemId;
      /** How many paid bonus resources to take (Copier). Free ones are always taken. */
      bonus?: number;
    }
  /** Rerolls one flipped card (Gambler's ability). */
  | { type: 'scavengeReroll'; card: number }
  /** Raises the biome's Abundance from a tile with a resource node (day only). */
  | { type: 'tend'; hikerId: HikerId }
  /**
   * A free action: hands one resource or bag item to a hiker on the same tile.
   * `count`: a whole stack of a resource at once (Shift-drag, 53-dec-7, section 4).
   */
  | {
      type: 'give';
      fromId: HikerId;
      toId: HikerId;
      resource?: ResourceId;
      itemUid?: string;
      count?: number;
    }
  /**
   * Co-op (97, section 5): a trade another player offered, both ways at once.
   * `hikerId` is whose player says yes. `tradeId`: which offer, for the
   * players' screens. (`trade` is the Traveling Trader's.)
   */
  | {
      type: 'swap';
      hikerId: HikerId;
      withId: HikerId;
      gives: TradeSide;
      gets: TradeSide;
      tradeId?: string;
    }
  /** A free action: puts a resource back, +1 Abundance each (`count` of them: Shift-drag). */
  | { type: 'returnToNature'; hikerId: HikerId; resource: ResourceId; count?: number }
  /**
   * Tactical: reveals the nodes and card of a tile the hiker picks, for the
   * rest of the biome. No tile skips it.
   */
  | { type: 'tactical'; hikerId: HikerId; tileId?: TileId }
  /**
   * The hiker leaves the party for good, taking everything they carry. Any
   * hiker, any time; the UI confirms it first.
   */
  | { type: 'abandon'; hikerId: HikerId }
  /**
   * A free action: the hiker takes an injury on purpose, raising every stat
   * below the line back up to it (a way out when stuck). The UI confirms it.
   */
  | { type: 'submitToInjury'; hikerId: HikerId }
  /** A free action: picks up a passed-out hiker on the same tile, to carry them along. */
  | { type: 'pickUp'; carrierId: HikerId; hikerId: HikerId }
  /** A free action: puts down the hiker being carried. */
  | { type: 'putDown'; carrierId: HikerId }
  /** A free action: puts on clothes from the bag (swapping out whatever is in that slot). */
  | { type: 'putOn'; hikerId: HikerId; itemUid: string }
  /**
   * A free action: takes clothes off into the bag. For a passed-out wearer,
   * `toId` is the active hiker on their tile who takes them.
   */
  | { type: 'takeOff'; hikerId: HikerId; slot: EquipSlot; toId?: HikerId }
  /** A free action: uses a bag item on a hiker on the same tile (the medical items). */
  /**
   * Use a bag item. `conditionId` is the condition to cure (Bandaid); `choice`
   * is whatever else the item asks for: a stat, a node, a resource or a
   * clothing item's uid.
   */
  | {
      type: 'useItem';
      hikerId: HikerId;
      itemUid: string;
      targetId: HikerId;
      conditionId?: string;
      choice?: string;
    }
  /** Eat one bite of a food in the bag (a free action). */
  /**
   * Eat a bite: from the hiker's own pack, or (`fromHikerId`) a camp meal in
   * another hiker's pack on the same tile (Rotisserie Chicken, Phase 10.6).
   */
  | { type: 'eat'; hikerId: HikerId; itemUid: string; fromHikerId?: HikerId }
  /** Place a shelter from the bag on the hiker's tile (a free action). */
  /** Set up a shelter from the pack on this hiker's tile (Phase 10.6). */
  | { type: 'setUpShelter'; hikerId: HikerId; itemUid: string }
  /** Pack up the shelter on this hiker's tile into their pack (Phase 10.6). */
  | { type: 'packUpShelter'; hikerId: HikerId }
  /**
   * Craft (uses the action): a basic recipe for a type (then pick 1 of the
   * cards dealt), or a known blueprint for exactly that item. `slots` says
   * who gives what for each space, in the recipe's order; left out, the game
   * fills them (the crafter's own first). `node` is for an item made with one
   * (Birkenstocks).
   */
  | {
      type: 'craft';
      hikerId: HikerId;
      itemType: ItemTypeName;
      blueprint?: ItemId;
      /**
       * A general recipe's tier (44-phase-12g.md, section 7.1): any from I up
       * to the crafter's (the crafter's when it's left out). Not for trinkets.
       */
      tier?: number;
      /** Dec 5: a recipe a step teaches (Truffle Food), dealt like a general one. */
      stepRecipe?: string;
      slots?: PaidSlot[];
      node?: NodeType;
    }
  /** Take one of the cards a basic craft dealt (face up). */
  | { type: 'craftTake'; index: number; node?: NodeType }
  /** Sit by the Fire (any phase; uses the action, costs nothing). */
  | { type: 'sitByFire'; hikerId: HikerId }
  /** Turn one of a basic craft's cards face up (it uses a flip). */
  | { type: 'craftFlip'; index: number }
  /**
   * Make a Present (85, section 2.1; a craft: the action and its Energy) with
   * a recipe the hiker's steps teach. `slots` says who gives what, as for a
   * craft; left out, the game fills them. `node` picks a Red one's type of
   * resource, `resources` a Yellow one's (one for each pair), and `itemType`
   * and `presentUid` what a Green one is full of and the Present it's made from.
   */
  | {
      type: 'wrapPresent';
      hikerId: HikerId;
      color: PresentColor;
      tier: PresentTier;
      node?: NodeType;
      resources?: ResourceId[];
      itemType?: PresentType;
      presentUid?: string;
      slots?: PaidSlot[];
    }
  /**
   * Open a Present in the hiker's own bag: their action and its Energy (85,
   * section 2.2). A Yellow or Black one gives its item; the rest deal cards
   * (`craftFlip`, then `craftTake`).
   */
  | { type: 'openPresent'; hikerId: HikerId; itemUid: string }
  /**
   * The illustrated map painted a named place for the first time (Phase 10.5):
   * the trail log says "Found …". Only a look: it changes nothing else.
   */
  | { type: 'foundPlace'; name: string }
  /**
   * A favorite starred or unstarred (35-ui-overhaul.md, section 6): a recipe
   * (`bp:<item>` or `basic:<type>:<tier>`) or a resource. The party's, saved
   * with the hike; it changes no rules.
   */
  | { type: 'star'; what: 'recipe' | 'resource'; id: string; on: boolean }
  /**
   * The night camp recap was shown (35-ui-overhaul.md, section 7): the party
   * bar as it is now becomes the one the Party LV pill shows. Only a look.
   */
  | { type: 'campRecap' }
  /** The storm's first-time notice was shown (54, section 6.4). Only a look. */
  | { type: 'stormNotice' }
  /** The smog's first screen was shown (56-custom-black-diamond-and-shop.md, section 14.1). Only a look. */
  | { type: 'smogNotice' }
  /** At Black Diamond's summit: on into Endless (56, section 15.1). */
  | { type: 'keepGoing' }
  /** At Black Diamond's summit, or in Endless: the hike ends here, and it pays (56, section 15). */
  | { type: 'endHike' }
  /** Ends the hike where it is, as an abandoned one (95-injuries-and-cash-out.md, section 3). */
  | { type: 'cashOut' }
  /** The level-up reel (44-phase-12g.md, section 14): the first waiting level's roll. */
  /**
   * `after`: online, the last roll this player had seen (its event's id, 0 with
   * none), so two STOPs at once roll once (87, section 4.7).
   */
  | { type: 'rollLevel'; after?: number; player?: import('./coop').PlayerIndex }
  /** A roll's free trinket goes to this hiker's bag. */
  | { type: 'giveRollTrinket'; hikerId: HikerId }
  /**
   * Takes one option of the open trait pick (a level-up or an Old Photo). A
   * trait with no empty slot that fits replaces the trait in `replaceSlot`.
   */
  /** `keep`: a level-up taken with no new trait (KEEP MY TRAITS); the level still counts. */
  | { type: 'pickTrait'; option: number; replaceSlot?: number; keep?: true }
  /** Teach a blueprint to a hiker on the same tile (a free action; the teacher pays Morale). */
  | { type: 'teach'; hikerId: HikerId; toId: HikerId; itemId: ItemId }
  /** Drop a bag item for good (a free action; Weak can leave a hiker with too many). */
  | { type: 'dropItem'; hikerId: HikerId; itemUid: string }
  /**
   * At a ranger station (free): buy something off the counter for the party
   * purse. `hikerId` takes it (an item, a bundle) or learns it (a blueprint).
   * The Scout Report picks in the next section.
   */
  | {
      type: 'buy';
      offerId: string;
      hikerId: HikerId;
      /** Scout Report: the tiles to show. */
      pick?: { lineId?: string; tileIds?: TileId[] };
    }
  /** At a ranger station (free): sell a bag item, or some of one resource, to the shop. */
  | { type: 'sell'; hikerId: HikerId; itemUid?: string; resource?: ResourceId; count?: number }
  /** A trail Merchant (free): buy one of their cards for the purse; `hikerId` takes it. */
  | { type: 'merchantBuy'; hikerId: HikerId; offerId: string }
  /** NEW STOCK at the pop-up on this tile: every card rolled again (53-dec-7, section 7). */
  | { type: 'restockPopup'; tileId: TileId }
  /** A tag's ↻ at the pop-up on this tile: that card rolled again. */
  | { type: 'rerollPopupCard'; tileId: TileId; offerId: string }
  /** A Traveling Trader (free): give them an item of the type one trade wants for its item. */
  | { type: 'trade'; hikerId: HikerId; itemUid: string; tradeIndex: number }
  /** Leave the ranger station: the free night, then the next biome's Trailhead. */
  | { type: 'restAndGo' }
  /** `round`: online, the round it was pressed in, as with `done`. */
  | { type: 'endPhase'; round?: string }
  /** Pass and play (72, section 3.4): this player's turn ends. */
  | { type: 'endTurn' }
  /** Pass and play (72, section 4): the device is handed to this player. Only a look. */
  | { type: 'passDevice'; player: import('./coop').PlayerIndex }
  /** An online hike reopened without the others (87, section 7): it's a single-player hike from here on. */
  | { type: 'playOnAlone' }
  // --- Online co-op (87, section 4), through `applyAs` only.
  /** The hiker's move waits for everyone's DONE. `bring`: their Move All, with the player's own hikers. */
  | { type: 'planMove'; hikerId: HikerId; path: TileId[]; bring?: HikerId[]; ride?: true }
  | { type: 'cancelPlan'; hikerId: HikerId }
  /**
   * This player is done planning; `undone` takes it back. `round`: the one it
   * was pressed in (`roundKey`), so a press on its way as a new round starts
   * isn't taken for that one.
   */
  | { type: 'done'; player: import('./coop').PlayerIndex; round?: string }
  | { type: 'undone'; player: import('./coop').PlayerIndex; round?: string }
  /** Asks another player's hiker (`hikerId`) to come along with `by`'s planned Move All. */
  | { type: 'requestMove'; hikerId: HikerId; path: TileId[]; by: HikerId }
  | { type: 'answerRequest'; hikerId: HikerId; yes: boolean }
  | { type: 'cancelRequest'; hikerId: HikerId }
  /** CONTINUE on one of the party's windows: the last player's closes it. `window` says which. */
  | { type: 'partyContinue'; player: import('./coop').PlayerIndex; window?: string }
  /** AGREE or NOT YET on the open vote. */
  | { type: 'vote'; player: import('./coop').PlayerIndex; yes: boolean }
  /** The next tile hikers landed on opens. The game's own, between a round's moves and its end. */
  | { type: 'openLanded' }
  /** The host plays a missing player's hikers, gives them back, or keeps them for good. */
  | { type: 'playFor'; player: import('./coop').PlayerIndex }
  | { type: 'handBack'; player: import('./coop').PlayerIndex }
  | { type: 'leaveHike'; player: import('./coop').PlayerIndex }
  /**
   * CONTINUE HIKE at the Trailhead (93, section 2.4): a saved online hike goes
   * on in this `room`, with these names, colors and passes in its places.
   * `here`: the places whose player is in the room, the host's first.
   */
  | {
      type: 'resumeOnline';
      players: import('./coop').CoopPlayers;
      here: import('./coop').PlayerIndex[];
      room: string;
    }
  /** Finishes the open challenge: every section's pay-or-penalty, and what was handed in. */
  | { type: 'resolveChallenge'; sections: ChallengeSection[] }
  /** Finishes a minigame challenge (25-challenges-on-the-map.md, section 3): how it went, and what Prepare spent. */
  | import('./challenges/minigame').ResolveMinigameAction
  /** A minigame opportunity's winnings (47-opportunities-and-new-challenges.md, section 5.4). */
  | import('./challenges/opportunity').ResolveOpportunityAction
  /** DONE on a one-button opportunity (47, section 7.1). */
  | import('./challenges/opportunity').CloseOpportunityAction
  | import('./challenges/woodsMonsterGift').TakeMonsterGiftAction
  /** Hot Springs: a soak, the hiker's action for the phase (47, section 7.8). */
  | import('./challenges/opportunity').SoakAction
  /** The Trail Infoboard's tip boxes (25-challenges-on-the-map.md, section 2). */
  | import('./challenges/infoboard').InfoboardAction
  /** On a Choice space: which of the two challenges the party takes on. */
  | { type: 'chooseChallenge'; cardId: string }
  /** "Got it": the open Trial starts its countdown. */
  | { type: 'acceptTrial' }
  /** A button on an opportunity (Snake Slots' Pull, Predator Bait…), which happens at once. */
  | { type: 'pressButton'; button: string; hikerId?: HikerId; choice?: string }
  /** Accomplish a Wonder: every hiker on its tile picks one reward. */
  | { type: 'accomplishWonder'; tileId: TileId; picks: Record<HikerId, WonderPick> }
  /** A reward crate: the hiker whose turn it is picks one (49, section 6.3). */
  | { type: 'pickCrate'; hikerId: HikerId; index: number }
  /** CONTINUE on the reward crates: everyone has picked, and each gets theirs. */
  | { type: 'claimCrates' }
  /** OPEN THE GEOCACHE (76, section 3.2): its capsules are rolled for the hikers on the tile. */
  | { type: 'openGeoCache'; tileId: TileId }
  /** The opener whose turn it is opens a capsule (76, section 3.3). */
  | { type: 'pickCapsule'; hikerId: HikerId; index: number }
  /** The open capsule's item goes to a hiker on the tile, or (every bag full) is left. */
  | { type: 'giveCapsule'; index: number; to: HikerId | 'lost' }
  /** CONTINUE on the Geocache, once every capsule is open. */
  | { type: 'closeGeoCache' }
  /** Dev tools for playtesting (the backtick debug panel). Not part of the rules. */
  | { type: 'debug'; op: DebugOp };

export type DebugOp =
  /** The next level-up roll lands on this (44-phase-12g.md, section 14.4); null: back to chance. */
  | { kind: 'forceRoll'; outcome: LevelRollForce | null }
  /** Jumps straight to a phase on the same day, skipping any drains. */
  | { kind: 'skipToPhase'; phase: Phase }
  /** Reveals every node on the map. */
  | { kind: 'revealMap' }
  /** Adds resources to a hiker, up to the resource limit. */
  | { kind: 'giveResources'; hikerId: HikerId; resources: Partial<Record<ResourceId, number>> }
  /** Sets a hiker's stats and injuries directly, without the usual injury rules. */
  | { kind: 'setStats'; hikerId: HikerId; stats: Partial<Stats>; injuries?: number }
  /**
   * Gives a hiker an injury through the usual rule (blocks, Black Diamond's
   * party slots, passing out), from this cause and source: the injury flash's
   * test button (59, section 1).
   */
  | { kind: 'hurt'; hikerId: HikerId; cause: string; source: InjurySource }
  /** Every hiker on the trail at once, as one action (the flash stacks their strips). */
  | { kind: 'hurtAll'; cause: string; source: InjurySource }
  /**
   * Raises or lowers a stat by the engine's own rule: thresholds, and an
   * injury at 0 (81-booklet-second-edition.md, section 7: the booklet's bars).
   */
  | { kind: 'changeStat'; hikerId: HikerId; stat: StatName; delta: number }
  /** Marks a hiker acted, as any action does (the booklet's How to Play). */
  | { kind: 'act'; hikerId: HikerId }
  /** Sets the Abundance bar directly. */
  | { kind: 'setAbundance'; abundance: number }
  /** Puts a trait (or nothing) in one of a hiker's slots, whatever the slot type, with its setting. */
  | {
      kind: 'setTrait';
      hikerId: HikerId;
      slot: number;
      traitId: TraitId | null;
      setting?: TraitSetting;
    }
  /** Adds a slot of any type (up to the most a hiker can have). */
  | { kind: 'addSlot'; hikerId: HikerId; slotType: SlotType }
  /** Takes a slot away, with its trait. */
  | { kind: 'removeSlot'; hikerId: HikerId; slot: number }
  /** Every usable trait and once-a-while rule of this hiker comes back now. */
  | { kind: 'refillUses'; hikerId: HikerId }
  /** XP and levels: sets them outright (no level-ups). */
  | { kind: 'setXp'; hikerId: HikerId; xp: number; level?: number }
  /** Skill Trails (Phase 10.7): party XP, a point, every step for a hiker, a morale type. */
  | { kind: 'partyXp'; xp: number }
  | { kind: 'partyPoints'; points: number }
  | { kind: 'learnAll'; hikerId: HikerId }
  | { kind: 'setMoraleType'; hikerId: HikerId; moraleType: MoraleTypeId }
  /** Opens a level-up for the hiker right now, with options of this tier. */
  | { kind: 'levelUpNow'; hikerId: HikerId; tier: 1 | 2 | 3 }
  /** Moves the day number to the next odd or even day (Tag Team), keeping the phase. */
  | { kind: 'setDayParity'; odd: boolean }
  /** Sets what a daily trait is today (Quirky, Zany, Nosework, Moody). */
  | { kind: 'setDaily'; hikerId: HikerId; slot: number; pick: string }
  /** The next scavenge deals these card types first, where they can happen. */
  | { kind: 'nextDeal'; types: ScavengeCardType[] }
  /** The edge test (Phase 10.6): open a scavenge or a craft with this many cards. */
  | { kind: 'edgeScavenge'; hikerId: HikerId; count: number }
  | { kind: 'edgeCraft'; hikerId: HikerId; count: number }
  /** The difficulty for the next section made (Phase 10.6). */
  | { kind: 'setDifficulty'; difficulty: DifficultyId }
  /**
   * Puts the storm on this row (−1 is behind the trailhead), making one here
   * if the section has none; null takes it away (54, section 6).
   */
  | { kind: 'stormRow'; row: number | null }
  /** Add a shelter to a hiker's pack with this many deployments (Phase 10.6). */
  | { kind: 'addShelter'; hikerId: HikerId; itemId: ItemId; deployments: number }
  /** Gives a hiker a condition, by the usual rules (Wet again makes Soaked). */
  | {
      kind: 'addCondition';
      hikerId: HikerId;
      conditionId: ConditionId;
      remaining: number;
      unit: ConditionInstance['unit'];
    }
  /** Takes every condition off a hiker. */
  | { kind: 'clearConditions'; hikerId: HikerId }
  /** Opens a challenge on a tile, for the hikers there (replacing any open one). */
  | {
      kind: 'openChallenge';
      cardId: string;
      tileId: TileId;
      /** The tile's tier (I to V); the card's own when left out. */ tier?: number;
      /** A minigame card's version; the tile picks one when left out (49, section 8.2). */
      version?: number;
    }
  /**
   * The Woods Monster takes the next challenge he could (53-dec-7, section
   * 17), whatever the odds and even if he came in this biome; off: back to chance.
   */
  | { kind: 'forceMonster'; on: boolean }
  /** Reveals a tile's card early, as Old Firewatch Tower does. */
  | { kind: 'revealCard'; tileId: TileId }
  /** Reveals this section's Wonder where it stands. */
  | { kind: 'revealWonder' }
  /** Puts every hiker who's still hiking on one tile (to test Wonder goals). */
  | { kind: 'gatherAt'; tileId: TileId }
  /** Everyone still hiking onto a tile one move from the checkpoint. */
  | { kind: 'nearCheckpoint' }
  /** Pretend this is section N (0 is the first; the last checkpoint is the summit). */
  | { kind: 'sectionIndex'; index: number }
  /**
   * This run's biome for a slot (43-phase-12f.md, section 4). The current
   * section, or the one a station is about to open, is made again with it.
   */
  | { kind: 'setRunBiome'; slot: number; biome: BiomeId }
  /** The next station's theme. */
  | { kind: 'nextStationTheme'; themeId: StationThemeId }
  /** Everyone still hiking checks in now, and the station opens (with this theme, if given). */
  | { kind: 'openStation'; themeId?: StationThemeId }
  /** Roll the open station's stock, market and blueprints again. */
  | { kind: 'rerollStation' }
  /** Put a side feature on a tile (rolling its wares if someone is there). */
  | { kind: 'setFeature'; tileId: TileId; feature: SideFeature }
  /** The Merchant's pop-up moves to the first active hiker's tile, as this ranger's version. */
  | { kind: 'popupHere'; themeId: StationThemeId }
  /** Add caps to the party purse. */
  | { kind: 'giveCaps'; caps: number }
  /** Add an item to Rocco's used-or-lost log. */
  | { kind: 'noteGone'; itemId: ItemId; times?: number }
  /** Picks and opens a card as if the tile were this special space. */
  | { kind: 'openSpace'; tileId: TileId; space: 'choice' | 'challenge' | 'extreme' | 'opportunity' }
  /** Makes a tile a special space (or a plain tile); its card is picked again when someone lands. */
  | { kind: 'setSpecial'; tileId: TileId; special: SpecialSpace | null }
  /** Makes a tile a pair tile with this co-op game (89-co-op-games.md), beside a challenge of its own. */
  | { kind: 'setTogether'; tileId: TileId; cardId: string }
  /** Opens reward crates for the hikers on a tile, as if they'd passed a challenge space there. */
  | { kind: 'offerCrates'; tileId: TileId; tier?: number; extreme?: boolean }
  /** Shows the rolled X and Y numbers in the challenge pop-up. */
  | { kind: 'showRolls'; on: boolean }
  /** Turns challenges off (landing on a new tile opens nothing) or back on. */
  | { kind: 'setChallenges'; on: boolean }
  /** The section's tier, for which challenges come up. */
  | { kind: 'setTier'; tier: 1 | 2 | 3 }
  /** Counts the section as snowy (Phase 11 makes this real). */
  | { kind: 'setSnowy'; on: boolean }
  /** Settings → Testing: pools with no cost cards; the unreached tiles are placed again. */
  | { kind: 'setMinigamesOnly'; on: boolean }
  /** The weather challenge gates check (Phase 6 makes this real). */
  /** Sets today's weather (it starts today), and whether it holds instead of changing. */
  | { kind: 'setWeather'; weather: WeatherId; hold?: boolean }
  /** Skips the grace day, so the weather's hiker effect starts now. */
  /** Turns a tile's first fitting node flooded, frozen or on fire. */
  /** Puts a clothing item on a hiker (equipping arrives in Phase 8). */
  | { kind: 'wearClothes'; hikerId: HikerId }
  /** Tonight's night event: force its tier, creature, and a hit on a hiker. Nothing set clears it. */
  | { kind: 'forceNight'; tier?: 1 | 2 | 3; creatureId?: string; hit?: HikerId }
  /** Runs tonight's night event now, as if it were camp. */
  | { kind: 'runNight' }
  /** Puts any item in a hiker's bag, even past the limit, at a Quality (or rolled). */
  | { kind: 'giveItem'; hikerId: HikerId; itemId: ItemId; quality?: 1 | 2 | 3 | 4 | 5 }
  /** Fills every item a hiker has back up: uses, bites and durability. */
  | { kind: 'refillItems'; hikerId: HikerId }
  /** Sets a passed-out hiker's countdown (nights before they abandon if left alone). */
  | { kind: 'setCountdown'; hikerId: HikerId; nights: number }
  /** Sets the tier a hiker crafts one type at (the workbench does this in Phase 9). */
  | { kind: 'setCraftTier'; hikerId: HikerId; itemType: ItemTypeName; tier: number }
  /** Teaches a hiker a blueprint, for free. */
  | { kind: 'learnBlueprint'; hikerId: HikerId; itemId: ItemId }
  /** Puts a Present in a hiker's bag (even past the limit). */
  | {
      kind: 'givePresent';
      hikerId: HikerId;
      color: PresentColor;
      tier: PresentTier;
      quality: 1 | 2 | 3 | 4 | 5;
      itemType?: PresentType;
    };

export type ActionType = Action['type'];

// ── Trail log ──────────────────────────────────────────────────────────────

/**
 * Where an injury came from (59-injuries-slots-and-black-diamond.md, section
 * 1), as data: the injury flash picks its icon and words from it. The cause's
 * words stay as they are for the log.
 *
 * - `minigame`: a minigame challenge; `id` is the game (its `MinigameIcon`).
 * - `card`: a challenge, Trial or opportunity with no minigame; `id` is the card.
 * - `night`: a night event; `id` is the creature.
 * - `stat`: Energy or Appetite hit 0; `id` is the stat.
 * - `condition`: a condition's stacks, or one running out; `id` is the condition.
 * - `choice`: Submit to injury.
 * - `other`: anything else (the debug panel).
 */
export interface InjurySource {
  kind: 'minigame' | 'card' | 'night' | 'stat' | 'condition' | 'choice' | 'other';
  id?: string;
}

export type GameEventBody =
  | {
      kind: 'move';
      hikerId: HikerId;
      from: TileId;
      to: TileId;
      brought: HikerId[];
      /** Passed-out hikers carried along. */
      carried?: HikerId[];
      /** Nodes shown for the first time by entering the tile. */
      revealed?: NodeKind[];
    }
  | {
      kind: 'stat';
      hikerId: HikerId;
      stat: StatName;
      from: number;
      to: number;
      cause: string;
      /** Why, in a few words, when a trait says ("alone right now"). */
      why?: string;
    }
  /**
   * An injury, with where it came from (`source`, for the injury flash; 59,
   * section 1). `partyFull`: Black Diamond's party injuries were all filled,
   * so the hiker took it (and is knocked out; 59, section 3).
   */
  | {
      kind: 'injury';
      hikerId: HikerId;
      injuries: number;
      cause: string;
      source: InjurySource;
      partyFull?: true;
    }
  /**
   * Black Diamond (59-injuries-slots-and-black-diamond.md, section 3): a
   * hiker's injury filled one of the party's slots instead. `filled` of
   * `slots` are filled now.
   */
  | {
      kind: 'partyInjury';
      hikerId: HikerId;
      filled: number;
      slots: number;
      cause: string;
      source: InjurySource;
    }
  /** A new area (or Endless's next loop) emptied a party injury slot: `filled` of `slots` now. */
  | { kind: 'partyInjuryHealed'; filled: number; slots: number }
  /** Injuries a card cured (Airlift): how many, and how many are left. */
  | { kind: 'healed'; hikerId: HikerId; healed: number; injuries: number; cause: string }
  /**
   * The level's injury: the hiker passed out, with this many nights before they
   * abandon if left alone, and the injury that did it (`cause`, `source`).
   */
  | { kind: 'passedOut'; hikerId: HikerId; countdown: number; cause: string; source: InjurySource }
  /**
   * A punishment couldn't take all it asked, so the hiker also got the tier's
   * penalty (47-opportunities-and-new-challenges.md, section 1.2): "Gdog
   * didn't have enough Wood: −4 Energy (Tier I)."
   */
  | {
      kind: 'shortfall';
      hikerId: HikerId;
      /** What they didn't have enough of: "Wood", "resources", "Food", "Morale". */
      what: string;
      tier: number;
      /** The penalty, as words: "−4 Energy", "1 injury, −4 Energy". */
      penalty: string;
      cause: string;
    }
  /** An item is gone: clothes worn out, a tool used up, food eaten. */
  | {
      kind: 'itemGone';
      hikerId: HikerId;
      itemId: ItemId;
      why: 'worn' | 'used' | 'eaten' | 'broke';
      cause: string;
    }
  /** A hiker put clothes on or took them off (`by`: someone took them off a passed-out hiker). */
  | { kind: 'dressed'; hikerId: HikerId; itemId: ItemId; on: boolean; by?: HikerId }
  /** A hiker used an item on someone on their tile (or themselves); it's used up. */
  | {
      kind: 'used';
      hikerId: HikerId;
      targetId: HikerId;
      itemId: ItemId;
      /** Used for everyone on the tile (Ukulele, Healing Spray). */
      everyone?: true;
      /** What it did, when the stats and conditions don't say (Fertilizer: "Forest Abundance +2"). */
      detail?: string;
    }
  /** A shelter went up on a tile: placed by a hiker, or built by Ruins. */
  | { kind: 'shelterPlaced'; tileId: TileId; itemId: ItemId; nights: number; hikerId?: HikerId }
  /** A shelter's last night is over. */
  | { kind: 'shelterGone'; tileId: TileId; itemId: ItemId }
  /** Phase 10.6: set up, packed up (by hand, or on its own when its owner left), or worn out. */
  | {
      kind: 'shelterSetUp';
      tileId: TileId;
      itemId: ItemId;
      left: number;
      hikerId?: HikerId;
    }
  | {
      kind: 'shelterPackedUp';
      tileId: TileId;
      itemId: ItemId;
      hikerId: HikerId;
      left: number;
      auto?: true;
    }
  | { kind: 'shelterWornOut'; tileId: TileId; itemId: ItemId; hikerId?: HikerId }
  /** A hiker sat by the fire; `cheered` gained its Morale just now. */
  | { kind: 'satByFire'; hikerId: HikerId; tileId: TileId; cheered: HikerId[] }
  /** A card in a general recipe's deal was flipped face up. */
  | { kind: 'craftFlipped'; hikerId: HikerId; itemId: ItemId }
  /** A hiker crafted an item, from a basic recipe or a blueprint. */
  | {
      kind: 'crafted';
      hikerId: HikerId;
      itemId: ItemId;
      quality?: number;
      blueprint: boolean;
      /** They learned its blueprint just now. */
      learned?: true;
      paid: PaidSlot[];
    }
  /**
   * A hiker crafted enough of a type at a tier to craft it a tier higher
   * (58-hikers-unlocks-and-crafters.md, section 12.2): `crafted` items at
   * `tier − 1`, and now `tier`.
   */
  | {
      kind: 'craftTierLearned';
      hikerId: HikerId;
      itemType: ItemTypeName;
      tier: number;
      crafted: number;
    }
  /**
   * A scouting tool counted the cards on tiles (Minesweeper around the hiker,
   * Linescan along a row), or swept tiles (Scanner, Radar Scanner).
   */
  | {
      kind: 'scouted';
      hikerId: HikerId;
      itemId: ItemId;
      tileIds: TileId[];
      counts?: { challenge: number; opportunity: number; trial: number };
      row?: number;
    }
  /** A hiker found a blueprint (Abandoned Ranger Station). */
  | { kind: 'blueprintFound'; hikerId: HikerId; itemId: ItemId; cause: string }
  /** A hiker taught another a blueprint, for Morale. */
  | { kind: 'taught'; hikerId: HikerId; toId: HikerId; itemId: ItemId; morale: number }
  /** Blueprints learned all at once (Family Cookbook, Toy Chest: Phase 10.7). */
  | { kind: 'blueprints'; hikerId: HikerId; itemIds: ItemId[]; cause: string }
  /** A named place on the illustrated map was painted for the first time. */
  | { kind: 'found'; name: string }
  /** A hiker made a Present (85, section 2.1). */
  | {
      kind: 'wrapped';
      hikerId: HikerId;
      color: PresentColor;
      tier: PresentTier;
      quality: 1 | 2 | 3 | 4 | 5;
      itemType?: PresentType;
      paid: PaidSlot[];
    }
  /** A hiker opened a Present: what they got, or nothing yet while its cards are dealt. */
  | {
      kind: 'presentOpened';
      hikerId: HikerId;
      color: PresentColor;
      tier: PresentTier;
      quality: 1 | 2 | 3 | 4 | 5;
      items?: { itemId: ItemId; quality?: 1 | 2 | 3 | 4 | 5 }[];
    }
  /** A Present eaten whole by a trait (Feaster). Older logs hold ones taken apart or smashed. */
  | {
      kind: 'presentGone';
      hikerId: HikerId;
      how: 'parts' | 'eaten' | 'smashed';
      trait: string;
      color?: PresentColor;
    }
  /** An item that didn't fit in a hiker's bag waits on their tile (85, section 2.2). */
  | { kind: 'leftHere'; hikerId: HikerId; tileId: TileId; itemId: ItemId; cause: string }
  /** A hiker with room again picked up an item waiting on their tile. */
  | { kind: 'pickedUp'; hikerId: HikerId; tileId: TileId; itemId: ItemId }
  /** A hiker ate a bite of food; bitesLeft is what's left after it. */
  | {
      kind: 'ate';
      hikerId: HikerId;
      itemId: ItemId;
      bitesLeft: number;
      /** A camp meal eaten from this hiker's pack (Phase 10.6). */
      fromHikerId?: HikerId;
    }
  /** Costco Sample: the bite wasn't used up. */
  | { kind: 'biteKept'; hikerId: HikerId; itemId: ItemId }
  /**
   * Carrying: picked up, put down, or dropped (the carrier passed out or a
   * card moved one of them).
   */
  | { kind: 'carry'; carrierId: HikerId; hikerId: HikerId; how: 'pickedUp' | 'putDown' | 'dropped' }
  /** A passed-out hiker came to (an injury was cured). */
  | { kind: 'woke'; hikerId: HikerId; cause: string }
  /** A passed-out hiker spent a night with no active hiker beside them. */
  | { kind: 'countdown'; hikerId: HikerId; left: number }
  /** A hiker left the party: their countdown ran out, or the player chose it. */
  /** `oneLife`: Custom's One Life twist left them behind when they passed out (56, section 9.7). */
  | { kind: 'abandoned'; hikerId: HikerId; why: 'countdown' | 'choice' | 'leftBehind' | 'oneLife' }
  /** No hiker can act any more. */
  | { kind: 'hikeOver'; day: number }
  /** Custom's Speed Hike: the night of the last day came without the summit (56, section 9.7). */
  | { kind: 'outOfTime'; day: number }
  /** Hikers checked in at the checkpoint (a carried one too), and the XP each gained. */
  | { kind: 'checkedIn'; hikerIds: HikerId[]; xp: number }
  /** Everyone is in: the ranger station at this checkpoint (1, 2…) opens. */
  | { kind: 'stationOpened'; checkpoint: number }
  /** The last checkpoint: the party reached the summit. */
  | { kind: 'summit' }
  /** Bought at a station: an item, bundle or blueprint (for a hiker), or a special. */
  | {
      kind: 'bought';
      hikerId?: HikerId;
      price: number;
      itemId?: ItemId;
      blueprint?: ItemId;
      resource?: ResourceId;
      count?: number;
      special?: StationSpecialId;
      /** A face-down card turned over (Random Resale). */
      mystery?: true;
    }
  /** Sold at a station. */
  | {
      kind: 'sold';
      hikerId: HikerId;
      caps: number;
      itemId?: ItemId;
      resource?: ResourceId;
      count?: number;
    }
  /** Traded with a Traveling Trader. */
  | { kind: 'traded'; hikerId: HikerId; gave: ItemId; got: ItemId }
  /** The Merchant's pop-up packs up for the day, or pops up on a tile (51, section 2.3). */
  | { kind: 'popupGone'; themeId: StationThemeId; tileId: TileId }
  /** The storm moved up at dawn, and the row it covers now (54, section 6.2). */
  | { kind: 'stormMoved'; rows: number; row: number }
  /** A hiker in the storm at the start of a phase: their Lost now (and that much Energy lost). */
  | { kind: 'stormCaught'; hikerId: HikerId; lost: number }
  /**
   * The first hiker reached a new area (56-custom-black-diamond-and-shop.md,
   * section 11.3): its index (1 is Area 2) and the tier every challenge
   * there plays at. The banner and the trail log read it.
   */
  | { kind: 'areaReached'; area: number; tier: number }
  /** Endless (56, section 15.2): the summit or a loop's end; loop `loop` starts in the morning. */
  | { kind: 'loopReached'; loop: number }
  /** Endless ended with END THE HIKE (56, section 15.3), on loop `loop` with `rows` climbed. */
  | { kind: 'endlessEnded'; loop: number; rows: number }
  /** At dawn, the storm caught up to an area's line and waits a day (56, section 13.2). */
  | { kind: 'stormCaughtUp'; area: number; row: number }
  | { kind: 'popupNew'; themeId: StationThemeId; tileId: TileId }
  /** New stock at the pop-up for caps: every card (`one` absent) or one card. */
  | { kind: 'popupRestock'; themeId: StationThemeId; tileId: TileId; price: number; one?: true }
  /** The free night at the station, and the next section starts. */
  | { kind: 'nextSection'; biome: BiomeId; section: number }
  | { kind: 'sleep'; hikerId: HikerId }
  | {
      kind: 'scavenge';
      hikerId: HikerId;
      tileId: TileId;
      card: ScavengeCardType;
      resources: ResourceId[];
      caps?: number;
      items?: ItemId[];
      /** Resources that didn't fit (the hiker was nearly full). */
      left?: number;
      /** Bonus resources from traits (Copier, Copydog), included in resources. */
      bonus?: number;
      /** Butterfingers: the card slipped away and the hiker got nothing. */
      dropped?: true;
      /** The card was Empty: it gave nothing. */
      empty?: true;
      /** Kept at once as the cards were dealt (MBA III); the hiker still takes another. */
      kept?: true;
    }
  | { kind: 'ability'; hikerId: HikerId; abilityId: string; choice?: string }
  /** `node` only in logs from before the one bar (save v13 and older). */
  | { kind: 'tend'; hikerId: HikerId; node?: NodeType; from: number; to: number }
  | {
      kind: 'give';
      fromId: HikerId;
      toId: HikerId;
      resource?: ResourceId;
      itemId?: ItemId;
      /** How many of the resource, when more than 1 (a stack, 53-dec-7, section 4). */
      count?: number;
      /** Taken from a passed-out hiker, rather than given. */
      taken?: true;
    }
  /** A trade between two players' hikers (97, section 5): what `fromId` gave, and what they got. */
  | {
      kind: 'swap';
      fromId: HikerId;
      toId: HikerId;
      gives: { items: ItemId[]; resources: Partial<Record<ResourceId, number>> };
      gets: { items: ItemId[]; resources: Partial<Record<ResourceId, number>> };
    }
  | {
      kind: 'returned';
      hikerId: HikerId;
      resource: ResourceId;
      node: NodeType;
      /** How many, when more than 1. */
      count?: number;
    }
  /** Overnight, nodes nobody scavenged recover. */
  /** The bar's overnight recovery. `nodes` only in logs from before the one bar. */
  | { kind: 'recovered'; from?: number; to?: number; nodes?: NodeType[] }
  | { kind: 'phase'; day: number; phase: Phase }
  | {
      kind: 'condition';
      hikerId: HikerId;
      condition: ConditionId;
      remaining: number;
      unit: ConditionUnit;
      cause: string;
      /** A stacking condition's new count. */
      stacks?: number;
    }
  | { kind: 'conditionEnded'; hikerId: HikerId; condition: ConditionId }
  /** The weather changed at the start of a day. */
  | { kind: 'weatherChanged'; from: WeatherId; to: WeatherId; days: number }
  /** Weather changed nodes this phase: which tiles, and (fires) which tiles it spread to. */
  | { kind: 'nodesChanged'; state: NodeWeatherState; tiles: TileId[]; spread?: TileId[] }
  /** A hiker is keeping watch tonight. */
  | { kind: 'watch'; hikerId: HikerId }
  /** The night event (05-nights-and-weather.md): the creature, who it hit, and who was safe. */
  | {
      kind: 'nightEvent';
      tier: 1 | 2 | 3;
      creatureId: string;
      hits: NightHit[];
      /** Hikers who were safe: someone kept watch on their tile (`by`), or a shelter. */
      safe: NightSafe[];
      /** The events from this id up to this one are what it did (the log folds them in). */
      from: number;
    }
  /** Online (87, section 4.3): a planned move that couldn't happen, and why. */
  | {
      kind: 'calledOff';
      hikerId: HikerId;
      why: string;
      /** They'd used their action already (it was a free move). */
      acted?: true;
    }
  /** A condition made this action free (Motivated). */
  | {
      kind: 'freeAction';
      hikerId: HikerId;
      cause: string;
      /** Their action came back after it was used: an extra action (Agility Class, Tank Butt III). */
      extra?: true;
    }
  /** A trait did something worth a line of its own ("Never Hungry: the move cost no Appetite"). */
  | {
      kind: 'trait';
      hikerId: HikerId;
      trait: string;
      text: string;
      /**
       * Also a pop-up where it happened, with this part of the text in bold
       * (Golden Crafter: "Goldie crafts **Food** at Tier II!"; 55, section 32).
       */
      popup?: { bold: string };
      /**
       * Also a mark on the map for a moment (55, sections 28 and 29): a
       * sparkle on a line that changed (Trooper II), or a heart over the
       * hiker (Live Laugh Love).
       */
      mark?: { line: LineId } | { heart: true };
      /** The text alone, with no trait name before it ("Gdog shared a bite with Mom: +1 Appetite."). */
      bare?: true;
    }
  /** XP gained (after every bonus), and from what. `none` says why action XP didn't count. */
  | {
      kind: 'xp';
      hikerId: HikerId;
      xp: number;
      cause: string;
      /** What kind of gain (the night camp recap groups by it). Older saves' events have none. */
      source?: XpSource;
      /** The caller's own line already says it: the trail log leaves it out. */
      quiet?: true;
      none?: 'row';
    }
  /**
   * A challenge gone without being played (59-injuries-slots-and-black-diamond.md,
   * section 20): every active hiker gained its pass XP (`xp`, before their
   * bonuses). `burned`: a Fire Flower (`hikerId` used it); `skipped`: SKIP IT;
   * `mastered`: Minigame Master.
   */
  | { kind: 'partyXp'; how: RemovedHow; xp: number; hikerId?: HikerId }
  /** A hiker reached a level: it waits for the camp step. */
  | { kind: 'levelReached'; hikerId: HikerId; level: number }
  /**
   * The party reached a level (Phase 10.7): "Party level 3! +1 point". Since
   * Phase 12g a level gives a roll instead, so `points` is 0.
   */
  | { kind: 'partyLevel'; level: number; points: number }
  /** A level-up roll landed (44-phase-12g.md, section 14). */
  | {
      kind: 'levelRoll';
      level: number;
      /** Co-op: whose reel (97, section 7). */
      player?: import('./coop').PlayerIndex;
      outcome: LevelRollKind;
      /** Points: the roll's (never below the level's least), and Wise III's on top. */
      points?: number;
      /**
       * Old saves only: the number the reel landed on when it was below the
       * level's least (58, section 12.1). Rolls no longer set it: the reel's
       * tiles show what they give (73-wise-and-the-night-reel.md, section 3).
       */
      landed?: number;
      wise?: number;
      /** Bonus XP. */
      xp?: number;
      /** The free trinket, or the caps when every bag was full. */
      itemId?: ItemId;
      caps?: number;
    }
  /** A roll's free trinket went into this hiker's bag. */
  | { kind: 'rollTrinket'; hikerId: HikerId; itemId: ItemId }
  /** A hiker learned a Skill Trails step (or started with it). */
  /** `level`: a learned step pressed again for its next level. */
  | {
      kind: 'learned';
      hikerId: HikerId;
      stepId: string;
      cost: number;
      start?: true;
      level?: number;
    }
  /** A toggle trait switched on or off. */
  | { kind: 'toggled'; hikerId: HikerId; traitId: TraitId; on: boolean }
  /** A level-up or a trinket gave a trait or a slot (and maybe replaced a trait). */
  | {
      kind: 'traitGained';
      hikerId: HikerId;
      cause: string;
      traitId?: TraitId;
      slot?: SlotType;
      replaced?: TraitId;
      level?: number;
    }
  /** A hiker landed on a new tile and its challenge opened. */
  | {
      kind: 'challengeOpened';
      cardId: string;
      /** Its version on the tile, for its name and poster (49, section 8). Older logs: none. */
      version?: number;
      tileId: TileId;
      /** The tier it shows (I to V), for the card reveal (47, section 3). Older logs: none. */
      tier?: number;
      /** Its card was face up on the map before anyone landed (47, section 3.1). */
      faceUp?: true;
      /** The Woods Monster took this card's place (53-dec-7, section 17). */
      replaced?: ReplacedCard;
    }
  /** A challenge was resolved: who passed, and what they paid. */
  | {
      kind: 'challenge';
      cardId: string;
      /** Its version, for its name (49, section 8.2). Older logs: none. */
      version?: number;
      tileId: TileId;
      party: boolean;
      results: {
        hikerId?: HikerId;
        passed: boolean;
        /** Passed thanks to a Harness. */
        harness?: true;
        /** Failed, but Fluff Armor waived what they'd have lost (44-phase-12g.md, section 13). */
        waived?: true;
        /** Failed over the edge (Coastal Cliff): a Fall, and they stay on the tile (47, section 8.6). */
        fell?: true;
        paid?: ChallengePaid;
        xp?: number;
        /** A Risk challenge: the odds or amount, and whether it hit. */
        risk?: { kind: 'chance' | 'threshold' | 'loss' | 'chain'; value: number; hit: boolean };
      }[];
    }
  /**
   * The Woods Monster's Dodge is over (84, section 3.3): the card he took, who
   * failed, and the Abundance each of them gave back as they burst into nature.
   */
  | {
      kind: 'monsterTook';
      replaced: ReplacedCard;
      tileId: TileId;
      failed: { hikerId: HikerId; abundance: number }[];
      /** The bar before and after. */
      from: number;
      to: number;
    }
  /** The Woods Monster gave the party a gift (84, section 4). */
  | { kind: 'monsterGift'; gift: MonsterGift; hikerIds: HikerId[] }
  /** A card moved a hiker (swept, blown back, sent back, false trail markers). */
  | {
      kind: 'moved';
      hikerId: HikerId;
      from: TileId;
      to: TileId;
      how: 'swept' | 'back' | 'blown' | 'falseTrail' | 'tunnel' | 'chased';
      cause: string;
    }
  /** A Trial started, was met, ran out, ended, or a hiker earned part of it. */
  | {
      kind: 'trial';
      cardId: string;
      outcome: 'started' | 'passed' | 'failed' | 'ended' | 'reached' | 'paid';
      hikerIds?: HikerId[];
      /** Rocco: how many days it took. Ranger's Request: how many were taken, and the caps paid. */
      days?: number;
      taken?: number;
      caps?: number;
    }
  /** A tile's card was revealed early, and shows on the map. */
  | {
      kind: 'revealedCard';
      tileId: TileId;
      cardId: string;
      /** Its version on the tile, for its name and poster (49, section 8). Older logs: none. */
      version?: number;
      cause: string;
    }
  /** The Trail Infoboard: a poster pinned face up for caps (25-challenges-on-the-map.md, section 2). */
  | { kind: 'infoboardPin'; cardId: string; caps: number }
  /**
   * Hikers arrived on a Trail Sign (51, section 6): the cards it shows, so
   * their posters count as seen. A look, not a reveal; no trail log line.
   */
  /**
   * A hiker landed on an Overlook for the first time: every tile connected to
   * it was revealed, as if Scouted (51, section 6.3). `tileIds` are the tiles
   * that showed something new.
   */
  | { kind: 'overlook'; hikerId: HikerId; tileId: TileId; tileIds: TileId[] }
  | {
      kind: 'signLook';
      tileId: TileId;
      hikerIds: HikerId[];
      cards: { tileId: TileId; cardId: string; version?: number }[];
    }
  /** A Wonder was found: its 3 goals are picked. `cause` is how, if nobody landed there. */
  | { kind: 'wonderRevealed'; tileId: TileId; wonderId: string; cause?: string }
  /** A Wonder was accomplished, and who took which reward. */
  | {
      kind: 'wonderAccomplished';
      tileId: TileId;
      wonderId: string;
      picks: Record<HikerId, WonderPick>;
    }
  /** A button on an opportunity was pressed, and what came of it. */
  | {
      kind: 'pressed';
      cardId: string;
      button: string;
      hikerId?: HikerId;
      note: string;
      /** Predator Bait: the tile that got easier (shown in blue for a moment) and the harder one. */
      easier?: TileId;
      harder?: TileId;
    }
  /** On a Choice space, the party picked one challenge over the other. */
  | { kind: 'challengeChosen'; cardId: string; over: string }
  /** A hiker soaked in the hot springs (47-opportunities-and-new-challenges.md, section 7.8). */
  | { kind: 'soaked'; hikerId: HikerId; cardId: string }
  /**
   * The Geocache (76, section 3.4): a capsule opened (by `hikerId`), its item
   * given (to `hikerId`), or left with every bag full.
   */
  | { kind: 'geoCache'; step: 'opened' | 'given' | 'lost'; hikerId?: HikerId; itemId: ItemId }
  /** What a card gave: resources or items to a hiker, or caps to the purse. */
  | {
      kind: 'gained';
      hikerId?: HikerId;
      resources: ResourceId[];
      items: ItemId[];
      caps?: number;
      /** Resources that didn't fit in the hiker's pack and were left behind. */
      noRoom?: number;
      /** Which ones (42-phase-12e.md, section 1: they show greyed, "No room"). */
      noRoomIds?: ResourceId[];
      cause: string;
    }
  /** Resources, items or caps a challenge or night event took. */
  | {
      kind: 'lost';
      hikerId: HikerId;
      resources: ResourceId[];
      items: ItemId[];
      caps?: number;
      /** Stats a game stole (Raccoon Shuffle's stat cards; 42-phase-12e.md, section 2). */
      stats?: Partial<Record<StatName, number>>;
      cause: string;
    }
  | { kind: 'debug'; note: string };

export type GameEvent = GameEventBody & { id: number; day: number; phase: Phase };

// ── The game ───────────────────────────────────────────────────────────────

/** A hiker reaching a checkpoint (Phase 13 scores healthy, injured and carried arrivals). */
export interface Arrival {
  /** The section it ended (0 is the first). */
  section: number;
  hikerId: HikerId;
  injuries: number;
  carried: boolean;
}

/**
 * A trail tile's side feature (01-design-doc.md, "Side features"; Phase 9):
 * - a Merchant's 3 cards, each bought once (Wyatt, Nov 14);
 * - a Traveling Trader's item, one tier above the biome's, for any 1 item of
 *   another type (Wyatt, Nov 14), once.
 */
export type TrailShop =
  | { kind: 'merchant'; offers: (ItemOffer | BlueprintOffer | BundleOffer)[] }
  | { kind: 'trader'; trades: TraderTrade[] };

/**
 * One of the Traveling Trader's trades (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * section 3.2): their item, one tier above the biome's, for any 1 item of the
 * type they want. Each happens once.
 */
export interface TraderTrade {
  item: ItemInstance;
  wants: 'tool' | 'clothes' | 'food';
  /** Who traded, and what the Trader got. */
  traded?: { hikerId: HikerId; itemId: ItemId };
}

/** Something on a station's counter. */
interface Offer {
  /** 'item-0', 'blueprint-1', 'bundle-0', 'special'. */
  id: string;
  /** In caps, from the party purse. */
  price: number;
  sold?: true;
  /** Face-down until bought (Rocco's Random Resale): the UI shows only the tier. */
  hidden?: true;
  /** Free for this party: Thrifty's 1 item at each shop (Phase 10a). */
  free?: true;
  /** Free from Knows a Guy (58, section 2): who made it free. */
  freeBy?: HikerId;
}

export interface ItemOffer extends Offer {
  kind: 'item';
  /** Rolled when the shop is stocked (a fresh copy, full uses, bites or durability). */
  item: ItemInstance;
}

export interface BlueprintOffer extends Offer {
  kind: 'blueprint';
  itemId: ItemId;
}

/** A resource bundle (3 of one resource), or at the Random Resale sometimes a resource pack. */
export interface BundleOffer extends Offer {
  kind: 'bundle';
  resource?: ResourceId;
  count?: number;
  item?: ItemInstance;
}

/** The shared specials: one random per visit. */
/** The station's shared special (43-phase-12f.md, section 9: the Cement Mixer went). */
export type StationSpecialId = 'scoutReport';

export interface SpecialOffer extends Offer {
  kind: 'special';
  special: StationSpecialId;
}

/** The ranger station at a checkpoint (Phase 9; docs/design/06-ranger-stations.md). */
export interface StationVisit {
  /** 1 at the first checkpoint. */
  checkpoint: number;
  themeId: StationThemeId;
  items: ItemOffer[];
  blueprints: BlueprintOffer[];
  bundles: BundleOffer[];
  special?: SpecialOffer;
  /** This visit's market: these sell for ×2, these for ×½. */
  market: { high: ResourceId[]; low: ResourceId[] };
  /** Free at the Workbench for this visit; kept only by crafting the item here. */
  tempBlueprints: ItemId[];
  /** The next section, made now so Preview Next Trail can show it. */
  next: Section;
  /** Scout Report: the cards on these tiles of the next section are shown when it starts. */
  scout?: TileId[];
}

/** What a level-up roll lands on: points, Bonus XP or a free trinket (the last two roll again). */
export type LevelRollKind = 'points' | 'xp' | 'trinket';
/** A forced roll (debug): a number of points, or a special. */
export type LevelRollForce = number | 'xp' | 'trinket';

export interface PartyXp {
  xp: number;
  /** Party levels reached so far. */
  level: number;
  /** Points not spent yet. */
  points: number;
  /**
   * Levels reached and not rolled for yet, oldest first (44-phase-12g.md,
   * section 14). None in a save from before Phase 12g.
   */
  rolls?: number[];
  /** A roll's free trinket waiting for its carrier. */
  trinket?: ItemInstance;
  /**
   * Co-op (97-co-op-changes.md, section 7): each player's own of the three
   * above, by player, and `points` stays 0. Read and changed through
   * src/engine/points.ts.
   */
  pointsBy?: Partial<Record<import('./coop').PlayerIndex, number>>;
  rollsBy?: Partial<Record<import('./coop').PlayerIndex, number[]>>;
  trinketBy?: Partial<Record<import('./coop').PlayerIndex, ItemInstance>>;
  /**
   * The bar as the last night camp recap showed it (35-ui-overhaul.md,
   * section 7): the Party LV pill shows this until the next recap, and the
   * recap lists the XP since `eventId`. None before the first recap.
   */
  recap?: { xp: number; level: number; eventId: number };
}

/**
 * The Storm in the current section (54-difficulty-storm-and-food.md, section
 * 6.2): every tile on `row` or below is covered. It starts behind the
 * trailhead (−1) and only moves up, to the checkpoint's row at most.
 */
export interface StormState {
  row: number;
  /**
   * Mornings it doesn't move: a new biome's first (after the station's free
   * night) is `true`, one; after it catches up to an area's line,
   * `BALANCE.storm.catchUpWaitDays` (56, section 13.2).
   */
  fresh?: true | number;
}

/** Endless's progress (56-custom-black-diamond-and-shop.md, section 15.5). */
export interface EndlessState {
  /** The loop the party is on (or starts next morning), from 1. */
  loop: number;
  /** The rows climbed before this loop: 22 for the summit, then [8] more a loop. */
  rowsBefore: number;
  /** At the summit or a loop's end: the night is spent there, and the loop starts in the morning. */
  waiting?: true;
}

/** The daily's own rules (74, section 4.5). */
export type DailyRuleId =
  | 'noShelters'
  | 'stuckLevel1'
  | 'oneGame'
  | 'newFaces'
  | 'smallParty'
  | 'steepStart'
  | 'capToll'
  | 'stormy';

/** A Daily Challenge try (74-stamps-daily-and-pass-and-play.md, section 4.6). */
export interface DailyState {
  /** The day it's for: the device's local date, `YYYY-MM-DD`. */
  dayKey: string;
  themeId: string;
  /** The theme's level label (the bonus is read from the rules' band). */
  level: 'easy' | 'medium' | 'hard' | 'veryHard';
  rules: DailyRuleId[];
  /** One Game: the game every challenge tile holds. */
  oneGame?: 'dodge';
  /** Hikers the pass hadn't unlocked: they hike as trials (4.3). */
  trial: string[];
  /** This try's number today, from 1. */
  tryNo: number;
  /**
   * Each hiker's path this try (76, section 1.4): their starting tree, by
   * hiker id. Kept so a reloaded try shows the same paths.
   */
  paths?: Record<string, string>;
}

export interface GameState {
  saveVersion: number;
  seed: number;
  /**
   * Pass and play (72-pass-and-play.md): the two players, who plays which
   * hiker and whose turn it is. Single player has none.
   */
  coop?: import('./coop').CoopState;
  /**
   * The run's biome for each section, picked when the hike starts
   * (43-phase-12f.md, section 4). Shown nowhere until its section starts.
   */
  runBiomes: BiomeId[];
  /** The hike's trail so far, for the end-of-hike recap (80, section 1). */
  trail?: TrailRecord;
  /**
   * The last biome's challenge pool (44-phase-12g.md, section 10): its cards
   * are picked last for the next one's. Set when the party leaves a station.
   */
  lastPool?: string[];
  /**
   * Traveller II (44-phase-12g.md, section 13): a tile whose challenge or
   * opportunity waits while the hiker who reached it can still move on. It
   * opens when the phase ends with them still there; moving on leaves it
   * shown for whoever comes next.
   */
  waiting?: { hikerId: HikerId; tileId: TileId };
  /** Debug: the next level-up roll lands on this. */
  forceRoll?: LevelRollForce;
  rng: RngState;
  /** 1 on the first day. */
  day: number;
  phase: Phase;
  sectionIndex: number;
  section: Section;
  hikers: Hiker[];
  /**
   * Party XP (Phase 10.7): every hiker's XP fills one bar. Each party level
   * gives points to spend on any hiker's Skill Trails.
   */
  party?: PartyXp;
  /** The ranger station visit, once everyone has checked in. */
  station?: StationVisit;
  /** Every check-in so far, for the score (Phase 13). */
  arrivals?: Arrival[];
  /** The party reached the summit: the hike is over. */
  summit?: true;
  /**
   * Black Diamond's summit is reached and the party chooses: keep going into
   * Endless, or end the hike (56-custom-black-diamond-and-shop.md, section
   * 15.1). Everything else waits for it.
   */
  summitChoice?: true;
  /**
   * Endless, past Black Diamond's summit (56, section 15.5). `loop` from 1;
   * `rowsBefore`: the rows climbed before this loop (22, then 30, 38…).
   * `waiting`: the party reached the summit or a loop's end and spends the
   * night there; the next loop starts in the morning.
   */
  endless?: EndlessState;
  /**
   * Custom's Speed Hike ran out (56-custom-black-diamond-and-shop.md, section
   * 9.7): the night of this day ended the hike, short of the summit.
   */
  outOfTime?: number;
  /** The player cashed the hike out (95, section 3): it ended where it was, as an abandoned one. */
  cashedOut?: true;
  /** Station themes already used this run (none repeats). */
  stationThemes?: StationThemeId[];
  /**
   * The next ranger station's market, looked at ahead (Insider Trading;
   * 55-medium-fixes-caps-and-the-shop.md, section 30): its resources in the
   * order it rolled them for this section, and how many of the ones it wants
   * have been shown. The station opens with it.
   */
  nextMarket?: { section: number; order: ResourceId[]; shown: number };
  /** The Merchant's pop-ups this run, in order: the next is never the one just before. */
  popupThemes?: StationThemeId[];
  /**
   * Items the party used up or lost this run, and how often (Rocco's
   * "Borrowed" Boutique). Selling doesn't count.
   */
  usedOrLost?: Record<ItemId, number>;
  /** Wonders already used this run, so each biome gets a new one. */
  usedWonders?: string[];
  /** Debug: the next station's theme. */
  debugNextTheme?: StationThemeId;
  /** The party purse of acorn caps. */
  caps: number;
  /** Added to every caps gain for good (each Wallet used: +1). */
  capsBonus?: number;
  /** The biome's Abundance bar, 0 to BALANCE.abundance.max (save v14; a meter per node before). */
  abundance: number;
  /** Who scavenged where today. Cleared each morning. */
  scavengedToday: ScavengeRecord[];
  /** An open scavenge, waiting for a card to be taken. */
  scavenge?: PendingScavenge;
  /** A basic craft waiting for its pick. Everything else waits for it too. */
  crafting?: PendingCraft;
  /** A level-up or an Old Photo's trait pick. Everything else waits for it too. */
  traitPick?: TraitPick;
  /**
   * Places on the illustrated map whose names have been found (Phase 10.5):
   * the trail log says "Found …" once for each.
   */
  foundPlaces?: string[];
  /**
   * The level (54-difficulty-storm-and-food.md, section 2), picked on How
   * Hard?. Missing: Medium's dials (a hike made without a level). The debug
   * panel can switch it.
   */
  difficulty?: DifficultyId;
  /** 2 biomes or 3 (54, section 3.1), saved when the hike is made. */
  length: HikeLength;
  /** Each biome's middle rows (54, section 2), saved when the hike is made. */
  sectionRows: number;
  /** The rules the hike carries from its level (54, section 6.1), saved when it's made. */
  rules: HikeRules;
  /**
   * A Custom hike's rules (56-custom-black-diamond-and-shop.md, section 9.1),
   * saved when it's made. Its `difficulty` stays Medium, the base:
   * `difficultyOf` reads the custom dials over Medium's. Missing: a Standard
   * hike (every save from before Custom).
   */
  custom?: CustomRules;
  /** The preset a Custom hike was started from, for Past Hikes (56, section 8). */
  customPreset?: string;
  /**
   * A Daily Challenge try (74-stamps-daily-and-pass-and-play.md, section 4.6):
   * a Custom hike underneath (`custom`), with the day, its theme and the
   * daily's own rules, read where each acts (`engine/daily.ts`). Missing:
   * not a daily.
   */
  daily?: DailyState;
  /** The Storm in this section, when the hike's rule gives it one (54, section 6.2). */
  storm?: StormState;
  /** The storm's first-time notice was shown (once a hike; 54, section 6.4). */
  stormNoticed?: true;
  /** The smog's first screen was shown (once a hike; 56, section 14.1). */
  smogNoticed?: true;
  /**
   * The area reached (56-custom-black-diamond-and-shop.md, section 18.2): on a
   * one-biome hike, the furthest area (third) any hiker has reached, 0 to 2.
   * It stands in for the biome's place in the hike (`biomeStage`).
   */
  stage?: number;
  /**
   * Black Diamond's party injuries (59-injuries-slots-and-black-diamond.md,
   * section 3): how many of the party's slots are filled. Made at the start
   * of a hike whose level has them (`partyInjuries` in its settings).
   */
  partyInjuries?: { filled: number };
  /**
   * The storm catches up at the next dawn to this row, the last before the
   * new area, then waits a day (56, section 13.2).
   */
  stormCatchUp?: { row: number };
  /**
   * Tiles revealed while the smog covered them (56, section 14.3): each shows
   * until the end of the phase `until` (a phase number), then it's forgotten.
   */
  smogSeen?: { tileId: TileId; until: number }[];
  /** Reward crates after a passed challenge space (49, section 6). Everything else waits for them. */
  crates?: CrateOffer;
  /** An open Geocache's capsules (76, section 3). */
  geoCache?: GeoCacheOffer;
  /** The trinket recipe's random different resources, longest first; a new set after each trinket. */
  trinketRecipe?: ResourceId[];
  /** Debug only: card types the next scavenge deals first. */
  debugDeal?: ScavengeCardType[];
  /** Tactical (Phase 10a): hikers who pick a tile to reveal for this biome. */
  tacticalPicks?: HikerId[];
  /** Challenges, Trials and opportunities already seen in this section (no repeats). */
  usedCards: string[];
  /** The challenge waiting on the party, if any. Nothing else can happen until it's done. */
  challenge?: OpenChallenge;
  /** The party's starred recipes and resources (35-ui-overhaul.md, section 6). UI only. */
  starred?: { recipes: string[]; resources: string[] };
  /** Tiles landed on while a challenge was open (a hiker swept onto one): they open next. */
  challengeQueue?: QueuedReveal[];
  /** Debug only: show the rolled numbers in the challenge pop-up. */
  debugRolls?: true;
  /** The day the Woods Monster last came, either version: he rests after it (84, section 1.4). */
  woodsMonsterDay?: number;
  /**
   * Debug only: the next card the Woods Monster could take is his (the odds,
   * the Abundance and his rest are skipped; the spaces he never takes still count).
   */
  debugMonster?: true;
  /** Counts items made, so every item's uid is unique. */
  itemSerial?: number;
  /** Debug only: what tonight's night event will be. */
  debugNight?: { tier?: 1 | 2 | 3; creatureId?: string; hit?: HikerId };
  /** Tests only: no night event at camp (unless the debug panel forces one). */
  noNightEvents?: true;
  /** Debug and tests only: landing on a new tile opens no challenge. */
  noChallenges?: true;
  /** Run counters for Wonder goals. */
  counters: RunCounters;
  /**
   * The hike's score tally (43-phase-12f.md, section 11). Missing on saves
   * from before it (the load adds one, marked partial).
   */
  score?: ScoreTally;
  /**
   * The hike graph (54-difficulty-storm-and-food.md, section 9.1): a snapshot
   * after every phase, and one when the hike ends. Saves from before it have none.
   */
  history?: PhaseSnap[];
  /** Trials in progress (at most BALANCE.challenges.maxTrials). */
  trials?: ActiveTrial[];
  /** The snowy, high part of the trail (Phase 11). Until then, a debug toggle. */
  snowy?: true;
  /**
   * Testing tools (Settings → Testing; 25-challenges-on-the-map.md, section
   * 3.2): pools with no cost cards. (Auto-pass and showing placed cards are the UI's.)
   */
  testing?: { minigamesOnly?: true };
  /** Today's weather, since when, and the days ahead (the forecast). */
  weather: WeatherState;
  nextEventId: number;
  /** The most recent events, oldest first. */
  log: GameEvent[];
}
