/**
 * The hook system (CLAUDE.md rule 4).
 *
 * Every rule that changes play is an EffectSource: a threshold state, a trait,
 * and later a family, condition or item. Sources plug handlers into hook
 * points, and the engine asks all of a hiker's sources at each point. The
 * engine never checks for a particular trait by name.
 */
import { lowerTileChallenge, PAVED } from './items/scout';
import { BALANCE } from '../config/balance';
import { FAMILIES, ITEMS, TRAITS } from '../content';
import { isOfferedOn } from '../content/items';
import { CONDITIONS } from '../content/conditions';
import { WEATHERS } from '../content/weather';
import { tagTeamSide } from '../content/traits/special';
import {
  addCondition,
  addStacks,
  payEnergy,
  removeCondition,
  shortenCondition,
  spendableEnergy,
  takeCondition,
} from './conditions';
import { peekTile, revealCardOn } from './challenges/reveal';
import { biomeStage } from './areas';
import { onLoop } from './endless';
import { arriveAt, moveForThem, movedForReason } from './actions/move';
import { playerOf, type PlayerIndex } from './coop';
import { moveCost } from './costs';
import { switchChallenge, switchOptions } from './challenges/ruleChanger';
import { makeItem } from './items/make';
import { bagSlots } from './inventory';
import { pushEvent } from './log';
import { ownTier } from './items/learnTier';
import { visibleTile } from './smog';
import {
  besideTileIds,
  hikersOnTile,
  isAlone,
  isSheltered,
  lineBetween,
  tileDistance,
} from './map';
import { int, pick, roll } from './rng';
import { changeStat, cureInjuries, shiftStat, statMax } from './stats';
import { levelLuckSource, thresholdSources, traitsOff } from './thresholds';
import { resourceLimit } from './inventory';
import { boostSources } from './items/boosts';
import { shelterSources } from './items/shelters';
import { loseDurability, removeItem } from './items/wear';
import { noteGone } from './items/gone';
import { revealAhead, tilesAhead } from './traits/reveal';
import { gainXp } from './xp';
import { moraleLuck } from './scavenge/rarity';
import { switchToggle, toggleOn } from './trails';
import { giveOrLeave } from './items/waiting';
import { insideOf } from '../content/items/presents';
import { valueAt, type QualityValues } from './items/quality';
import type { Recipe } from './items/recipe';
import { knownInDemand, nextInDemand, showNextInDemand } from './station/stock';
import { freeItemFor, sellPrice } from './station/prices';
import { atLastSection } from './station/checkIn';
import { PHASES } from './types';
import type {
  Action,
  ClassArea,
  ConditionInstance,
  ConditionUnit,
  EquipSlot,
  Family,
  GameEvent,
  GameState,
  Hiker,
  HikerId,
  ItemId,
  ItemInstance,
  PlacedShelter,
  PresentColor,
  PresentInside,
  PresentKept,
  PresentTier,
  Line,
  LineId,
  LineKind,
  NodeType,
  Phase,
  ResourceId,
  ScavengeBonus,
  ScavengeCardType,
  SlotType,
  StatAmounts,
  StatName,
  TileId,
  TraitSetting,
  TraitSlot,
  TraitType,
  XpSource,
} from './types';

// ── Queries ────────────────────────────────────────────────────────────────

/** Amounts a hiker pays. Modified totals round down and never go below 0. */
export type CostKey =
  /** A hiker's own crossing of a line: the line's base, its extra and the night extra. */
  | 'move.appetite'
  | 'move.energy'
  | 'move.morale'
  /** Carrying a passed-out hiker: the carrier's extra Appetite on each move. */
  | 'move.carry'
  /** The mover's whole Appetite cost for Move All (own crossing plus the group). */
  | 'moveAll.appetite'
  /** The mover's Appetite for bringing one hiker along (subjectId = that hiker). */
  | 'moveAll.perHiker'
  | 'night.noSleepEnergy'
  /** Scavenging: the Energy paid when a card is taken (with the night extra; 29-core-loop.md, section 1). */
  | 'scavenge.energy'
  /** Tend's Energy cost (29-core-loop.md, section 1). */
  | 'tend.energy'
  /** Crafting's Energy cost, paid when the craft happens (29-core-loop.md, section 1). */
  | 'craft.energy'
  /** How much Abundance a scavenge drains (Eco-conscious). */
  | 'scavenge.drain'
  /** What a purchase costs the buyer, in caps (Frugal). */
  | 'buy.caps'
  /** The Morale teaching a blueprint costs (Teacher). */
  | 'teach.morale';

/** Amounts a hiker gains. Modified totals round up. */
export type GainKey =
  | 'sleep.energy'
  /** Appetite from a bite of food (Food Poisoning takes 2 off it). */
  | 'eat.appetite'
  /** Abundance restored by Tend (the Thumbs and Maintenance add to it). */
  | 'tend.abundance'
  /** Caps the party gains, each time (Fancy Attire: +1). */
  | 'caps'
  /** Caps from one sale, before the party's own caps bonuses (Charismatic, Non-Non-Profit). */
  | 'sale.caps';

/** Whether a hiker is acting themselves or being brought along by someone's Move All. */
export type Role = 'actor' | 'brought';

export interface AmountQuery<K extends string> {
  key: K;
  /** The hiker taking the action. */
  actorId: HikerId;
  /** The hiker this amount is about (the brought hiker for moveAll.perHiker). */
  subjectId: HikerId;
  role: Role;
  phase: Phase;
  line?: Line;
  /** Moves: the Move action or Move All. */
  via?: 'move' | 'moveAll';
  /** Moves: where from and to (Roller Skates: sideways or backward). */
  fromTileId?: TileId;
  toTileId?: TileId;
  /**
   * Moves (move.appetite, move.energy, move.morale): what the base amount is
   * made of, the line's base cost, its extra (Steep, Muddy, Rough) and the
   * night extra (Light-Up Skechers, Trooper Mask).
   */
  parts?: { base: number; line: number; night: number };
  /** Move All (moveAll.perHiker): how many hikers move together, the mover included (Family Trip). */
  size?: number;
  /**
   * Move All (every move and moveAll key): everyone moving together, the
   * mover first (Best Friend, Trooper III; 55, sections 28 and 29).
   */
  group?: readonly HikerId[];
  /** A sale of resources (sale.caps): which, and how many (Supply and Demand; 55, section 30). */
  resource?: ResourceId;
  count?: number;
  /**
   * A purchase (buy.caps): what's bought, and its price on the tag
   * (Customer Service Voice; 58, section 2).
   */
  offer?: 'resource' | 'item' | 'blueprint';
  listed?: number;
}

export type CostQuery = AmountQuery<CostKey>;
export type GainQuery = AmountQuery<GainKey>;

/** What's being handed over: a Present counts as an item, and can go farther (Express Delivery). */
export type GiveKind = 'item' | 'present' | 'resource';

/**
 * How much a hiker can hold. Flat modifiers only. `market.high`: how many
 * more resources a ranger station wants (its ×2 list), from anyone in the
 * party (Supply and Demand II; 55, section 30).
 */
export type CapacityKey = 'bag.slots' | 'resources' | 'market.high';

export interface CapacityQuery {
  key: CapacityKey;
}

export interface Modifier {
  source: string;
  /** Added first. */
  flat?: number;
  /** Applied after flat amounts: −50 halves, +50 adds half. */
  percent?: number;
  /**
   * Modifiers with the same `once` count once, the biggest one: two steps
   * that waive a special line's extras don't waive them twice (Trooper and
   * Best Friend II; 55, sections 28 and 29).
   */
  once?: string;
}

/** A hiker about to scavenge their tile. */
export interface ScavengeQuery {
  tileId: TileId;
  phase: Phase;
}

/** How a source changes a scavenge. Each one with a label shows in the bonuses pop-over. */
/** A card a deal is sure to have: its node, and the types it can be. */
export interface GuaranteedCard {
  node: NodeType;
  types: readonly ScavengeCardType[];
}

export interface ScavengeModifier {
  source: string;
  label: string;
  tone: ScavengeBonus['tone'];
  /** More (or fewer) cards to choose from. */
  cards?: number;
  luck?: number;
  /** Multipliers on how likely each node is (Finder, Hound). */
  nodeWeight?: Partial<Record<NodeType, number>>;
  /** Multipliers on how likely each card type is. */
  typeWeight?: Partial<Record<ScavengeCardType, number>>;
  /** Multipliers on card types, only for cards from one node (Hound's ×2 results). */
  nodeTypeWeight?: Partial<Record<NodeType, Partial<Record<ScavengeCardType, number>>>>;
  /** Extra copies of the first resource taken (Copier, Copydog). */
  bonus?: { count: number; appetiteEach: number };
  /** A chance the card taken slips away and the hiker gets nothing (Butterfingers). */
  dropChance?: number;
  /** Extra cards the hiker can keep from this deal (a Sack). */
  keep?: number;
  /** Cards the hiker can reroll in this scavenge (Glasses). */
  rerolls?: number;
  /** Multipliers on how likely each resource is, on cards of one resource (Swiss Army Knife). */
  resourceWeight?: Partial<Record<ResourceId, number>>;
  /** Cards added to the deal (a Supply Map's Choice card for a node). */
  addCards?: { type: ScavengeCardType; node: NodeType }[];
  /**
   * One card of the deal is sure to be this node's, of one of these types, even
   * on a tile without the node (82-woods-monster-citro-tub-and-fixes.md,
   * section 6: the Pickaxe and its cousins).
   */
  guaranteed?: GuaranteedCard;
  /** Also draw from the revealed nodes of the tiles next to this one (Eagle Eye). */
  adjacentNodes?: true;
  /** Caps cards give this many more caps (MBA II). */
  capsBonus?: number;
  /** Cards of this kind are kept at once, and the hiker still takes another (MBA III). */
  autoKeep?: 'caps';
  /**
   * Each resource card has this chance to become one of this resource, unless the tile has its node (Furrager II).
   * Dec 5 `byNode` (Survivalist II, Truffle Hunter): unless the card is from its node.
   */
  resourceSwap?: { resource: ResourceId; chance: number; byNode?: true };
  /**
   * A card of only this resource comes as ×2 (this often) or ×3 (Furrager II).
   * With `chance`, only that often (Truffle Hunter III).
   */
  multiply?: { resource: ResourceId; x2: number; chance?: number };
  /** Percentage points added to each card's chance to be an Item find (Pirate). */
  itemPoints?: number;
  /** Items found by scavenging come at this Quality (Pirate III). */
  itemQuality?: number;
  /**
   * Each card has this chance to come from a random node, any node, and then
   * maybe become a set card (Lost, Lost III; 42-phase-12e.md, section 20).
   */
  lost?: { chance: number; becomes?: ScavengeCardType };
  /** Each Caps card rolls its caps twice and keeps the higher (MBA at its last level). */
  capsRollTwice?: true;
  /** Each Caps card kept at once draws this many more cards (MBA III level 2). */
  autoKeepDraws?: number;
  /** Dec 5 (Archeologist II, Mother Nature): Quality added to the items found, up to 5. */
  itemQualityPlus?: number;
  /** Dec 5 (Archeologist II): found items come this many tiers higher. */
  itemTiers?: number;
  /** Points added to a found item's chance to be a tier higher (Strong Starter II; 58, section 1). */
  findHigher?: number;
  /** Dec 5 (Survivalist II): each card dealt with this resource shows this many more cards. */
  findDraws?: { resource: ResourceId; draws: number };
  /**
   * Dec 5 (Truffle Hunter II, III): taking a card with this resource lets the
   * hiker keep more cards, or gives Appetite.
   */
  takeBonus?: { resource: ResourceId; keep?: number; appetite?: number };
  /** Choice cards let the hiker pick from all 16 resources, as Pick of the Wild (Little Labourer). */
  choiceWild?: true;
  /**
   * A Choice card's (or a Pick of the Wild's) resource comes this many times
   * over, or one more time than that, this often (Little Labourer II, off).
   */
  pickTimes?: { times: number; more: number };
}

/** A hiker about to craft an item of this type on a tile. */
export interface CraftQuery {
  type: ItemType;
  tileId: TileId;
  /** Crafting this blueprint (Follows the Instructions; 58, section 4). */
  blueprint?: ItemId;
}

/** How a source changes crafting. Each one shows in the Craft window. */
export interface CraftModifier {
  source: string;
  label: string;
  tone: ScavengeBonus['tone'];
  /** Luck for the Quality roll (Morale, Lucky, Dogs). */
  luck?: number;
  /** More (or fewer) cards to pick from on a basic recipe (Tunnel Vision). */
  cards?: number;
  /** Quality added after the roll, up to 5 (a Tailgate or Lodge on the tile). */
  quality?: number;
  /** Clothes come out with this much more durability (Engineering Vest). */
  durability?: number;
  /**
   * Each card in a general recipe's deal has this chance to be a random item
   * of another type, with this much more Quality and these more tiers
   * (Chaotic Crafter; 42-phase-12e.md, section 20).
   */
  otherType?: { chance: number; quality: number; tiers: number };
  /** A card's chance to be a tier higher, in place of the usual (Artist III; the best one counts). */
  higher?: number;
  /**
   * Wine Expert (44-phase-12g.md, section 13): each food card (or, switched
   * off, each drink card) has this chance to be one of the other kind at the
   * same tier, with this much more Quality and these more tiers.
   */
  swap?: { from: 'food' | 'drink'; chance: number; quality: number; tiers: number };
  /**
   * Everything dealt comes this many tiers higher, never above IV (Magic
   * Hammer; 53-dec-7, section 20). A blueprint makes its own item, so it
   * isn't raised.
   */
  tiers?: number;
  /**
   * How much likelier these items are in a general recipe's deal (Seen Some
   * Things: medical tools ×3; 55, section 28). They multiply.
   */
  weights?: Partial<Record<ItemId, number>>;
  /** These items come out with this much more Quality, before any limit (Seen Some Things). */
  itemQuality?: Partial<Record<ItemId, number>>;
  /**
   * Points added to a card's chance to be a tier higher, on top of the best
   * `higher` (Strong Starter II; 58, section 1). They add up.
   */
  higherPlus?: number;
  /** A card a tier higher is two tiers higher this often, never above IV (Software Engineer III). */
  twoUp?: number;
  /**
   * The chance one of the cards turned over is swapped, before it shows, for
   * a random item a tier above the deal's (Software Engineer II; the best counts).
   */
  swapUp?: number;
  /**
   * Each card in a general recipe's deal has this chance to start face up,
   * with this much more Quality (Art Gallery; 77-new-hikers-citro-tub-and-
   * sounds.md, section 2.2). The best chance counts; the Quality with it.
   */
  faceUp?: { chance: number; quality: number };
  /**
   * This many random cards of the deal turn into another type (never a
   * trinket, never the deal's own), with this Quality change, these more
   * tiers, and Quality 5 with `quality5` (Up to Interpretation; 77, section
   * 2.3). The most cards counts.
   */
  change?: { count: number; quality: number; tiers: number; quality5?: true };
}

export interface ActQuery {
  action: Action;
  role: Role;
  phase: Phase;
}

// ── Contexts handed to content ─────────────────────────────────────────────

/** What a query handler can read. */
export interface QueryContext {
  readonly state: Readonly<GameState>;
  readonly self: Hiker;
  hikersOnTile(tileId: TileId): Hiker[];
  isAlone(hiker: Hiker): boolean;
  /** On a campsite or a tile with a shelter. */
  sheltered(hiker: Hiker): boolean;
  /** How many clothing items the hiker has equipped. */
  clothesWorn(hiker: Hiker): number;
  /** The hiker's instance of a condition, if they have it (its stacks, node, time left). */
  condition(hiker: Hiker, id: string): ConditionInstance | undefined;
  /** The Energy a hiker can spend on a cost: their own plus Energized's stacks. */
  spendable(hiker: Hiker): number;
  /** A running count kept by `tally`, read without changing it (a once-a-day rule's use). */
  used(hiker: Hiker, key: string, per: 'phase' | 'day' | 'biome'): number;
  /** How many lines apart two tiles are (Infinity if they don't connect). */
  distance(a: TileId, b: TileId): number;
  /**
   * Whether a tile shows now: smog can cover it or have made it forget
   * (`visibleTile`; 56-custom-black-diamond-and-shop.md, section 14.3).
   * A list that names a tile's card asks this first.
   */
  visibleTile(tileId: TileId): boolean;
  /** What this hiker's sources add to one of their abilities (Tag Team: Fetch reaches farther). */
  boost(abilityId: string): { reach: number; items: boolean };
  /** Can this hiker move by themselves right now (a Plush with Shifty, alone)? */
  canMoveAlone(): boolean;
  /** Rule Changer: the minigame challenges a tile's shown one could become, `count` of them. */
  switchOptions(tileId: TileId, count: number): string[];
  /** How many more items fit in a hiker's bag. */
  bagRoom(hiker: Hiker): number;
  /** How many more resources a hiker can carry. */
  resourceRoom(hiker: Hiker): number;
  /** A number a step remembers for this hiker (Fluff Armor: the day it was used), or undefined. */
  memo(hiker: Hiker, key: string): number | undefined;
  /** What a hiker pays to move to a tile next to theirs, or undefined if they can't get there (Commander). */
  moveCostFor(hiker: Hiker, toTileId: TileId): StatAmounts | undefined;
  /** Why another hiker's ability can't move this hiker to that tile, if anything (Commander). */
  moveForReason(hiker: Hiker, toTileId: TileId): string | undefined;
  /** A stat's maximum for a hiker right now: "full" (Restless). */
  statMax(hiker: Hiker, stat: StatName): number;
  /** The tiles beside this one on the grid, whether or not a line joins them (Red Nose). */
  beside(tileId: TileId): TileId[];
  /** The line between two tiles, if one joins them (Super Trooper: a paved one). */
  lineBetween(a: TileId, b: TileId): Line | undefined;
  /** What a ranger station would pay for a bag item now (Long Distance Logistics). */
  sellPrice(item: ItemInstance): number;
  /**
   * The next ranger station's in-demand resources (Insider Trading): the ones
   * shown so far, and how many there are. None when no station is ahead.
   */
  nextDemand(): { known: readonly ResourceId[]; total: number } | undefined;
  /**
   * Which biome of the hike this is, from 0 (58, section 1): Black Diamond's
   * areas count as biomes, and Endless loops count as the third.
   */
  biomeIndex(): number;
  /** How many blueprints of this tier (any type) the hiker could still learn (Follows the Instructions). */
  unknownBlueprints(hiker: Hiker, tier: number): number;
}

/** What an event handler or ability can do. */
export interface EffectContext extends QueryContext {
  /** `why`: a few words for the log, like a Morale trait's reason ("alone right now"). */
  changeStat(hiker: Hiker, stat: StatName, delta: number, cause: string, why?: string): void;
  /** Gives a hiker resources, as many as fit (Raccoon Friend), and logs it. */
  gain(hiker: Hiker, resources: readonly ResourceId[], cause: string): void;
  addCondition(
    hiker: Hiker,
    id: string,
    remaining: number,
    unit: ConditionUnit,
    cause: string,
    /**
     * Several stacks at once ("Energized, 2 stacks"). `thisPhase`: a phase
     * condition counts this phase as its first (Academic Weapon's Inspired
     * "that phase", given as the phase starts).
     */
    extra?: { stacks?: number; thisPhase?: true },
  ): void;
  /** Pays an Energy cost: Energized's stacks first, then the hiker's own Energy. */
  payEnergy(hiker: Hiker, energy: number, cause: string): void;
  /** Adds (or, with a negative n, takes away) stacks of a stacking condition. */
  addStacks(hiker: Hiker, id: string, n: number, cause: string): void;
  /** A hiker's item loses durability (worn out at 0). */
  wearItem(hiker: Hiker, uid: string, n: number, cause: string): void;
  /** A hiker's item breaks: gone at once (the Hardhat). */
  breakItem(hiker: Hiker, uid: string, cause: string): void;
  /** Cures injuries (the Medic Tent). */
  heal(hiker: Hiker, n: number, cause: string): void;
  /**
   * Adds to a running count for this hiker that resets each phase or day, and
   * returns the new total (Thrill Seeker's Energy lost this phase).
   */
  tally(hiker: Hiker, key: string, add: number, per: 'phase' | 'day' | 'biome'): number;
  roll(chance: number): boolean;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  /**
   * A line in the trail log about what a trait did; with a mark, the map
   * shows it for a moment too (a line's sparkle, a heart over the hiker).
   */
  note(
    hiker: Hiker,
    trait: string,
    text: string,
    mark?: Extract<GameEvent, { kind: 'trait' }>['mark'],
    /** The line is the text alone, without the trait's name before it (77's share lines). */
    bare?: true,
  ): void;
  /**
   * A line on the map is paved for the rest of the section, as the paving
   * map tool does (Trooper II; 55, section 29): steep, muddy and rough turn
   * normal, normal turns paved; `straight`, any line turns paved. Its new
   * kind, or none when it didn't change (paved already, or off the trail).
   */
  paveLine(lineId: LineId, straight?: boolean): LineKind | undefined;
  /**
   * Shows one more of the resources the next ranger station will want
   * (Insider Trading; 55, section 30), and returns it; none when all are known.
   */
  showNextInDemand(): ResourceId | undefined;
  /** Tiles nobody has reached that hold a card or a Wonder. */
  tilesAhead(): TileId[];
  /** Shows a tile's nodes and card for the rest of the biome (Prepared). */
  revealAhead(tileId: TileId, cause: string): void;
  /** The player picks a tile for this hiker to reveal (Tactical). */
  askTilePick(hiker: Hiker): void;
  /** Moves a condition to another hiker with its time left (Supportive). */
  takeCondition(from: Hiker, to: Hiker, id: string, cause: string): void;
  /**
   * Takes time off a condition, in its own unit (Hardy, Therapist), or in
   * phases whatever its unit with `inPhases` (Therapist III).
   */
  shortenCondition(hiker: Hiker, id: string, by: number, cause: string, inPhases?: boolean): void;
  /** Takes resources from a hiker (one of each id listed; Lead Stomach, Alchemist) and logs it. */
  spendResources(hiker: Hiker, ids: readonly ResourceId[], cause: string): void;
  /** Evens a stat out across these hikers, rounded down (Liberal). */
  evenOut(hikers: readonly Hiker[], stat: StatName, cause: string): void;
  /** The hiker hasn't used their action after all (Lanky). */
  refundAction(hiker: Hiker, cause: string): void;
  /** Takes a condition off a hiker (Forgetful, Comedian). */
  cure(hiker: Hiker, id: string, cause: string): void;
  /** Puts a new item in a hiker's bag, if there's room (Nugget Puker). */
  giveItem(hiker: Hiker, itemId: ItemId, cause: string): void;
  /** A trait gives a hiker XP (Storyteller). */
  gainXp(hiker: Hiker, xp: number, cause: string): void;
  /** Passes XP on to a hiker: nothing adds to it or passes it on again (Wise, VR Headset). */
  shareXp(hiker: Hiker, xp: number, cause: string): void;
  /**
   * The party gains caps (MBA). The log reads "+N caps.", or this line with
   * what was gained ("+3 caps for what didn't fit.": Surplus Seller).
   */
  gainCaps(n: number, cause: string, text?: (got: number) => string): void;
  /** Picks a new card for a tile whose card is shown (Rule Changer). */
  rerollCard(tileId: TileId, cause: string): void;
  /**
   * Switches a tile's shown minigame challenge to another of its tier: `to`
   * when it's an option, else a random one (Rule Changer).
   */
  switchChallenge(tileId: TileId, to: string | undefined, cause: string): void;
  /**
   * Shows a tile's card on the map, as the Old Firewatch Tower does (Game
   * Sight). `tierHidden`: without its tier (Always Prepared; 58, section 4).
   */
  showCard(tileId: TileId, cause: string, opts?: { tierHidden?: true }): void;
  /**
   * What a tile nobody has reached holds, as the scouting tools see it (its
   * card is picked now if it wasn't, and stays hidden): Always Prepared.
   */
  peekCard(tileId: TileId): { has: boolean; kind?: 'challenge' | 'opportunity' | 'trial' };
  /** Luck for a hiker's scavenging and crafting through the end of this phase (Singer III). */
  addLuck(hiker: Hiker, amount: number, cause: string): void;
  /**
   * One random item at the merchant on this tile, not yet bought, becomes
   * free, made free by this hiker (Knows a Guy). False if none could.
   */
  freeItemAt(tileId: TileId, cause: string): boolean;
  /** A challenge on a tile drops a tier, never below I (Prepper II; the Poo Bag's rule). */
  lowerChallenge(tileId: TileId, cause: string): void;
  /** Marks a tile safe: "Scouted: no challenge here." (Nose for Trouble). */
  markSafe(tileId: TileId): void;
  /**
   * Learns whether a tile holds a challenge (or a Trial), with its Tier
   * when `withTier`, and marks it on the map, `!` or `–` (Seeker;
   * 58-hikers-unlocks-and-crafters.md, section 5). Its card is picked now,
   * unseen, as a Security Camera picks one. Nothing for a tile not on the map.
   */
  seekTile(tileId: TileId, withTier: boolean): { challenge: boolean; tier?: number } | undefined;
  /** A Seeker mark goes from a tile (left behind). */
  clearSeek(tileId: TileId): void;
  /** An item's Quality goes up, never past 5; one with a fixed Quality keeps it (Feaster IV). */
  raiseQuality(item: ItemInstance, by: number): void;
  /**
   * Red Nose (85, section 5.2): learns whether a tile holds a challenge and
   * marks it, a red `!` or Nose for Trouble's safe mark, and shows one of its
   * hidden nodes. True when it's a challenge.
   */
  senseTile(tileId: TileId): boolean;
  /**
   * A tile's challenge gets its one roll, ever, to drop a tier at this
   * chance (Prepper II: each challenge rolls once).
   */
  lowerOnce(tileId: TileId, chance: number, cause: string): void;
  /** Learns one blueprint (Rain Lover III: the Weather App). */
  learnBlueprint(hiker: Hiker, itemId: ItemId, cause: string): void;
  /** Is this hiker's toggle step on? */
  toggleOn(stepId: string): boolean;
  /** Switches one of this hiker's toggles off (Minigame Master, once it's used). */
  switchOff(traitId: string): void;
  /**
   * Learns up to `count` random blueprints of a type (or any type) and tier
   * the hiker doesn't know (Family Cookbook; Follows the Instructions).
   */
  learnBlueprints(
    hiker: Hiker,
    type: ItemType | 'any',
    tier: number,
    count: number,
    cause: string,
  ): void;
  /** Uses up the hiker's action for this phase (Good Boy gives his away). */
  useAction(hiker: Hiker): void;
  /** Remembers a number for this hiker (read with `memo`). */
  setMemo(hiker: Hiker, key: string, value: number): void;
  /** Puts a hiker on another tile straight away, with no cost (Plane Ticket). */
  moveHiker(hiker: Hiker, tileId: TileId, cause: string): void;
  /**
   * Moves a hiker to a tile next to theirs as the Move action does, without
   * using their action; they pay the move's cost when `pay` (Commander).
   */
  moveFor(hiker: Hiker, toTileId: TileId, pay: boolean, cause: string): void;
  /**
   * Puts a hiker straight onto any tile, with no line and no cost, arriving
   * as a move does: the tile is entered, and its card opens unless something
   * keeps it from them (Teleport; 55, section 31).
   */
  arriveAt(hiker: Hiker, tileId: TileId, cause: string): void;
  /**
   * Keeps what a step rolled for this hiker (Golden Crafter's type), and says
   * so in the log and as a pop-up, with `bold` in bold.
   */
  keepRoll(
    hiker: Hiker,
    stepId: string,
    value: string,
    line: { trait: string; text: string; bold: string },
  ): void;
  /** Makes an item in a hiker's bag (true), or says why it doesn't fit (Nugget Puker's nuggets). */
  makeInBag(
    hiker: Hiker,
    itemId: ItemId,
    how: { bites?: number; madeBy?: HikerId },
    cause: string,
  ): boolean;
  /** Sends a bag item to another hiker anywhere on the map, if it fits (Down the Chimney). */
  sendItem(from: Hiker, to: Hiker, itemUid: string, cause: string): void;
  /** A Present in the hiker's bag is eaten whole by a step (Feaster; 85, section 6.3). */
  eatPresent(hiker: Hiker, itemUid: string, trait: string): void;
  /**
   * Puts an item made for a hiker in their bag, or leaves it on their tile for
   * them when it's full (85, section 2.2): a Black Present, an Advent
   * Chocolate. `how` is what's its own (what's inside, its Quality).
   */
  hand(
    hiker: Hiker,
    itemId: ItemId,
    how: Partial<
      Pick<ItemInstance, 'present' | 'chocolate' | 'colorway' | 'quality' | 'bitesLeft' | 'madeBy'>
    >,
    cause: string,
  ): void;
  /** Moves a resource or a bag item from one hiker to another, if it fits (Fetch). */
  take(
    from: Hiker,
    to: Hiker,
    thing: { resource: ResourceId } | { itemUid: string },
    cause: string,
  ): void;
}

// ── Hooks, abilities and sources ───────────────────────────────────────────

type ModifierResult = Modifier | Modifier[] | undefined;

/** An XP gain being worked out: its source, and the amount so far. */
export interface XpQuery {
  source: XpSource;
  amount: number;
  /** A second card taken in the same scavenge (Gambler): "every scavenge" bonuses count once. */
  repeat?: true;
}

/** More XP: flat amounts first, then percentages, rounded up (the stacking rule). */
export interface XpModifier {
  source: string;
  flat?: number;
  /**
   * More XP by this share. +100% doubles it, and doubling counts once
   * (44-phase-12g.md, section 13): Wise, Inspired and Rain Lover II together
   * still double it once.
   */
  percent?: number;
  /**
   * Times this much, after the flat amounts and before the percentages
   * (77-new-hikers-citro-tub-and-sounds.md, sections 1.1 and 5.1): Showgirl's
   * ×1.5 to ×3 and Wise III's ×2. Each one multiplies, and they stack with
   * Inspired's doubling (×2 and ×2).
   */
  times?: number;
}

export interface MoveHookEvent {
  from: TileId;
  to: TileId;
  role: Role;
  line: Line;
  /** The Move action, or Move All. */
  via: 'move' | 'moveAll';
  /** Nobody had landed on the tile before (Wanderlust: "an unrevealed tile"). */
  firstVisit?: boolean;
  /** Move All: who led it, and everyone who moved (Phase 12c: Red Pack, Tank Butt III). */
  leaderId?: HikerId;
  group?: readonly HikerId[];
}

/** What a hiker did, for traits that react to an action (Action, Traveler, Simple Pleasures). */
export interface ActionHookEvent {
  kind: 'move' | 'scavenge' | 'craft' | 'tend' | 'eat' | 'sleep' | 'watch' | 'fire';
  /** Moves: their own (or leading the group), or being brought along. */
  role: Role;
  tileId: TileId;
  /** Scavenging: the node the card came from. */
  node?: NodeType;
  /** Crafting: what was made. */
  itemType?: ItemType;
  /** Moves: the tile they set off from, and who went with them (Move All). */
  from?: TileId;
  group?: readonly HikerId[];
}

/** A stat change about to happen, for sources that change it (Strained, Refreshed, Inspired). */
export interface StatChangeQuery {
  stat: StatName;
  delta: number;
  cause: string;
}

/** What a source does to a stat change: add to it, or stop a loss altogether. */
export interface StatChangeModifier {
  add?: number;
  /** No loss at all (Refreshed, Full). */
  blockLoss?: true;
  /** No loss, this often (Peacekeeper's chance; rolled when the change happens). */
  blockChance?: number;
}

/** A stat's maximum: a hard cap (Dejected: Morale 5) or a change to it (Burning: −1 a stack). */
export interface StatMaxModifier {
  cap?: number;
  delta?: number;
}

/**
 * What a hiker may use in place of other resources when crafting (Ellie's
 * Garbage recipe), and the Quality shift for food made with a stand-in.
 */
export interface RecipeSubs {
  for: readonly ResourceId[];
  with: readonly ResourceId[];
  quality: number;
  /** What the recipe book calls it, after the hiker's name ("Garbage recipe"). */
  name?: string;
}

export interface Hooks {
  modifyCost?(q: CostQuery, ctx: QueryContext): ModifierResult;
  modifyStatChange?(q: StatChangeQuery, ctx: QueryContext): StatChangeModifier | undefined;
  modifyStatMax?(stat: StatName, ctx: QueryContext): StatMaxModifier | undefined;
  /** After a stat changed (Thrill Seeker). */
  onStatChange?(
    e: { stat: StatName; from: number; to: number; cause: string },
    ctx: EffectContext,
  ): void;
  /** At the end of every phase, before conditions tick (Soaked, Allergies, Ringing Ears). */
  onPhaseEnd?(e: { phase: Phase }, ctx: EffectContext): void;
  /**
   * At the end of every phase, before Morale types: asked once for each
   * active hiker on this hiker's tile, this hiker too. True keeps them from
   * losing Morale to their Morale type this phase (Therapist; 58-hikers-
   * unlocks-and-crafters.md, section 6).
   */
  onMoraleTypeCheck?(e: { targetId: HikerId }, ctx: EffectContext): boolean | undefined;
  modifyGain?(q: GainQuery, ctx: QueryContext): ModifierResult;
  modifyCapacity?(q: CapacityQuery, ctx: QueryContext): ModifierResult;
  /**
   * More item picks for the party on the packing machine (Packed Toolbox
   * picked at the start; 29-core-loop.md, section 7). Asked once, before the hike.
   */
  packingPicks?(ctx: QueryContext): number;
  /** Returns a reason when this source stops the action. */
  canAct?(q: ActQuery, ctx: QueryContext): string | undefined;
  onMove?(e: MoveHookEvent, ctx: EffectContext): void;
  /**
   * Another hiker in the party moved, wherever they are: who, and the move
   * (Just Around the Next Corner, level 2). Heard by hikers still hiking or
   * checked in.
   */
  onPartyMove?(e: MoveHookEvent & { hikerId: HikerId }, ctx: EffectContext): void;
  onStartOfDay?(ctx: EffectContext): void;
  onEndOfDay?(ctx: EffectContext): void;
  onSleep?(ctx: EffectContext): void;
  onMoraleChange?(e: { delta: number; cause: string }, ctx: EffectContext): void;
  /** Changes to a scavenge before the cards are dealt: extra cards, Luck, odds. */
  modifyScavenge?(
    q: ScavengeQuery,
    ctx: QueryContext,
  ): ScavengeModifier | ScavengeModifier[] | undefined;
  /** Changes to a craft: Luck, cards, Quality and durability. */
  modifyCraft?(q: CraftQuery, ctx: QueryContext): CraftModifier | CraftModifier[] | undefined;
  /**
   * When this hiker's scavenge would lower Abundance: the chance it doesn't,
   * and how much it rises instead (Delicate, Delicate II).
   */
  keepsAbundance?(ctx: QueryContext): { chance: number; rise: number } | undefined;
  /**
   * A cost anyone in the party pays, changed by this hiker wherever they are
   * (Nose for Trouble III: a tile Duke marked costs less to move onto).
   */
  modifyPartyCost?(q: CostQuery, ctx: QueryContext): ModifierResult;
  /** This hiker crafts this type one tier higher than they could without it (the catalogues). */
  craftTierBonus?(type: ItemType, ctx: QueryContext): number;
  /** How many cards of a scavenge or crafting deal are greyed out (Fatigued). */
  tiredCards?(deal: 'scavenge' | 'craft', ctx: QueryContext): number;
  /**
   * The hiker crafted an item: the item itself (in their bag, to improve:
   * Chef, Talented, Careful Hands) and the resources it took (Savvy).
   */
  onCraft?(
    e: {
      itemId: ItemId;
      type: ItemType;
      item?: ItemInstance;
      paid?: readonly ResourceId[];
      /** It came out a tier higher than it would have without a raise (Magic Hammer). */
      raised?: true;
    },
    ctx: EffectContext,
  ): void;
  /** Someone on this hiker's tile (them included) crafted an item (Soup Socks). */
  onTileCraft?(e: { crafterId: HikerId; itemId: ItemId; type: ItemType }, ctx: EffectContext): void;
  /**
   * The hiker ate a bite of food: what, whether it's a drink, and the Appetite
   * and Energy it gave them before their max (We’ll Split It, Table Dancer;
   * 77-new-hikers-citro-tub-and-sounds.md, section 1).
   */
  onEat?(e: EatHookEvent, ctx: EffectContext): void;
  /** Stops a negative condition before it lands (a Star; the Puffer Jacket in step 4). */
  blockCondition?(id: string, ctx: EffectContext): boolean;
  /** Stops an injury before it lands (a Star; the Hardhat in step 4). */
  blockInjury?(cause: string, ctx: EffectContext): boolean;
  /** Can trade items and resources with any hiker on any tile (Walkie-Talkie). */
  tradeAnywhere?(ctx: QueryContext): boolean;
  /** Can't be hit by night events (Bear Spray). */
  nightSafe?(ctx: QueryContext): boolean;
  /** Hikers on this one's tile are this many percent less likely to be hit at night (Disco Harness). */
  nightShield?(ctx: QueryContext): number;
  /**
   * Any hiker in the party, wherever they are: how many percent less likely
   * they are to be hit tonight (Guard Dog, Chatter; 44-phase-12g.md, section
   * 13). Shields multiply.
   */
  nightShieldFor?(target: Hiker, ctx: QueryContext): number;
  /**
   * A minigame challenge some hikers failed: the ones whose take this waives
   * (Fluff Armor), doing whatever comes with using it.
   */
  waiveFailures?(
    e: { failed: readonly HikerId[]; order: readonly HikerId[]; tileId: TileId },
    ctx: EffectContext,
  ): HikerId[];
  /** Why this toggle can't be switched back on yet (Fluff Armor after it's used). */
  holdsToggleOff?(stepId: string, ctx: QueryContext): string | undefined;
  /** Skill points added to each level-up roll (Wise III). */
  levelRollBonus?(ctx: QueryContext): number;
  /** This hiker ate the last bite of a food or drink, and it's gone (Nugget Puker). */
  onFoodFinished?(e: { itemId: ItemId }, ctx: EffectContext): void;
  /** Another hiker ate something this hiker made (Nugget Puker III). */
  onMadeEaten?(e: { eaterId: HikerId; itemId: ItemId }, ctx: EffectContext): void;
  /** What this hiker made can leave their bag: be given, dropped or sold (Nugget Puker III). */
  freesMade?(ctx: QueryContext): boolean;
  /**
   * Arriving on a tile whose card would open: true makes it wait while this
   * hiker can still move on (Traveller II).
   */
  holdsArrival?(e: { tileId: TileId }, ctx: QueryContext): boolean;
  /** A shelter was just set up on this hiker's tile (Doghouse III). */
  onTileShelter?(e: { tileId: TileId }, ctx: EffectContext): void;
  /** At the start of every phase, after the last one ended (Dog Socks, Sleepy Socks). */
  onPhaseStart?(e: { phase: Phase }, ctx: EffectContext): void;
  /**
   * A minigame challenge opened on this hiker's tile with them in it. True
   * passes it for everyone without playing (Minigame Master).
   */
  onMinigameOpen?(e: { tileId: TileId }, ctx: EffectContext): boolean | undefined;
  /** Prepare slots this hiker makes free in a minigame challenge they're in (Rule Changer II). */
  freePrepareSlots?(
    ctx: QueryContext,
    /** Dec 5 (Speed Racer III): the game, and the hikers in it. */
    e?: { game?: string; hikerIds: readonly HikerId[] },
  ): number | undefined;
  /** The hiker took a scavenge card (the first, with a Sack) (Jeans, Pajamas). */
  onScavenge?(e: { tileId: TileId }, ctx: EffectContext): void;
  /** Someone on this hiker's tile (them included) ate a bite (Soup Socks). */
  onTileEat?(e: TileEatEvent, ctx: EffectContext): void;
  /** Moving costs Energy instead of Appetite when Appetite is lower (Trail Shoes). */
  moveWithEnergy?(ctx: QueryContext): boolean;
  /** Move All with this many others: they keep their action (Lifted Boots). */
  broughtKeepAction?(count: number, ctx: QueryContext): boolean;

  // ── Trail traits (Phase 10a) ──
  /** Being brought along by someone's Move All keeps this hiker's action (Follower; Red Pack II: by whom). */
  keepsActionWhenBrought?(ctx: QueryContext, e: { leaderId: HikerId }): boolean;
  /**
   * This hiker can cross to a tile beside theirs with no line, by the Move
   * action or their Move All: the extra Appetite each crosser pays
   * (Trespasser, Trespasser III; 42-phase-12e.md, section 15).
   */
  crossesOffTrail?(via: 'move' | 'moveAll', ctx: QueryContext): number | undefined;
  /**
   * This hiker's Move All can go this many lines at once, so often (Sleigh
   * Puller IV's SLEIGH RIDE; 85, section 5.1). `key` counts its uses.
   */
  movesAllFar?(ctx: QueryContext): FarMoveAll | undefined;
  /** Moving alone onto a tile with a challenge: true when it doesn't set it off (Trespasser II). */
  slipsPast?(e: { tileId: TileId }, ctx: EffectContext): boolean;
  /** Each hiker this one brings onto a challenge has this chance not to face it (Alpha Dog II). */
  bringsPast?(ctx: QueryContext): number | undefined;
  /** This hiker revealed a challenge on a tile, however they did (Prepper II). */
  onRevealChallenge?(e: { tileId: TileId }, ctx: EffectContext): void;
  /** A move to this tile that doesn't use the action (Fast, Stalker). */
  freeMove?(
    q: { fromTileId: TileId; toTileId: TileId },
    ctx: QueryContext,
  ): TraitFreeMove | undefined;
  /** A cost about to be paid: true waives its Appetite (Never Hungry's chance). */
  waiveAppetite?(e: { cause: string }, ctx: EffectContext): boolean;
  /**
   * How many tiles away this hiker can hand things over (Manager: items, 1
   * tile; Carrier Pigeon: sending anything, anywhere; Express Delivery:
   * Presents first, then items, then resources).
   */
  giveReach?(q: { what: GiveKind; role: 'sender' | 'receiver' }, ctx: QueryContext): number;
  /** The tag on a frame this reaches while something is dragged (Express Delivery's EXPRESS). */
  giveTag?: string;
  /** The nodes of every tile next to this hiker's are shown (Scout). */
  revealsAdjacent?(ctx: QueryContext): boolean;
  /** A new biome began (a new section of the trail, and the first) (Prepared, Tactical). */
  onBiomeStart?(ctx: EffectContext): void;
  /** No card triggers for this hiker now (Trespasser's day). */
  skipsChallenges?(ctx: QueryContext): boolean;
  /** Doesn't set off a challenge already revealed, by anyone (Prepper): it stays for the others. */
  skipsRevealed?(ctx: QueryContext): boolean;
  /** Tools in this hiker's pack have 1 more use, lost if the tool leaves it (The Proper Way). */
  extraToolUse?(ctx: QueryContext): boolean;
  /**
   * Resources this hiker can use in place of others when crafting a type
   * (Garbage Connoisseur), and the Appetite each one swapped in adds to
   * every bite of food made with it.
   */
  recipeSubs?(type: ItemType, ctx: QueryContext): RecipeSubs | undefined;
  /** Keeping watch also guards tiles this many lines away (Lookout). */
  watchReach?(ctx: QueryContext): number;
  /** Move All can also bring hikers this many tiles away (Sherpa). */
  bringReach?(ctx: QueryContext): number;
  /** Moving the group costs this much Energy instead of the mover's Appetite (Puller). */
  pullsGroup?(ctx: QueryContext): number | { energy: number; everyone: true } | undefined;
  /** Has the positive conditions of everyone on the tile (Susceptible). */
  borrowsPositive?(ctx: QueryContext): boolean;
  /** Everyone on the tile has this hiker's positive conditions (Transparent). */
  lendsPositive?(ctx: QueryContext): boolean;

  // ── Utility traits (Phase 10a) ──
  /** After the hiker took a scavenge card: the node it came from, if any (Pockets, Generous). */
  onScavenged?(e: { tileId: TileId; node?: NodeType }, ctx: EffectContext): void;
  /** Someone else on this hiker's tile took a scavenge card (Dog Mom). */
  onTileScavenged?(
    e: { scavengerId: HikerId; tileId: TileId; node?: NodeType },
    ctx: EffectContext,
  ): void;
  /** The hiker used a tool (German Efficiency); `last`: it was the tool's last use (Recycler). */
  onToolUse?(e: { itemId: ItemId; last?: boolean }, ctx: EffectContext): void;
  /** A night without sleep costs this stat instead of Energy (Nocturnal: Appetite). */
  noSleepStat?(ctx: QueryContext): StatName | undefined;
  /** Can Sleep in the Morning or Afternoon too (Day Napper). */
  sleepsByDay?(ctx: QueryContext): boolean;
  /** Crafts this type at this tier (Artisan: 2, Master: 3). */
  craftTier?(type: ItemType, ctx: QueryContext): number | undefined;
  /**
   * The highest Quality this hiker crafts items of this type and tier at
   * (37-item-tiers.md, section 3: "Quality 2 or less"). Applied last.
   */
  craftQualityLimit?(q: { type: ItemType; tier: number }, ctx: QueryContext): number | undefined;
  /** One random item at each shop is free (Thrifty). */
  freeShopItem?(ctx: QueryContext): boolean;
  // ── Morale traits (Phase 10a) ──
  /** The hiker did something (Action, Traveler, Conservationist, Simple Pleasures). */
  onAction?(e: ActionHookEvent, ctx: EffectContext): void;
  /**
   * A challenge on this hiker's tile was passed or failed, by these hikers
   * (one section: a hiker, or the whole party) (Thrill-Seeker, Soccer Mom).
   */
  onChallengeResult?(e: ChallengeResultEvent, ctx: EffectContext): void;
  /**
   * A stat change for someone on this hiker's tile, this hiker included (Show
   * Girl: Humans here get +1 from every Morale gain).
   */
  modifyTileStatChange?(
    q: StatChangeQuery & { target: Hiker },
    ctx: QueryContext,
  ): StatChangeModifier | undefined;
  /** A hiker on this hiker's tile levelled up (Proud Mentor). Fired from Phase 10a step 6. */
  onTileLevelUp?(e: { hikerId: HikerId }, ctx: EffectContext): void;
  /** This hiker took a level-up (MBA). */
  onLevelUp?(e: { level: number }, ctx: EffectContext): void;
  /**
   * For trait warnings: does the trait's condition hold right now (Focused:
   * alone)? The same check its effect uses. Leave it out for a trait that's
   * always working.
   */
  workingNow?(ctx: QueryContext): boolean;
  // ── XP (Phase 10a step 6; src/engine/xp.ts) ──
  /** Extra XP for this kind of gain, before anything else (Postcard, Textbook). */
  xpForSource?(q: XpQuery, ctx: QueryContext): number;
  /** Each time this hiker gains XP: more of it (Thinking Cap, Linguist). */
  modifyXp?(q: XpQuery, ctx: QueryContext): XpModifier | undefined;
  /** Each time someone else on this hiker's tile gains XP: more of it (Mentor; Trainer for Pets). */
  modifyTileXp?(q: XpQuery, target: Hiker, ctx: QueryContext): XpModifier | undefined;
  /** This hiker gained XP (Wise passes some on). */
  onXpGained?(e: { xp: number; source: XpSource }, ctx: EffectContext): void;
  /** Someone else on this hiker's tile gained XP (VR Headset). */
  onTileXpGained?(e: { hikerId: HikerId; xp: number }, ctx: EffectContext): void;

  // ── Families, Plush, Duos and special traits (Phase 10a step 5) ──
  /** Changes someone else's scavenge on this hiker's tile (Dog Whisperer, Lucky Charm). */
  modifyTileScavenge?(
    q: ScavengeQuery,
    target: Hiker,
    ctx: QueryContext,
  ): ScavengeModifier | undefined;
  /** Changes someone else's craft on this hiker's tile (Lucky Charm). */
  modifyTileCraft?(q: CraftQuery, target: Hiker, ctx: QueryContext): CraftModifier | undefined;
  /** Changes any hiker's scavenge, wherever they are, this hiker included (Doghouse II). */
  modifyPartyScavenge?(
    q: ScavengeQuery,
    target: Hiker,
    ctx: QueryContext,
  ): ScavengeModifier | undefined;
  /** Changes any hiker's craft, wherever they are, this hiker included (Doghouse II). */
  modifyPartyCraft?(q: CraftQuery, target: Hiker, ctx: QueryContext): CraftModifier | undefined;
  /** More for one of this hiker's abilities (Tag Team: Fetch takes items, from farther). */
  abilityBoost?(
    abilityId: string,
    ctx: QueryContext,
  ): { reach?: number; items?: boolean } | undefined;
  /** Night events that take food or resources skip hikers on this tile (Mouser). */
  guardsSupplies?(ctx: QueryContext): boolean;
  /** Changes a gain for someone else on this hiker's tile (Snores: their sleep). */
  modifyTileGain?(q: GainQuery, ctx: QueryContext): ModifierResult;
  /** Someone slept on this hiker's tile (Cuddle Buddy). */
  onTileSleep?(e: { sleeperId: HikerId }, ctx: EffectContext): void;
  /** Stops a condition reaching someone on this hiker's tile (Cuddle Buddy: Nightmares). */
  blockTileCondition?(id: string, target: Hiker, ctx: QueryContext): boolean;
  /** Can move by themselves (a Plush, normally carried: Shifty, Night Shifty). */
  movesAlone?(ctx: QueryContext): boolean;
  /**
   * This hiker leads a Move All: a chance that one hiker's part of it costs
   * no Appetite (Just Around the Next Corner). Asked once for each hiker in the group.
   */
  waiveForGroup?(e: { payerId: HikerId }, ctx: EffectContext): boolean;
  /**
   * The hiker leading a Move All, for each hiker they bring: a chance that
   * hiker costs no Appetite, and maybe keeps their action (Leash Puller II
   * and III, off). Rolls now.
   */
  broughtWaive?(
    /** `count`: how many the leader brings this time (Best Friend II). */
    e: { hikerId: HikerId; count: number },
    ctx: EffectContext,
  ): { appetite?: true; keepAction?: true } | undefined;
  /** This hiker, brought along by a Move All: a chance it costs them no Appetite (Experienced Traveler II). Rolls now. */
  waiveWhenBrought?(ctx: EffectContext): boolean;
  /** Move All can bring hikers who've already acted (Tank Butt). */
  bringsActed?(ctx: QueryContext): boolean;
  /** A challenge on this hiker's tile costs this much less of each thing it asks (Easy Mode). */
  easesChallenges?(ctx: QueryContext): number;
  /** Leading the group onto a challenge, this hiker takes its harm instead of the others (Alpha Dog). */
  takesGroupHarm?(ctx: QueryContext): boolean;
  /** The hiker put on clothes (Stylish). */
  onEquip?(e: { item: ItemInstance }, ctx: EffectContext): void;
  /** The hiker gave something to someone this many lines away (Gracie's day). */
  onGive?(e: { toId: HikerId; distance: number }, ctx: EffectContext): void;
  /**
   * The hiker Sits by the Fire (Singer, Storyteller, Comedian, Chatty).
   * TODO(wyatt): Sit by the Fire is still held, so nothing calls this in play yet.
   */
  onSitByFire?(ctx: EffectContext): void;
  /** Gains the fire's Morale even with nobody else sitting there (Substitute Friend). */
  fireCompany?(ctx: QueryContext): boolean;
  /** Also counts as sitting by the fire on tiles this many steps away (Scarlet's Fireside). */
  fireReach?(ctx: QueryContext): number;
  /** When this hiker gains Morale by the fire, everyone on their tile gains it too (Fireside level 2). */
  fireShare?(ctx: QueryContext): boolean;
  /** Sitting by the fire doesn't use this hiker's action (Fire Keeper). */
  sitsByFireFree?(ctx: QueryContext): boolean;
  /** The whole party's XP (Rain Lover II level 3): asked of every hiker for each gain. */
  modifyPartyXp?(q: XpQuery, target: Hiker, ctx: QueryContext): XpModifier | undefined;
  /** Eats this many bites at once (Food Fiend: 2). */
  eatsBites?(ctx: QueryContext): number;
  /** More Appetite from a food's last bite (Food Fiend level 3). */
  lastBiteBonus?(ctx: QueryContext): number;
  /** More Appetite each time this hiker eats (Food Fiend), or eats this food (Feaster II). */
  eatBonus?(ctx: QueryContext, item?: ItemInstance): number;
  /** Energy from sleeping in the day, with or without a shelter (Day Napper). */
  dayNapEnergy?(ctx: QueryContext): number;
  /** More Morale for each hiker who gains it by the fire here (Fire Kindling's boost). */
  fireMoraleBonus?(ctx: QueryContext): number;
  /** Someone else on this hiker's tile Sits by the Fire (Bah Humbug). Waits on the action too. */
  onTileSitByFire?(e: { sitterId: HikerId }, ctx: EffectContext): void;

  // ── Holiday hikers (Nov 20 update; src/engine/items/presents.ts) ──
  /** A Skill Trails step that gives something gives it when learned (Family Cookbook, Packed Toolbox). */
  onLearn?(ctx: EffectContext, how: { start: boolean }): void;
  // Presents and the four's trees: 85-holiday-hikers-skill-trails.md.
  /** The Presents this hiker's steps teach them to make (Red Present and the rest). */
  presentRecipes?(ctx: QueryContext): readonly PresentRecipe[] | undefined;
  /**
   * How this hiker opens a Present: for less Energy, with more flips, keeping
   * more cards (Present Peeker), at a better Quality (Slop Lover), or not at
   * all (the Grinch, a Black one).
   */
  opensPresent?(q: { present: PresentInside }, ctx: QueryContext): PresentOpening | undefined;
  /** This hiker opened a Present: what it was when it was made. */
  onPresentOpened?(e: { present: PresentInside }, ctx: EffectContext): void;
  /** Why this hiker won't give or trade this item to other hikers (Two Sizes Too Small). */
  keepsItems?(item: ItemInstance, ctx: QueryContext): string | undefined;
  /** The bite this hiker is eating isn't used up (Feaster IV's chance). Rolls now. */
  keepsBite?(e: { item: ItemInstance }, ctx: EffectContext): boolean;
  /** Anyone in the party: this eater gets no bad condition from an Advent Chocolate (Advent Calendar III). */
  sparesBadChocolate?(eater: Hiker, ctx: QueryContext): boolean;
  /** The Luck this hiker's Morale gives them, in place of the usual (Rotten). */
  bendsMoraleLuck?(morale: number, ctx: QueryContext): number;
  /**
   * What a Stinky hiker gives each other hiker on their tile at the end of a
   * phase, in place of taking 1 Morale; they gain nothing from them then
   * (Pheromones, on).
   */
  sweetensStink?(ctx: QueryContext): { morale: number; energy: number } | undefined;

  // ── Dec 5 hikers, group A (48-hikers-games-and-gallery.md, section 4) ──
  /** A cost about to be paid: true waives its Energy (Boss Mode II, off: a chance scavenging is free). */
  waiveEnergy?(e: { cause: string }, ctx: EffectContext): boolean;
  /**
   * Challenges and night events can't take from this hiker's pack: items and
   * resources ('take'), or bites, uses and durability too ('wear') (Carrier Dog III).
   */
  guardsPack?(what: 'take' | 'wear', ctx: QueryContext): boolean;
  // ── Dec 5 hikers, group C (48-hikers-games-and-gallery.md, section 4) ──
  /**
   * What night events can't do to this hiker, wherever they are (Coco's
   * Mouser: the step checks its own reach). Asked of every active hiker.
   */
  guardsNight?(target: Hiker, ctx: QueryContext): readonly NightGuard[] | undefined;
  /** This hiker's guard stopped a night event reaching a hiker (Mouser IV). */
  onNightGuard?(e: { targetId: HikerId }, ctx: EffectContext): void;
  /** A night without sleep costs this hiker nothing this time (Nocturnal II's chance). Rolls now. */
  skipsNoSleep?(ctx: EffectContext): boolean;
  // ── Dec 5 hikers, group B (48-hikers-games-and-gallery.md, section 4) ──
  /**
   * Dec 5 (Speed Racer): how much faster a hiker in a Dodge challenge moves
   * (0.2: a fifth faster). `with`: this hiker is in the challenge too.
   */
  dodgeSpeed?(e: { target: Hiker; with: boolean }, ctx: QueryContext): number | undefined;
  /** Dec 5 (Truffle Food): recipes this hiker's steps teach. */
  stepRecipes?(ctx: QueryContext): readonly StepRecipe[] | undefined;
  // ── Dec 6 (52-gallery-dodge-biome-games-and-muffin.md, section 8) ──
  /**
   * A gain to this stat goes to another stat instead, 1 for 1, up to that
   * stat's maximum (Catsumer: Appetite as Energy). Losses aren't changed.
   */
  gainsAs?(stat: StatName, ctx: QueryContext): StatName | undefined;
  // ── Dec 7, part 3 (55-medium-fixes-caps-and-the-shop.md, Part C) ──
  /**
   * Any hiker in the party, wherever they are: what their chance of a night
   * event tonight is multiplied by (Troublemaker: ×0.5 alone, ×1.1 next to
   * him). Asked of every active hiker; the answers multiply.
   */
  nightChanceFor?(target: Hiker, ctx: QueryContext): number | undefined;
  /** Someone else on this hiker's tile did something (Always Awake II). */
  onTileAction?(e: ActionHookEvent & { hikerId: HikerId }, ctx: EffectContext): void;
  /**
   * The Move action reaches tiles this many lines away (Shifty II). The tiles
   * on the way aren't visited, and the move costs the first line's crossing.
   */
  moveReach?(ctx: QueryContext): number;
  /**
   * A challenge this hiker faced just ended: true keeps its card on the tile,
   * face up, for whoever comes next (Shifty: one he faced alone); false makes
   * sure it goes (Hidden, level 2). Asked of each hiker who faced it.
   */
  keepsChallenge?(
    e: { tileId: TileId; hikerIds: readonly HikerId[]; passedIds: readonly HikerId[] },
    ctx: QueryContext,
  ): boolean | undefined;
  /**
   * This hiker sits out every challenge (not an opportunity) that opens with
   * them in it: the line that says so ("Pepper is hiding. He sits this one
   * out."). Alone, the card stays on the tile, face up, for whoever comes
   * next (Hidden).
   */
  hidesFrom?(ctx: QueryContext): string | undefined;
  /** A learned step was pressed again for its next level (Golden Crafter rolls another type). */
  onRaise?(ctx: EffectContext, e: { level: number }): void;
  /** Why this step can't be learned, or raised a level, right now (Golden Crafter: no type left). */
  learnBlock?(ctx: QueryContext): string | undefined;
  /**
   * Anyone in the party, wherever they are: a free move this hiker gives
   * `target` (Super Trooper, level 3: every hiker has it). Counted on the
   * target, as their own free move is.
   */
  partyFreeMove?(
    q: { fromTileId: TileId; toTileId: TileId },
    target: Hiker,
    ctx: QueryContext,
  ): TraitFreeMove | undefined;
  /**
   * A Move All is about to happen (asked of everyone in the party): the
   * hikers in it whose turn it doesn't use (Super Trooper: across a paved
   * line). The hook counts its own uses.
   */
  moveAllTurns?(
    e: { line: Line; group: readonly HikerId[]; leaderId: HikerId },
    ctx: EffectContext,
  ): readonly HikerId[] | undefined;
  /** The player switched this toggle step on (Academic Weapon pays and inspires). */
  onSwitchOn?(ctx: EffectContext): void;
  /** Resources this hiker gained didn't all fit: how many were left behind, this once (Surplus Seller). */
  onNoRoom?(e: { count: number }, ctx: EffectContext): void;
  /** This hiker dropped an item from their bag (Long Distance Logistics). */
  onDrop?(e: { item: ItemInstance }, ctx: EffectContext): void;
  /** Anyone else in the party did something, wherever they are (Dictator: its order is used up). */
  onPartyAction?(e: ActionHookEvent & { hikerId: HikerId }, ctx: EffectContext): void;

  // ── Dec 9 (58-hikers-unlocks-and-crafters.md, sections 1 to 4) ──
  /**
   * Hikers beat a challenge (passed a minigame challenge, paid a cost card,
   * met a Trial; not opportunities): everyone in the party hears of it,
   * wherever they are (Soccer Player, Soccer President).
   */
  onChallengeBeaten?(e: ChallengeBeatenEvent, ctx: EffectContext): void;
  /** Landing on a challenge, this hiker's chance to sit it out, rolled each landing (Tiny). */
  sitOutChance?(ctx: QueryContext): number;
  /** This hiker can be brought in a Move All after using their action (Short II). */
  broughtActed?(ctx: QueryContext): boolean;
  /**
   * Something this hiker made is being eaten, by anyone: values in place of
   * the food's own, and stats on each bite (Wine Tasting II).
   */
  eatMade?(q: { itemId: ItemId; eater: Hiker }, ctx: QueryContext): MadeEat | undefined;
  /** Caps added when something this hiker made is sold, whoever sells it (Wine Tasting III). */
  madeSells?(q: { itemId: ItemId }, ctx: QueryContext): number;
  /** Crafts this blueprint whatever their craft tier (Wine Tasting: Mitchell's Wine). */
  blueprintAnyTier?(itemId: ItemId, ctx: QueryContext): boolean;
  /**
   * Binoculars this hiker uses show this many challenges, whatever their
   * Quality (Beautiful View; 77, section 2.1); the fewest counts.
   */
  guessOptions?(itemId: ItemId, ctx: QueryContext): number | undefined;
  /** A blueprint's recipe drops this many of its last spaces, never below 1 (Follows the Instructions II). */
  blueprintDrops?(itemId: ItemId, ctx: QueryContext): number;
  /** While this hiker is at a merchant: free NEW STOCK or ↻ there (Knows a Guy). */
  freeShopRefreshes?(ctx: QueryContext): number;
  /**
   * A hiker failed a challenge this hiker led them onto by Move All (this
   * hiker too): what the fail leaves out (No One Left Behind).
   */
  easesFail?(e: { hikerId: HikerId }, ctx: QueryContext): FailEase | undefined;
}

/**
 * What a Present's recipe takes (85-holiday-hikers-skill-trails.md, sections
 * 3 and 4.3): resources of one node (Red), the same one or pairs (Yellow), all
 * different ones (Purple), or a Present and a few resources (Green).
 */
export type PresentCost =
  | { kind: 'oneNode'; n: number }
  | { kind: 'same'; n: number; groups: number }
  | { kind: 'different'; n: number }
  /** `less`: this many fewer resources than the type's usual cost. */
  | { kind: 'green'; less: number };

/** A Present a step teaches: its recipe, and what its Quality does. */
export interface PresentRecipe {
  /** The step's name, for the crafting window. */
  source: string;
  color: Exclude<PresentColor, 'black'>;
  /** Null: the tier of the Present it's made from (Green). */
  tier: PresentTier | null;
  cost: PresentCost;
  /** Added to the rolled Quality, before the limit. */
  quality: number;
  /** The highest Quality it's made at, applied last. */
  limit: number;
  /** Always this Quality (Yellow). */
  fixedQuality?: 5;
  /** Green: the Quality it loses from the Present it's made from. */
  drop?: number;
  /** What the maker's steps put in it, for whoever opens it. */
  kept?: PresentKept;
}

/** How a hiker's steps change opening a Present. */
export interface PresentOpening {
  /** It costs this much Energy at most. */
  energy?: number;
  /** More flips in its deal, and more cards kept from it. */
  flips?: number;
  keeps?: number;
  /** What's inside is this Quality instead. */
  quality?: PresentInside['quality'];
  /** Why they can't open it. */
  blocked?: string;
}

/** Hikers beat a challenge of this tier (I to V) on this tile (Soccer Player). */
export interface ChallengeBeatenEvent {
  hikerIds: readonly HikerId[];
  tier: number;
  tileId: TileId;
}

/** A maker's say in how what they made is eaten (Wine Tasting II). */
export interface MadeEat {
  source: string;
  /** In place of the food's own values at its Quality ("good": its Lucky chance out of 100). */
  values?: Readonly<Record<string, number>>;
  /** Added on every bite. */
  stats?: Partial<Record<StatName, number>>;
}

/** What a failed challenge leaves out (No One Left Behind). */
export interface FailEase {
  source: string;
  /** Not sent back (the card's move). */
  stays?: true;
  /** Each of these losses is this much smaller, never below 0. */
  less?: { energy?: number; appetite?: number; resources?: number };
  /** This share of the pass's XP all the same (½, or 1). */
  xpShare?: number;
}

/**
 * What a night event does that a guard can stop (Mouser), or `everything`:
 * no night event can happen to the hiker at all (Restless).
 */
export type NightGuard = 'resources' | 'items' | 'injuries' | 'conditions' | 'everything';

/**
 * Someone ate (onTileEat). Dec 6 (Food Finished): each bite eaten this time,
 * in order (2 with Food Fiend): the food's first bite, its last (the food is
 * gone after it), and the Appetite the food gave for it, with what's recorded
 * on its card but before the eater's own sources.
 */
export interface EatHookEvent {
  itemId: ItemId;
  /** The food itself, before this bite is taken off it (Feaster IV raises its Quality). */
  item: ItemInstance;
  drink?: boolean;
  gave?: { appetite: number; energy: number };
}

export interface TileEatEvent {
  eaterId: HikerId;
  itemId: ItemId;
  bites?: readonly { first: boolean; last: boolean; appetite: number }[];
}

/**
 * A recipe a step teaches (Nosework Ellie's Truffle Food): a type's deal, like
 * the general recipe, at its own tier whatever the crafter's, paid with its
 * own resources, and this much more Quality.
 */
export interface StepRecipe {
  id: string;
  name: string;
  type: Exclude<ItemType, 'present'>;
  tier: number;
  recipe: Recipe;
  quality: number;
  /**
   * It makes this exact item, with no deal (Mindy's First Aid; 55, section
   * 28). It isn't a blueprint: crafting it doesn't teach the item's.
   */
  itemId?: ItemId;
}

/**
 * A challenge passed or failed by these hikers. `passedIds`: the ones who
 * passed, when they differ (a minigame); without it, all or none did.
 */
export interface ChallengeResultEvent {
  passed: boolean;
  hikerIds: readonly HikerId[];
  passedIds?: readonly HikerId[];
}

/** A trait's move that doesn't use the action, and what it does to the cost. */
export interface TraitFreeMove {
  /** The wheel's tag for it, in place of FREE MOVE (Sleigh Puller III's MOVE AGAIN). */
  label?: string;
  /** The tally key that counts its uses, and how often they come back. */
  key: string;
  per: 'phase' | 'day';
  /** Appetite off the move ('all' makes it free). */
  discount?: number | 'all';
  /** Extra Appetite the move costs (Fast). */
  extra?: number;
  /** Never used up: every move it fits is free (Never Alone). */
  unlimited?: true;
  /** How many it gives each `per` (1 when left out; Super Trooper: 3 a phase). */
  uses?: number;
  /** It's to a hiker, not a tile: a move planned online goes to where they are by then (Stalker). */
  follows?: true;
}

/** A Move All that goes farther than one line (SLEIGH RIDE): how far, and how often. */
export interface FarMoveAll {
  key: string;
  per: 'day' | 'biome';
  reach: number;
}

export type EventHookName = 'onStartOfDay' | 'onEndOfDay' | 'onSleep';

export interface AbilityChoice {
  id: string;
  label: string;
  /** Shown greyed, with why (LAH!: "Kai hasn't had their turn yet."). */
  reason?: string;
}

/** An active trait: a button in the hiker's Abilities panel. Using one is a free action. */
export interface AbilityDef {
  id: string;
  label: string;
  limit: { per: 'day' | 'phase' | 'biome'; uses: number };
  /**
   * Its limit now, when a level or another step changes it (Teleport: once a
   * phase at level 3). `limit` when left out.
   */
  limitFor?(ctx: QueryContext): AbilityDef['limit'];
  choices?: readonly AbilityChoice[];
  /** Choices that depend on the moment (Supportive: who to help, and with what). */
  choicesFor?(ctx: QueryContext): AbilityChoice[];
  /** Used in the scavenge window to reroll a card (Gambler), not from the Abilities panel. */
  scavengeReroll?: true;
  /** Uses the hiker's action, like crafting (Fur Trade). */
  usesAction?: true;
  /** Uses the action only now and then: at a step's lower levels (Psychologist II). */
  usesActionNow?(ctx: QueryContext): boolean;
  /** Its choices are tiles: they can be picked on the map too (Rule Changer). */
  tileChoices?: true;
  /**
   * After the choice, the player picks one of these (Rule Changer's higher
   * levels): the choice is sent as `choice|option`. None: nothing to pick.
   */
  optionsFor?(ctx: QueryContext, choice: string): AbilityChoice[];
  validate?(ctx: QueryContext, choice: string | undefined): string | undefined;
  /**
   * Why it can't be used at all right now, shown greyed in the Abilities
   * panel (Insider Trading: "You know everything the next station wants.").
   */
  unavailable?(ctx: QueryContext): string | undefined;
  apply(ctx: EffectContext, choice: string | undefined): void;
}

/**
 * normal: offered to anyone whose classes fit; family: only some families
 * can have it; special and unique: only the characters they belong to.
 */
export type TraitKind = 'normal' | 'family' | 'special' | 'unique';

/** What a trait's setting holds: a node, two nodes, one action or two actions. */
export type TraitSettingKind = 'node' | 'nodes' | 'action' | 'actions';

export interface TraitDef {
  id: string;
  name: string;
  type: TraitType;
  /** Trail and Utility traits have a tier; Morale, special and unique traits don't. */
  tier: 1 | 2 | 3 | 4 | null;
  /** The wording from the design doc, without its [brackets]. */
  text: string;
  hooks?: Hooks;
  /** A usable trait: a button in the Abilities panel. Every other trait is always on. */
  ability?: AbilityDef;
  placeholder?: boolean;
  /**
   * Its icon file in public/assets/traits/, when it isn't the name in
   * lowercase with dashes: a shared file (Human Food uses `glutton`) or a
   * different one (the Morale Thrill-Seeker uses `thrill-seeker-morale`).
   */
  icon?: string;
  /** Normal unless it says otherwise. */
  kind?: TraitKind;
  /** Family traits and family versions: the families that can have it. */
  who?: readonly Family[];
  /** Special and unique traits: the characters it belongs to (07-characters.md). */
  owners?: readonly string[];
  /**
   * One effect under family names (Puller and Leash Puller): the group they
   * share. A hiker is only offered the version for their family.
   */
  group?: string;
  /** What's set for this trait on the hiker (Finder's node, Location's two nodes). */
  setting?: TraitSettingKind;
  /** Hooks that read the setting. */
  hooksWith?(setting: TraitSetting): Hooks;
  /** The name with its setting ("River Finder"). */
  nameWith?(setting: TraitSetting): string;
  /** What it does, with its setting filled in. */
  textWith?(setting: TraitSetting): string;
  /**
   * Changes each morning: into another trait (Quirky, Zany), a node
   * (Nosework) or a condition (Moody). Today's pick is kept on the slot.
   */
  daily?: 'trait' | 'node' | 'condition';
  /** A daily trait that becomes another trait: the tiers it draws from (Quirky: Tier I). */
  dailyTiers?: readonly (1 | 2 | 3)[];
  /**
   * A Duo's Tag Team trait: only their Tag Team slot holds it. Whose days are
   * odd and whose are even.
   */
  tagTeam?: readonly [odd: string, even: string];
  /** A rule the game doesn't have yet, that this trait needs (Sit by the Fire). */
  waitsOn?: string;
  /** A Skill Trails trait (Phase 10.7): its tree's area. Brain Fog reads it. */
  area?: ClassArea;
  /** A toggle (Leash Puller): its hooks when on and when off. Every toggle starts on. */
  toggle?: { on: Hooks; off: Hooks };
}

/** A slot's trait as it works today: a daily trait as today's pick, with its setting. */
export interface WorkingTrait {
  def: TraitDef;
  /** The trait whose rules run: today's trait for Quirky and Zany, else `def`. */
  runs: TraitDef;
  setting: TraitSetting;
  name: string;
  /** What it does, with its setting filled in (today's trait's text for Quirky and Zany). */
  text: string;
}

/** What the trait in this slot is and does today, or nothing for an empty or unknown slot. */
export function workingTrait(state: GameState, slot: TraitSlot): WorkingTrait | undefined {
  const def = slot.traitId ? TRAITS[slot.traitId] : undefined;
  if (!def) return undefined;
  const today = slot.daily?.day === state.day ? slot.daily.pick : undefined;
  if (def.daily === 'trait') {
    const runs = today ? TRAITS[today] : undefined;
    return runs
      ? {
          def,
          runs,
          setting: slot.setting ?? {},
          name: `${def.name} (${runs.name})`,
          text: `Today: ${runs.text}`,
        }
      : { def, runs: def, setting: {}, name: def.name, text: def.text };
  }
  const setting = def.daily === 'node' && today ? { x: today } : (slot.setting ?? {});
  // A Duo's Tag Team says whose day it is.
  if (def.tagTeam) {
    const side = tagTeamSide(state.day, def.tagTeam);
    return { def, runs: def, setting, name: def.name, text: `${side}’s day today. ${def.text}` };
  }
  return {
    def,
    runs: def,
    setting,
    name: def.nameWith?.(setting) ?? def.name,
    text: def.textWith?.(setting) ?? def.text,
  };
}

/** A trait's hooks with its setting. */
export function traitHooks(def: TraitDef, setting: TraitSetting): Hooks {
  return def.hooksWith ? { ...def.hooks, ...def.hooksWith(setting) } : (def.hooks ?? {});
}

/** `present` (Nov 20, holiday hikers): only Grammy Clause wraps them, and they're never in a random pool. */
export type ItemType = 'tool' | 'clothes' | 'food' | 'shelter' | 'trinket' | 'present';

/**
 * What using an item does: to its target, the tile, or the map. A use that
 * would do nothing is refused (src/engine/actions/useItem.ts).
 */
export interface ItemUse {
  /** Cures this many injuries (waking a passed-out hiker who drops below the limit). */
  injuries?: number;
  /** Cures these conditions if the target has them (Bandages: Bleeding). */
  cures?: readonly string[];
  /** Cures one negative condition the player picks (Bandaid). TODO(wyatt): the player picks. */
  pickCondition?: true;
  /** Cures every negative condition (Medkit, Ointment). */
  allNegative?: true;
  /** Then gives this condition; a target who has it already can't use another. */
  gives?: { id: string; duration: QualityValues | number; unit: 'days' | 'phases' };
  /**
   * Who it's for: the user ('self'), a hiker on the tile they pick ('hiker',
   * the default), or every hiker on the tile ('tile').
   */
  target?: 'self' | 'hiker' | 'tile';
  /** Morale gained, from a value at the item's Quality (Stuffed Animal, Ukulele). */
  morale?: string;
  /** Fills a stat the player picks to its maximum. */
  fillStat?: true;
  /** Raises a stat the player picks to this value at its Quality, if it's lower (Survival Kit). */
  raiseStat?: string;
  /** Gives this condition too, without blocking a target who has it (Karaoke Machine: Motivated). */
  adds?: { id: string; n: number; unit: 'days' | 'phases' };
  /** And this one, from this Quality up (Pinteresting: Lucky at Quality 4 or more). */
  addsFrom?: { id: string; n: number; unit: 'days' | 'phases'; quality: number };
  /** Every challenge and opportunity in the biome shows on the map for this phase (Goggle Maps). */
  showCards?: true;
  /** The hiker gets another turn this phase, once they've had one (Facetome). */
  anotherTurn?: true;
  /**
   * Random items arrive in the target's bag, as far as there's room (Amazin',
   * Uber Treats): how many (a value), of one type or any, and the lowest tier
   * and Quality. Their tier and Quality are rolled by the app's Quality
   * (BALANCE.items.phoneApps).
   */
  delivery?: { items: string; type?: ItemType; minTier?: number; minQuality?: number };
  /** Luck when scavenging on this tile for the rest of this phase, a value (Industrial Fertilizer). */
  tileLuck?: string;
  /** Changes the weather to one the player picks, and starts the cycle over (Weather App). */
  weather?: true;
  /** Skill points for the party, rolled from lo to hi (Book for Dummies, YouTube Tutorial). */
  skillPoints?: { lo: number; hi: number };
  /** Resets the target's Skill Trails and refunds their points (Mysterious Pen). */
  resetTrails?: true;
  /** Evens out each stat across every hiker on the tile, rounded down (Liberal Policy). */
  averageStats?: true;
  /** Clothes gain durability: one item the player picks, or every item worn. */
  repair?: { value: string; which: 'one' | 'worn' };
  /** The biome's Abundance rises by this value (Fertilizer). */
  abundance?: { value: string };
  /** Adds a node the player picks to the tile (Planter). */
  addNode?: true;
  /** Gives random resources from a node, any, or (ofPack) the node the Resource Pack rolled. */
  resources?: { value: string; node?: NodeType; ofPack?: true };
  /** Keeps watch over this tile and the ones next to it tonight (Camping Lamp). */
  lampTonight?: true;
  /** For good: every caps gain is bigger (Wallet: BALANCE.items.walletCaps). */
  capsBonus?: true;
  /** For good: the target's maximum of this stat goes up (the Serums: BALANCE.items.serumMax). */
  maxStat?: StatName;
  /** XP: a rolled share of what the next level takes (Diploma, Associate's Degree). */
  levelXp?: { min: number; max: number };
  /** A random Trail or Utility trait, into an empty slot that fits (Cherished Photo). */
  randomTrait?: true;
  /** Copies a trait the player picks from another hiker, into an empty slot that fits (Family Photo). */
  copyTrait?: true;
  /** One of the target's traits, picked, becomes 1 of 3 of its type and tier (Old Photo). */
  swapTrait?: true;
  /** A new slot, of one of these types the player picks (Instruction Manual). */
  addSlot?: readonly SlotType[];
  /**
   * A map tool (src/engine/items/scout.ts): what it does, and the tile the
   * player picks on the map as `choice` (adjacent along a line, beside it on
   * the grid, any tile, or any tile in a row). No pick: it works around the hiker.
   */
  map?: {
    does:
      | 'scan'
      | 'scanAround'
      | 'kind'
      | 'countAround'
      | 'countRow'
      | 'look'
      | 'reveal'
      | 'guess'
      | 'revealRow'
      | 'revealArea'
      | 'pave'
      | 'hop'
      | 'remove'
      | 'lower'
      | 'challengeSpace';
    pick?: 'adjacent' | 'beside' | 'any' | 'row';
  };
  /** Works for a while: its `boostHooks` (src/engine/items/boosts.ts). */
  boost?: {
    lasts: { unit: 'phases' | 'nights'; n: number | string };
    /** For every hiker on the tile (Wheelbarrow). */
    tile?: true;
    /** Gone after the next scavenge on this tile (Supply Map). */
    once?: true;
    /** Pick a resource for it (Swiss Army Knife). */
    chooseResource?: true;
    /** Only worth using on a tile with something to scavenge (Woodcutting Axe). */
    needsNodes?: true;
    /** For scavenging: only worth it while the hiker can still scavenge this phase. */
    scavenging?: true;
  };
}

/** Item tiers I–V (37-item-tiers.md). */
export type ItemTier = 1 | 2 | 3 | 4;

export interface ItemDef {
  id: string;
  name: string;
  type: ItemType;
  /** Clothes are equipped in one of these slots. */
  slot?: EquipSlot;
  /** Feet: shoes or socks (a hiker wears one or the other). */
  footwear?: 'shoes' | 'socks';
  /**
   * Tiers I–V (37-item-tiers.md, section 1): Quality sets an item's numbers,
   * its tier sets what kind of effect it has. Tier V comes only by chance.
   */
  tier: ItemTier;
  /**
   * The effect, as a template for the card (src/engine/items/text.ts): {key}
   * is a value at this item's Quality, [ ... ] drops out when a value in it is 0.
   */
  text: string;
  /** The text before the Quality is rolled, when each Quality's own words are too long together. */
  rangeText?: string;
  /** Food at Quality 1: its downside, added to the card. */
  atQuality1?: string;
  /** Values that change with Quality ((X a/b/c/d/e) in 03-items.md), for the text and effects. */
  values?: Readonly<Record<string, QualityValues>>;
  /** Tools: uses. */
  uses?: QualityValues | number;
  /** Food: bites (a drink's are sips). */
  bites?: QualityValues | number;
  /**
   * A drink (29-core-loop.md, section 3): still food (eaten, crafted, found
   * and packed as food), but it restores Energy, and its card says DRINK and
   * counts SIPS.
   */
  drink?: true;
  /** Clothes: days of durability, when not the tier's usual (Plain Shirt lasts longer). */
  durability?: QualityValues;
  /** Shelters: how many times it can be set up, by Quality (37-item-tiers.md, section 6). */
  setups?: QualityValues;
  /** Shelters: the Energy a night's sleep under it gives, by Quality (37, section 6). */
  sleepEnergy?: QualityValues;
  /** Trinkets: used up when used, or works while carried. */
  trinket?: 'use' | 'keep';
  /**
   * A trinket that works while carried has Mana (37-item-tiers.md, section 5):
   * days, by Quality, dropping 1 at each day's camp step. At 0 it's gone.
   * One-use and permanent trinkets have none. A lone number is the same at
   * every Quality (Magic Dust's [3]).
   */
  mana?: QualityValues | number;
  /**
   * Mana drops 1 each time it's used on a craft instead of at each day's
   * camp step (Magic Dust, Magic Hammer; 53-dec-7, section 20).
   */
  manaPer?: 'craft';
  /**
   * Its blueprint can be crafted whatever the crafter's craft tier (the
   * Weather App, learned through Rain Lover III: 37, section 3).
   */
  craftAnyTier?: true;
  /** One its maker made stays in the bag it's in (Puked Nuggets, until Nugget Puker III). */
  staysWithMaker?: true;
  /**
   * Rolls a node when it's made or found (the Resource Pack: 37, section 7),
   * and counts as this many entries in the deals and finds of its tier.
   */
  rollsNode?: { entries: number };
  /**
   * Retired (Phase 10.7): trinkets that gave or swapped traits. They're never
   * offered, and one already in a pack does nothing.
   */
  retired?: true;
  /** Its own recipe, used once the hiker knows its blueprint. */
  recipe?: Recipe;
  /** Only from finds, shops or events. */
  notCrafted?: true;
  /** Never sold at a station or by a Merchant (Tier V). */
  notSold?: true;
  /** No station buys it (an Advent Chocolate). */
  notBought?: true;
  /** Never found by scavenging either (Puked Nuggets: only from the Nugget Puker). */
  notFound?: true;
  /**
   * Switched off (Phase 10.6): out of crafting, scavenging, shops, bundles,
   * Mystery Items, Presents, rewards and starting kits. One already in a
   * pack still works.
   */
  enabled?: false;
  /** Its art in public/assets/items/{art}.png; null when there's none yet (the type's icon). */
  art?: string | null;
  /** Equipped items plug into hooks, like traits. */
  hooks?: Hooks;
  /**
   * Hooks that read the item's own values at its Quality (`v('items')` for a
   * Backpack) and know the item itself (Jeans wear themselves out).
   */
  hooksAt?: (v: (key: string) => number, item: ItemInstance) => Hooks;
  /** Clothes: the hiker's other clothes' durability losses come off this instead (Umbrella). */
  takesWear?: true;
  /**
   * Clothes: a chance (a value at its Quality) not to lose durability; with
   * `onNode`, only on a tile with the node it was made with (Birkenstocks).
   */
  wearSave?: { value: string; onNode?: true };
  /** Made with a random node, shown on the card (Birkenstocks). */
  madeWithNode?: true;
  /**
   * Shoes: a move that doesn't use the hiker's action. `eachPhase` is the
   * first move each phase (Jogging Shoes); the others come after passing a
   * challenge (Hiking Crocs) or crafting (Work Boots), once a day, cost 1 less
   * Appetite and take 1 more durability.
   */
  freeMove?: 'eachPhase' | 'afterChallenge' | 'afterCraft';
  /** Body: turns a failed challenge into a pass, for this much durability (a value) (Harness). */
  harness?: string;
  /** Shelters: hooks that know the placed shelter (the Medic Tent remembers who it healed). */
  placedHooks?: (placed: PlacedShelter) => Hooks;
  /** Shelters: also shelters the tiles next to it (RV), or guards them from night events (Tree-House). */
  shelterReach?: 'shelters' | 'guards';
  /** Why an item can't be used yet, when its use waits on a later phase (the Photos). */
  notYet?: string;
  /** Always this Quality (Puked Nuggets: always 1). */
  fixedQuality?: 1 | 2 | 3 | 4 | 5;
  /** Can be used from the bag, as a free action, on a hiker on the same tile. */
  use?: ItemUse;
  /** Food: what eating a bite does (src/engine/actions/eat.ts). */
  onEat?: (e: EatContext) => void;
  /** Food that never loses Appetite value (Jerky). */
  keepsValue?: true;
  /**
   * Food: which value is the Appetite a bite gives this eater, when it isn't
   * `appetite` (Dog Food: `dogs` or `others`). The card colors that number
   * when something changes it (59, section 16).
   */
  appetiteKey?: (eater: Pick<Hiker, 'family'>) => string;
  /** Food that remembers who has eaten from it (`ItemInstance.eatenBy`). */
  remembersEaters?: true;
  /**
   * A camp meal (Rotisserie Chicken, Phase 10.6): any hiker on the owner's
   * tile can eat a bite of it without trading for it first.
   */
  campMeal?: true;
  /** Food: only 1 bite a day (Advent Calendar). */
  oneBiteADay?: true;
  /**
   * Hooks that work for a while once the item is used (a Shovel this phase),
   * reading its values at its Quality and what was picked.
   */
  boostHooks?: (v: (key: string) => number, choice?: string) => Hooks;
  placeholder?: boolean;
}

/** What a food's onEat can do (src/engine/actions/eat.ts). */
export interface EatContext {
  hiker: Hiker;
  /** The food itself (an Advent Chocolate's own Appetite and condition). */
  item: ItemInstance;
  /** Someone keeps the eater from an Advent Chocolate's bad condition (Advent Calendar III). */
  spared(): boolean;
  /** A value at this food's Quality. */
  v(key: string): number;
  /** Bites left, counting this one (Din Tai Fung). */
  bitesLeft: number;
  /** The food's first bite (Dog Food's and Fish and Chips' Morale). */
  firstBite: boolean;
  /**
   * Nobody has eaten from this card yet (Meatball Soup, Butterfinger), by
   * its memory, so a card from an older save with fewer bites still counts.
   */
  firstOfCard: boolean;
  /** This hiker hasn't eaten from this card yet (Old Spaghetti Factory). */
  firstForHiker: boolean;
  /** Eaten at night (S'mores). */
  night: boolean;
  /** Gains Appetite from the food: plus any change recorded on it, less Food Poisoning. */
  appetite(n: number): void;
  /** Any other stat change (Morale, Energy). */
  stat(stat: StatName, n: number): void;
  condition(
    id: string,
    n: number,
    unit: 'phases' | 'days',
    extra?: { stacks?: number; thisPhase?: true; then?: { id: string; n: number; unit: 'days' } },
  ): void;
  /** A chance out of 100. */
  chance(pct: number): boolean;
  /** A whole number from lo to hi (Y[1–10]). */
  rollY(lo: number, hi: number): number;
  randomPositive(count: number, n: number, unit: 'phases' | 'days'): void;
  randomNegative(n: number, unit: 'phases' | 'days'): void;
  cureRandomNegative(count: number): void;
  /** Other food carried by hikers on this tile, or only this hiker's (Meatball Soup). */
  otherFood(scope: 'tile' | 'own'): ItemInstance[];
  /** This bite isn't used up (Costco Sample). */
  keepBite(): void;
  /** Every active hiker on the eater's tile, the eater first (Thermos, Punch Bowl). */
  everyoneHere(): Hiker[];
  /** A stat change for another hiker here (Punch Bowl). */
  statFor(hiker: Hiker, stat: StatName, n: number): void;
  /** Appetite for another hiker here, as eating gives it (Rotisserie Chicken). */
  appetiteFor(hiker: Hiker, n: number): void;
  /** A stat change at the start of the next phase (LaCroix). */
  later(stat: StatName, n: number): void;
}

/** A family's built-in strengths and drawbacks (always on, no slot). */
export interface FamilyDef {
  name: string;
  hooks: Hooks;
  /** The family's rules in a line, for Hiker Select and the card's back (Plush; 55, section 27). */
  rules?: string;
}

export interface EffectSource {
  id: string;
  kind: 'threshold' | 'trait' | 'family' | 'condition' | 'item' | 'weather' | 'level';
  name: string;
  /** Items and boosts: which item. */
  itemId?: ItemId;
  hooks: Hooks;
  ability?: AbilityDef;
}

/** Trait types a condition switches off while it lasts (Brain Fog: Utility). */
function suppressedTraitTypes(hiker: Hiker): Set<TraitType> {
  const off = new Set<TraitType>();
  for (const c of hiker.conditions) {
    for (const t of CONDITIONS[c.id]?.suppressTraits ?? []) off.add(t);
  }
  return off;
}

/**
 * Is this trait switched off by a condition? A Skill Trails trait goes by its
 * area: Brain Fog's "Utility traits" are the Utility (Loop) trees' traits.
 * TODO(wyatt): Movement and Resources traits keep working under Brain Fog.
 */
function suppressed(def: TraitDef, off: ReadonlySet<TraitType>): boolean {
  if (!off.size) return false;
  if (def.area) return def.area === 'utility' && off.has('U');
  return off.has(def.type);
}

/** A trait's hooks on this hiker: a toggle's on or off hooks, else its own (with its setting). */
function heldHooks(hiker: Hiker, runs: TraitDef, setting: TraitSetting): Hooks {
  if (runs.toggle) return toggleOn(hiker, runs.id) ? runs.toggle.on : runs.toggle.off;
  return traitHooks(runs, setting);
}

/** A hiker's Luck for a phase (Singer III), for their scavenging and crafting. */
function luckBonusSource(b: NonNullable<Hiker['luckBonus']>): EffectSource {
  const mod = () => ({
    source: b.cause,
    label: `${b.cause}: +${b.amount} Luck this phase`,
    tone: 'luck' as const,
    luck: b.amount,
  });
  return {
    id: 'luck:phase',
    kind: 'threshold',
    name: b.cause,
    hooks: { modifyScavenge: mod, modifyCraft: mod },
  };
}

/**
 * Knows a Guy (58, section 2): one random item at the merchant on this tile,
 * not bought and not free already, becomes free. It stays marked FREE until
 * someone takes it (or the biome ends and the merchant with it).
 */
function freeItemAt(state: GameState, by: Hiker, tileId: TileId, cause: string): boolean {
  const shop = state.section.tiles[tileId]?.shop;
  if (shop?.kind !== 'merchant') return false;
  const offer = freeItemFor(state, shop.offers, by);
  if (!offer) return false;
  const name = offer.hidden ? 'One item' : `The ${ITEMS[offer.item.itemId]?.name ?? 'item'}`;
  pushEvent(state, {
    kind: 'trait',
    hikerId: by.id,
    trait: cause,
    text: `${name} at the merchant is free.`,
  });
  return true;
}

/** Every source affecting a hiker right now, the weather included (its scavenging boost). */
export function effectSourcesFor(state: GameState, hiker: Hiker): EffectSource[] {
  const sources = thresholdSources(hiker, moraleLuckOf(state, hiker));
  const level = levelLuckSource(state);
  if (level) sources.push(level);
  // Luck for a phase (Singer III; 58, section 1), until it runs out.
  const luck = hiker.luckBonus;
  if (luck && luck.until >= phaseNumber(state)) sources.push(luckBonusSource(luck));
  const weather = WEATHERS[state.weather?.today ?? 'clear'];
  if (weather?.hooks) {
    sources.push({
      id: `weather:${weather.id}`,
      kind: 'weather',
      name: weather.name,
      hooks: weather.hooks,
    });
  }
  const family = FAMILIES[hiker.family];
  if (family) {
    sources.push({
      id: `family:${hiker.family}`,
      kind: 'family',
      name: family.name,
      hooks: family.hooks,
    });
  }
  // Boosts before worn items, so a free block (a Star) comes before one that costs (Puffer Jacket).
  sources.push(...boostSources(state, hiker));
  sources.push(...shelterSources(state, hiker));
  for (const item of Object.values(hiker.inventory.equipped)) {
    const def = item && ITEMS[item.itemId];
    if (!item || !def) continue;
    sources.push({
      id: `item:${item.uid}`,
      kind: 'item',
      itemId: item.itemId,
      name: def.name,
      hooks: itemHooks(def, item),
    });
  }
  // Keep trinkets work while carried (Postcard, Textbook, Field Notebook). A retired one does
  // nothing. TODO(wyatt): two of the same count once.
  const kept = new Set<ItemId>();
  for (const item of hiker.inventory.bag) {
    const def = ITEMS[item.itemId];
    if (def?.trinket !== 'keep' || def.retired || kept.has(item.itemId)) continue;
    if (!def.hooks && !def.hooksAt) continue;
    kept.add(item.itemId);
    sources.push({
      id: `item:${item.uid}`,
      kind: 'item',
      itemId: item.itemId,
      name: def.name,
      hooks: itemHooks(def, item),
    });
  }
  for (const c of hiker.conditions) {
    const def = CONDITIONS[c.id];
    if (!def?.hooks) continue;
    sources.push({ id: `condition:${c.id}`, kind: 'condition', name: def.name, hooks: def.hooks });
  }
  sources.push(...borrowedConditions(state, hiker));
  // A plush at Very low Stuffing: its traits are off (56, section 24).
  if (!traitsOff(hiker)) sources.push(...traitSourcesFor(state, hiker));
  return sources;
}

/**
 * A hiker's trait sources, as they'd be with their traits on: those a
 * condition hasn't switched off. `effectSourcesFor` leaves them all out for a
 * plush at Very low Stuffing; this asks what they'd be (to say why an action
 * of theirs is refused).
 */
export function traitSourcesFor(state: GameState, hiker: Hiker): EffectSource[] {
  const sources: EffectSource[] = [];
  const off = suppressedTraitTypes(hiker);
  for (const slot of hiker.slots) {
    // An unknown id (content removed since the save) is skipped, not fatal.
    const trait = workingTrait(state, slot);
    if (!trait || suppressed(trait.def, off)) continue;
    const { runs, setting } = trait;
    sources.push({
      id: `trait:${trait.def.id}`,
      kind: 'trait',
      name: trait.name,
      hooks: heldHooks(hiker, runs, setting),
      ability: runs.ability,
    });
  }
  return sources;
}

/**
 * Is this an action of the hiker's traits that's refused because they're off
 * (a plush at Very low Stuffing)? Asks the traits as they'd be on.
 */
export function offTraitHas(
  state: GameState,
  hiker: Hiker,
  has: (source: EffectSource) => boolean,
): boolean {
  return traitsOff(hiker) && traitSourcesFor(state, hiker).some(has);
}

/**
 * Does one of this hiker's own traits say yes to a flag? Read from the traits
 * alone, so it can be asked while working out another hiker's sources.
 */
function traitFlag(
  state: GameState,
  hiker: Hiker,
  flag: 'borrowsPositive' | 'lendsPositive',
): boolean {
  if (traitsOff(hiker)) return false;
  const off = suppressedTraitTypes(hiker);
  const ctx = queryContext(state, hiker);
  return hiker.slots.some((slot) => {
    const trait = workingTrait(state, slot);
    return (
      !!trait &&
      !suppressed(trait.def, off) &&
      !!heldHooks(hiker, trait.runs, trait.setting)[flag]?.(ctx)
    );
  });
}

/**
 * Positive conditions shared on a tile: a Susceptible hiker has everyone's,
 * and everyone has a Transparent hiker's, while they share it. They work
 * through their hooks (Lucky's Luck, Refreshed); a stat change a condition
 * made when it started (Energized's +1) stays with its owner.
 * TODO(wyatt): shared conditions bring their effects, not their stat changes.
 */
function borrowedConditions(state: GameState, hiker: Hiker): EffectSource[] {
  if (hiker.status !== 'active') return [];
  const others = hikersOnTile(state, hiker.tileId).filter((o) => o.id !== hiker.id);
  if (!others.length) return [];
  const borrows = traitFlag(state, hiker, 'borrowsPositive');
  const own = new Set(hiker.conditions.map((c) => c.id));
  const out: EffectSource[] = [];
  for (const other of others) {
    if (!borrows && !traitFlag(state, other, 'lendsPositive')) continue;
    for (const c of other.conditions) {
      const def = CONDITIONS[c.id];
      if (def?.kind !== 'positive' || !def.hooks || own.has(c.id)) continue;
      own.add(c.id);
      out.push({
        id: `borrowed:${c.id}`,
        kind: 'condition',
        name: `${def.name} (from ${other.name})`,
        hooks: def.hooks,
      });
    }
  }
  return out;
}

/** An item's hooks, reading its own values at its Quality. */
function itemHooks(def: ItemDef, item: ItemInstance): Hooks {
  if (!def.hooksAt) return def.hooks ?? {};
  const quality = def.fixedQuality ?? item.quality ?? 3;
  return { ...def.hooks, ...def.hooksAt((key) => valueAt(def.values?.[key], quality), item) };
}

/** An item a hiker wears or carries, by uid. */
function findCarried(hiker: Hiker, uid: string): ItemInstance | undefined {
  return (
    Object.values(hiker.inventory.equipped).find((i) => i?.uid === uid) ??
    hiker.inventory.bag.find((i) => i.uid === uid)
  );
}

// ── Contexts ───────────────────────────────────────────────────────────────

export function queryContext(state: GameState, self: Hiker): QueryContext {
  return {
    state,
    self,
    hikersOnTile: (tileId) => hikersOnTile(state, tileId),
    isAlone: (hiker) => isAlone(state, hiker),
    sheltered: (hiker) => isSheltered(state, hiker),
    clothesWorn,
    condition: (hiker, id) => hiker.conditions.find((c) => c.id === id),
    spendable: (hiker) => spendableEnergy(hiker),
    used: (hiker, key, per) => readTally(state, hiker, key, per),
    distance: (a, b) => tileDistance(state.section, a, b),
    visibleTile: (tileId) => {
      const tile = state.section.tiles[tileId];
      return !!tile && visibleTile(state, tile);
    },
    boost: (abilityId) => {
      const out = { reach: 0, items: false };
      const ctx = queryContext(state, self);
      for (const s of effectSourcesFor(state, self)) {
        const b = s.hooks.abilityBoost?.(abilityId, ctx);
        if (!b) continue;
        out.reach = Math.max(out.reach, b.reach ?? 0);
        out.items ||= !!b.items;
      }
      return out;
    },
    canMoveAlone: () => {
      const ctx = queryContext(state, self);
      return effectSourcesFor(state, self).some((s) => s.hooks.movesAlone?.(ctx));
    },
    switchOptions: (tileId, count) => switchOptions(state, tileId, count),
    bagRoom: (hiker) => Math.max(0, bagSlots(state, hiker).total - hiker.inventory.bag.length),
    resourceRoom: (hiker) =>
      Math.max(
        0,
        resourceLimit(state, hiker) -
          Object.values(hiker.inventory.resources).reduce<number>((n, c) => n + (c ?? 0), 0),
      ),
    memo: (hiker, key) => hiker.abilityUses[`memo:${key}`]?.count,
    moveCostFor: (hiker, toTileId) => moveCost(state, hiker.id, toTileId),
    moveForReason: (hiker, toTileId) => movedForReason(state, hiker, toTileId),
    statMax: (hiker, stat) => statMax(state, hiker, stat),
    beside: (tileId) => besideTileIds(state.section, tileId),
    lineBetween: (a, b) => lineBetween(state.section, a, b),
    sellPrice: (item) => sellPrice(item),
    nextDemand: () =>
      atLastSection(state)
        ? undefined
        : { known: knownInDemand(state), total: nextInDemand(state).length },
    biomeIndex: () => biomeIndex(state),
    unknownBlueprints: (hiker, tier) => unknownBlueprints(state, hiker, 'any', tier).length,
  };
}

/**
 * Which biome of the hike this is, from 0 (58, section 1): Black Diamond's
 * areas count as biomes (The Ashes, The Embers, The Blaze), and Endless
 * loops count as the third.
 */
export const biomeIndex = (state: GameState): number => (onLoop(state) ? 2 : biomeStage(state));

/** A count of phases since the hike began, as the Trials count them. */
export const phaseNumber = (state: Pick<GameState, 'day' | 'phase'>): number =>
  (state.day - 1) * PHASES.length + PHASES.indexOf(state.phase);

/** Blueprints of a type (or any) and tier this hike offers that the hiker doesn't know. */
function unknownBlueprints(
  state: GameState,
  hiker: Hiker,
  type: ItemType | 'any',
  tier: number,
): ItemDef[] {
  const known = new Set(hiker.blueprints ?? []);
  return Object.values(ITEMS).filter(
    (d) =>
      (type === 'any' || d.type === type) &&
      d.tier === tier &&
      !!d.recipe &&
      isOfferedOn(state, d) &&
      !known.has(d.id),
  );
}

/** Clothing items a hiker has equipped (Phase 8 adds the ways to put them on). */
export function clothesWorn(hiker: Hiker): number {
  return Object.values(hiker.inventory.equipped).filter(
    (i) => i && ITEMS[i.itemId]?.type === 'clothes',
  ).length;
}

export function effectContext(state: GameState, self: Hiker): EffectContext {
  return {
    ...queryContext(state, self),
    changeStat: (hiker, stat, delta, cause, why) =>
      changeStat(state, hiker, stat, delta, cause, why ? { why } : {}),
    gain: (hiker, resources, cause) => gainResources(state, hiker, resources, cause),
    addCondition: (hiker, id, remaining, unit, cause, extra) =>
      addCondition(state, hiker, id, remaining, unit, cause, {
        ...(extra?.stacks ? { stacks: extra.stacks } : {}),
        ...(extra?.thisPhase ? { thisPhase: true as const } : {}),
      }),
    payEnergy: (hiker, energy, cause) => payEnergy(state, hiker, energy, cause),
    addStacks: (hiker, id, n, cause) => addStacks(state, hiker, id, n, cause),
    wearItem: (hiker, uid, n, cause) => {
      const item = findCarried(hiker, uid);
      if (item) loseDurability(state, hiker, item, n, cause);
    },
    heal: (hiker, n, cause) => cureInjuries(state, hiker, n, cause),
    breakItem: (hiker, uid, cause) => {
      const item = findCarried(hiker, uid);
      if (!item) return;
      removeItem(hiker, uid);
      noteGone(state, item.itemId);
      pushEvent(state, {
        kind: 'itemGone',
        hikerId: hiker.id,
        itemId: item.itemId,
        why: 'broke',
        cause,
      });
    },
    tally: (hiker, key, add, per) => tally(state, hiker, key, add, per),
    roll: (chance) => roll(state.rng, chance),
    int: (min, max) => int(state.rng, min, max),
    pick: (items) => pick(state.rng, items),
    note: (hiker, trait, text, mark, bare) =>
      pushEvent(state, {
        kind: 'trait',
        hikerId: hiker.id,
        trait,
        text,
        ...(mark ? { mark } : {}),
        ...(bare ? { bare } : {}),
      }),
    paveLine: (lineId, straight) => {
      const line = state.section.lines.find((l) => l.id === lineId);
      const next = line && (straight ? 'paved' : PAVED[line.kind]);
      if (!line || !next || line.kind === next) return undefined;
      line.kind = next;
      return next;
    },
    showNextInDemand: () => showNextInDemand(state),
    tilesAhead: () => tilesAhead(state),
    revealAhead: (tileId, cause) => revealAhead(state, tileId, cause),
    takeCondition: (from, to, id, cause) => takeCondition(state, from, to, id, cause),
    spendResources: (hiker, ids, cause) => {
      for (const id of ids) {
        const left = (hiker.inventory.resources[id] ?? 0) - 1;
        if (left > 0) hiker.inventory.resources[id] = left;
        else delete hiker.inventory.resources[id];
      }
      if (ids.length) {
        pushEvent(state, {
          kind: 'lost',
          hikerId: hiker.id,
          resources: [...ids],
          items: [],
          cause,
        });
      }
    },
    useAction: (hiker) => {
      hiker.acted = true;
    },
    setMemo: (hiker, key, value) => {
      hiker.abilityUses[`memo:${key}`] = { period: 'memo', count: value };
    },
    moveHiker: (hiker, tileId, cause) => {
      const from = hiker.tileId;
      if (from === tileId || !state.section.tiles[tileId]) return;
      hiker.cameFrom = from;
      hiker.tileId = tileId;
      pushEvent(state, { kind: 'move', hikerId: hiker.id, from, to: tileId, brought: [] });
      pushEvent(state, {
        kind: 'trait',
        hikerId: hiker.id,
        trait: cause,
        text: `${hiker.name} went straight to another hiker’s tile.`,
      });
    },
    moveFor: (hiker, toTileId, pay, cause) => moveForThem(state, hiker, toTileId, pay, cause),
    arriveAt: (hiker, tileId, cause) => arriveAt(state, hiker, tileId, cause),
    keepRoll: (hiker, stepId, value, line) => {
      if (!hiker.trails) return;
      const rolled = { ...hiker.trails.rolled };
      rolled[stepId] = [...(rolled[stepId] ?? []), value];
      hiker.trails.rolled = rolled;
      pushEvent(state, {
        kind: 'trait',
        hikerId: hiker.id,
        trait: line.trait,
        text: line.text,
        popup: { bold: line.bold },
      });
    },
    makeInBag: (hiker, itemId, how, cause) => {
      if (hiker.inventory.bag.length >= bagSlots(state, hiker).total) return false;
      const item = makeItem(state, itemId, { prefix: 'made' });
      if (how.bites !== undefined) item.bitesLeft = how.bites;
      if (how.madeBy) item.madeBy = how.madeBy;
      hiker.inventory.bag.push(item);
      pushEvent(state, {
        kind: 'gained',
        hikerId: hiker.id,
        resources: [],
        items: [itemId],
        cause,
      });
      return true;
    },
    sendItem: (from, to, itemUid, cause) => {
      const i = from.inventory.bag.findIndex((x) => x.uid === itemUid);
      const item = from.inventory.bag[i];
      if (!item || to.inventory.bag.length >= bagSlots(state, to).total) return;
      from.inventory.bag.splice(i, 1);
      to.inventory.bag.push(item);
      pushEvent(state, { kind: 'give', fromId: from.id, toId: to.id, itemId: item.itemId });
      pushEvent(state, {
        kind: 'trait',
        hikerId: from.id,
        trait: cause,
        text: `${from.name} sent it to ${to.name}.`,
      });
    },
    eatPresent: (hiker, itemUid, trait) => {
      const item = hiker.inventory.bag.find((x) => x.uid === itemUid);
      if (!item || ITEMS[item.itemId]?.type !== 'present') return;
      removeItem(hiker, itemUid);
      pushEvent(state, {
        kind: 'presentGone',
        hikerId: hiker.id,
        how: 'eaten',
        trait,
        color: insideOf(item).color,
      });
    },
    hand: (hiker, itemId, how, cause) => {
      const { quality, ...own } = how;
      const made = makeItem(state, itemId, {
        prefix: 'gift',
        ...(quality ? { quality } : {}),
      });
      if (giveOrLeave(state, hiker, { ...made, ...own }, cause)) {
        pushEvent(state, {
          kind: 'gained',
          hikerId: hiker.id,
          resources: [],
          items: [itemId],
          cause,
        });
      }
    },
    take: (from, to, thing, cause) => {
      if ('resource' in thing) {
        const have = from.inventory.resources[thing.resource] ?? 0;
        const carried = Object.values(to.inventory.resources).reduce<number>(
          (n, c) => n + (c ?? 0),
          0,
        );
        if (have < 1 || carried >= resourceLimit(state, to)) return;
        if (have > 1) from.inventory.resources[thing.resource] = have - 1;
        else delete from.inventory.resources[thing.resource];
        to.inventory.resources[thing.resource] = (to.inventory.resources[thing.resource] ?? 0) + 1;
        pushEvent(state, {
          kind: 'give',
          fromId: from.id,
          toId: to.id,
          resource: thing.resource,
          taken: true,
        });
      } else {
        const i = from.inventory.bag.findIndex((x) => x.uid === thing.itemUid);
        const item = from.inventory.bag[i];
        if (!item || to.inventory.bag.length >= bagSlots(state, to).total) return;
        from.inventory.bag.splice(i, 1);
        to.inventory.bag.push(item);
        pushEvent(state, {
          kind: 'give',
          fromId: from.id,
          toId: to.id,
          itemId: item.itemId,
          taken: true,
        });
      }
      pushEvent(state, {
        kind: 'trait',
        hikerId: to.id,
        trait: cause,
        text: `${to.name} fetched it from ${from.name}.`,
      });
    },
    refundAction: (hiker, cause) => {
      if (!hiker.acted) return;
      hiker.acted = false;
      pushEvent(state, { kind: 'freeAction', hikerId: hiker.id, cause, extra: true });
    },
    cure: (hiker, id, cause) => {
      if (!hiker.conditions.some((c) => c.id === id)) return;
      removeCondition(state, hiker, id);
      pushEvent(state, {
        kind: 'trait',
        hikerId: hiker.id,
        trait: cause,
        text: `${hiker.name} is rid of ${CONDITIONS[id]?.name ?? id}.`,
      });
    },
    giveItem: (hiker, itemId, cause) => {
      if (hiker.inventory.bag.length >= bagSlots(state, hiker).total) return;
      hiker.inventory.bag.push(makeItem(state, itemId, { prefix: 'trait' }));
      pushEvent(state, {
        kind: 'gained',
        hikerId: hiker.id,
        resources: [],
        items: [itemId],
        cause,
      });
    },
    gainXp: (hiker, xp, cause) => {
      gainXp(state, hiker, xp, 'trait', cause);
    },
    shareXp: (hiker, xp, cause) => {
      gainXp(state, hiker, xp, 'shared', cause);
    },
    gainCaps: (n, cause, text) => {
      const got = gainCaps(state, n);
      if (got > 0) {
        pushEvent(state, {
          kind: 'trait',
          hikerId: self.id,
          trait: cause,
          text: text?.(got) ?? `+${got} caps.`,
        });
      }
    },
    switchChallenge: (tileId, to, cause) => switchChallenge(state, tileId, to, cause),
    showCard: (tileId, cause, opts) => {
      const shown = revealCardOn(state, tileId, cause, self);
      const card = state.section.tiles[tileId]?.revealedCard;
      if (shown && card && opts?.tierHidden) card.tierHidden = true;
      else if (shown && card) delete card.tierHidden;
    },
    peekCard: (tileId) => {
      const { has, kind } = peekTile(state, tileId);
      return kind ? { has, kind } : { has };
    },
    addLuck: (hiker, amount, cause) => {
      const now = phaseNumber(state);
      const was = hiker.luckBonus && hiker.luckBonus.until >= now ? hiker.luckBonus.amount : 0;
      // The most one source gives, not a sum: two songs in a phase are one +2 (Claude's call).
      if (amount <= was) return;
      hiker.luckBonus = { amount, until: now, cause };
      pushEvent(state, {
        kind: 'trait',
        hikerId: hiker.id,
        trait: cause,
        text: `${hiker.name} has +${amount} Luck this phase.`,
      });
    },
    freeItemAt: (tileId, cause) => freeItemAt(state, self, tileId, cause),
    lowerChallenge: (tileId, cause) => lowerTileChallenge(state, tileId, cause),
    markSafe: (tileId) => {
      const tile = state.section.tiles[tileId];
      if (tile) tile.scan = { has: false, nose: true };
    },
    seekTile: (tileId, withTier) => {
      const tile = state.section.tiles[tileId];
      if (!tile) return undefined;
      const seen = peekTile(state, tileId);
      // A Trial is something to face too; an opportunity isn't (Claude's call).
      const challenge = seen.has && !!seen.kind && seen.kind !== 'opportunity';
      const tier = challenge && withTier ? seen.tier : undefined;
      tile.scan = challenge
        ? { has: true, seeker: true, ...(tier && seen.kind ? { kind: seen.kind, tier } : {}) }
        : { has: false, seeker: true };
      return { challenge, ...(tier ? { tier } : {}) };
    },
    raiseQuality: (item, by) => {
      const def = ITEMS[item.itemId];
      if (!def || def.fixedQuality || item.quality === undefined) return;
      item.quality = Math.min(5, item.quality + by) as ItemInstance['quality'];
    },
    clearSeek: (tileId) => {
      const tile = state.section.tiles[tileId];
      if (tile?.scan?.seeker) delete tile.scan;
    },
    senseTile: (tileId) => {
      const tile = state.section.tiles[tileId];
      if (!tile) return false;
      // A card already face up says what it is: only a node is left to learn.
      const shown = !!tile.revealedCard && !tile.revealedCard.hidden;
      const seen = shown ? { has: false, kind: undefined } : peekTile(state, tileId);
      // As Seeker reads it: a Trial counts, an opportunity doesn't.
      const challenge = seen.has && !!seen.kind && seen.kind !== 'opportunity';
      if (challenge) tile.challengeSensed = true;
      else if (!shown && !tile.scan) tile.scan = { has: false, sensed: true };
      const hidden = tile.nodes.filter((n) => !n.revealed);
      if (hidden.length) pick(state.rng, hidden).revealed = true;
      return challenge;
    },
    lowerOnce: (tileId, chance, cause) => {
      const tile = state.section.tiles[tileId];
      if (!tile || tile.lowerRolled) return;
      tile.lowerRolled = true;
      if (chance >= 1 || roll(state.rng, chance)) lowerTileChallenge(state, tileId, cause);
    },
    learnBlueprint: (hiker, itemId, cause) => {
      if ((hiker.blueprints ?? []).includes(itemId) || !ITEMS[itemId]) return;
      hiker.blueprints = [...(hiker.blueprints ?? []), itemId];
      pushEvent(state, { kind: 'blueprints', hikerId: hiker.id, itemIds: [itemId], cause });
    },
    toggleOn: (stepId) => toggleOn(self, stepId),
    switchOff: (traitId) => {
      if (toggleOn(self, traitId)) switchToggle(state, self, traitId);
    },
    learnBlueprints: (hiker, type, tier, count, cause) => {
      const known = new Set(hiker.blueprints ?? []);
      const pool = unknownBlueprints(state, hiker, type, tier);
      const learned: ItemId[] = [];
      for (let i = 0; i < count && pool.length; i++) {
        const at = int(state.rng, 0, pool.length - 1);
        const [def] = pool.splice(at, 1);
        if (def) learned.push(def.id);
      }
      if (!learned.length) return;
      hiker.blueprints = [...known, ...learned];
      pushEvent(state, { kind: 'blueprints', hikerId: hiker.id, itemIds: learned, cause });
    },
    rerollCard: (tileId, cause) => {
      const tile = state.section.tiles[tileId];
      if (!tile?.revealedCard) return;
      delete tile.revealedCard;
      revealCardOn(state, tileId, cause);
    },
    evenOut: (hikers, stat, cause) => {
      if (!hikers.length) return;
      const avg = Math.floor(hikers.reduce((n, h) => n + h.stats[stat], 0) / hikers.length);
      for (const h of hikers) shiftStat(state, h, stat, avg - h.stats[stat], cause);
    },
    shortenCondition: (hiker, id, by, cause, inPhases) =>
      shortenCondition(state, hiker, id, by, cause, inPhases),
    askTilePick: (hiker) => {
      if (!state.tacticalPicks?.includes(hiker.id)) {
        state.tacticalPicks = [...(state.tacticalPicks ?? []), hiker.id];
      }
    },
  };
}

/** A tally's count now, without adding to it. */
function readTally(
  state: Readonly<GameState>,
  hiker: Hiker,
  key: string,
  per: 'phase' | 'day' | 'biome',
): number {
  const use = hiker.abilityUses[`tally:${key}`];
  return use && use.period === abilityPeriod(state, per) ? use.count : 0;
}

/** A per-hiker count that starts over each phase, day or biome, kept with the ability uses. */
export function tally(
  state: GameState,
  hiker: Hiker,
  key: string,
  add: number,
  per: 'phase' | 'day' | 'biome',
): number {
  const id = `tally:${key}`;
  const period = abilityPeriod(state, per);
  const use = hiker.abilityUses[id];
  const count = (use && use.period === period ? use.count : 0) + add;
  if (add !== 0) hiker.abilityUses[id] = { period, count };
  return count;
}

// ── Modifiers ──────────────────────────────────────────────────────────────

const EPSILON = 1e-9;

/**
 * Flat amounts first, then percentages. Fractions round in the player's
 * favor: costs round down (never below 0), gains round up.
 */
export function applyModifiers(
  base: number,
  all: readonly Modifier[],
  direction: 'cost' | 'gain',
): number {
  const modifiers = onceEach(all);
  let value = base;
  for (const m of modifiers) value += m.flat ?? 0;
  const percents = modifiers.map((m) => m.percent ?? 0).filter((p) => p !== 0);
  if (BALANCE.rules.percentModifiersMultiply) {
    for (const p of percents) value *= 1 + p / 100;
  } else {
    value *= 1 + percents.reduce((sum, p) => sum + p, 0) / 100;
  }
  const rounded = direction === 'cost' ? Math.floor(value + EPSILON) : Math.ceil(value - EPSILON);
  return Math.max(0, rounded);
}

/** Modifiers sharing a `once` count once: the one that changes the most. */
function onceEach(modifiers: readonly Modifier[]): readonly Modifier[] {
  if (!modifiers.some((m) => m.once)) return modifiers;
  const best = new Map<string, Modifier>();
  for (const m of modifiers) {
    if (!m.once) continue;
    const was = best.get(m.once);
    if (!was || Math.abs(m.flat ?? 0) > Math.abs(was.flat ?? 0)) best.set(m.once, m);
  }
  return modifiers.filter((m) => !m.once || best.get(m.once) === m);
}

function asList(result: ModifierResult): Modifier[] {
  if (!result) return [];
  return Array.isArray(result) ? result : [result];
}

/** A cost after every modifier from the given hikers' sources. */
export function computeCost(
  state: GameState,
  owners: readonly Hiker[],
  q: CostQuery,
  base: number,
): number {
  const mods: Modifier[] = [];
  for (const owner of owners) {
    const ctx = queryContext(state, owner);
    for (const source of effectSourcesFor(state, owner)) {
      mods.push(...asList(source.hooks.modifyCost?.(q, ctx)));
    }
  }
  // Traits that change everyone's costs, wherever they are (Nose for Trouble III).
  for (const h of state.hikers) {
    if (h.status !== 'active' && h.status !== 'checkedIn') continue;
    const sources = effectSourcesFor(state, h).filter((s) => s.hooks.modifyPartyCost);
    if (!sources.length) continue;
    const ctx = queryContext(state, h);
    for (const source of sources) mods.push(...asList(source.hooks.modifyPartyCost?.(q, ctx)));
  }
  return applyModifiers(base, mods, 'cost');
}

/**
 * A gain after every modifier from the given hikers' sources, and from
 * anyone else on the subject's tile who changes others' gains (Snores).
 */
export function computeGain(
  state: GameState,
  owners: readonly Hiker[],
  q: GainQuery,
  base: number,
): number {
  return applyModifiers(base, gainModifiers(state, owners, q), 'gain');
}

/**
 * Every modifier on a gain, each with its source: what `computeGain` adds up,
 * and what an item card says changed its numbers (59, section 16).
 */
export function gainModifiers(
  state: GameState,
  owners: readonly Hiker[],
  q: GainQuery,
): Modifier[] {
  const mods: Modifier[] = [];
  for (const owner of owners) {
    const ctx = queryContext(state, owner);
    for (const source of effectSourcesFor(state, owner)) {
      mods.push(...asList(source.hooks.modifyGain?.(q, ctx)));
    }
  }
  const subject = state.hikers.find((h) => h.id === q.subjectId);
  if (subject && subject.status === 'active') {
    for (const other of hikersOnTile(state, subject.tileId)) {
      if (other.id === subject.id) continue;
      const ctx = queryContext(state, other);
      for (const source of effectSourcesFor(state, other)) {
        mods.push(...asList(source.hooks.modifyTileGain?.(q, ctx)));
      }
    }
  }
  return mods;
}

/** Every change the hiker's sources make to crafting this type here. */
export function craftModifiers(state: GameState, hiker: Hiker, q: CraftQuery): CraftModifier[] {
  const ctx = queryContext(state, hiker);
  const out: CraftModifier[] = [];
  for (const source of effectSourcesFor(state, hiker)) {
    const result = source.hooks.modifyCraft?.(q, ctx);
    if (result) out.push(...(Array.isArray(result) ? result : [result]));
  }
  // Others on the tile can help too (Lucky Charm).
  for (const other of tileCompany(state, hiker)) {
    const octx = queryContext(state, other);
    for (const source of effectSourcesFor(state, other)) {
      const m = source.hooks.modifyTileCraft?.(q, hiker, octx);
      if (m) out.push(m);
    }
  }
  // And anyone in the party, wherever they are (Doghouse II).
  for (const other of state.hikers) {
    if (other.status === 'abandoned') continue;
    const octx = queryContext(state, other);
    for (const source of effectSourcesFor(state, other)) {
      const m = source.hooks.modifyPartyCraft?.(q, hiker, octx);
      if (m) out.push(m);
    }
  }
  return out;
}

/** Everyone else on a hiker's tile, still hiking or checked in together at the station. */
function tileCompany(state: GameState, hiker: Hiker): Hiker[] {
  return state.hikers.filter(
    (h) =>
      h.id !== hiker.id &&
      h.tileId === hiker.tileId &&
      (h.status === 'active' || h.status === 'checkedIn'),
  );
}

/** A hiker crafted an item: their own sources hear of it, then everyone on the tile's. */
export function fireCraft(
  state: GameState,
  crafter: Hiker,
  itemId: ItemId,
  type: ItemType,
  extra: { item?: ItemInstance; paid?: readonly ResourceId[]; raised?: true } = {},
): void {
  const own = effectContext(state, crafter);
  for (const source of effectSourcesFor(state, crafter))
    source.hooks.onCraft?.({ itemId, type, ...extra }, own);
  for (const hiker of hikersOnTile(state, crafter.tileId)) {
    if (hiker.status !== 'active') continue;
    const ctx = effectContext(state, hiker);
    for (const source of effectSourcesFor(state, hiker)) {
      source.hooks.onTileCraft?.({ crafterId: crafter.id, itemId, type }, ctx);
    }
  }
}

/** Every change the hiker's sources make to a scavenge on this tile. */
export function scavengeModifiers(
  state: GameState,
  hiker: Hiker,
  q: ScavengeQuery,
): ScavengeModifier[] {
  const ctx = queryContext(state, hiker);
  const out: ScavengeModifier[] = [];
  for (const source of effectSourcesFor(state, hiker)) {
    const result = source.hooks.modifyScavenge?.(q, ctx);
    if (result) out.push(...(Array.isArray(result) ? result : [result]));
  }
  // Others on the tile can help too (Dog Whisperer, Lucky Charm).
  for (const other of tileCompany(state, hiker)) {
    const octx = queryContext(state, other);
    for (const source of effectSourcesFor(state, other)) {
      const m = source.hooks.modifyTileScavenge?.(q, hiker, octx);
      if (m) out.push(m);
    }
  }
  // And anyone in the party, wherever they are (Doghouse II).
  for (const other of state.hikers) {
    if (other.status === 'abandoned') continue;
    const octx = queryContext(state, other);
    for (const source of effectSourcesFor(state, other)) {
      const m = source.hooks.modifyPartyScavenge?.(q, hiker, octx);
      if (m) out.push(m);
    }
  }
  return out;
}

/** The first reason any of the hiker's sources gives for stopping this action. */
export function canActReason(state: GameState, hiker: Hiker, q: ActQuery): string | undefined {
  const ctx = queryContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) {
    const reason = source.hooks.canAct?.(q, ctx);
    if (reason) return reason;
  }
  return undefined;
}

/** Does anything stop this negative condition reaching the hiker (their own, or someone on their tile)? */
export function blocksCondition(state: GameState, hiker: Hiker, id: string): boolean {
  const ctx = effectContext(state, hiker);
  if (effectSourcesFor(state, hiker).some((s) => s.hooks.blockCondition?.(id, ctx))) return true;
  return hikersOnTile(state, hiker.tileId).some((other) => {
    const octx = queryContext(state, other);
    return effectSourcesFor(state, other).some((s) =>
      s.hooks.blockTileCondition?.(id, hiker, octx),
    );
  });
}

/** Does someone on this hiker's tile keep night events off their food and resources (Mouser)? */
export function suppliesGuarded(state: GameState, hiker: Hiker): boolean {
  return hikersOnTile(state, hiker.tileId).some((other) => {
    const ctx = queryContext(state, other);
    return effectSourcesFor(state, other).some((s) => s.hooks.guardsSupplies?.(ctx));
  });
}

/**
 * Does someone keep a night event from doing this to the hiker (Mouser)?
 * The first guard found stops it, hears of it (Mouser IV), and is returned
 * with the trait that did it.
 */
export function guardNight(
  state: GameState,
  target: Hiker,
  does: readonly NightGuard[],
): { guard: Hiker; trait: string } | undefined {
  // `everything` (Restless) stops any outcome, even one that does nothing a guard names.
  const stops = (g: NightGuard) => g === 'everything' || does.includes(g);
  for (const guard of state.hikers) {
    if (guard.status !== 'active') continue;
    const ctx = queryContext(state, guard);
    const source = effectSourcesFor(state, guard).find((s) =>
      s.hooks.guardsNight?.(target, ctx)?.some(stops),
    );
    if (!source) continue;
    const ectx = effectContext(state, guard);
    for (const s of effectSourcesFor(state, guard))
      s.hooks.onNightGuard?.({ targetId: target.id }, ectx);
    return { guard, trait: source.name };
  }
  return undefined;
}

/** Someone slept: everyone else on their tile hears of it (Cuddle Buddy). */
export function fireTileSleep(state: GameState, sleeper: Hiker): void {
  for (const other of hikersOnTile(state, sleeper.tileId)) {
    if (other.id === sleeper.id) continue;
    const ctx = effectContext(state, other);
    for (const s of effectSourcesFor(state, other))
      s.hooks.onTileSleep?.({ sleeperId: sleeper.id }, ctx);
  }
}

/** A yes-or-no hook across a hiker's own sources. */
export function hikerHas(
  state: GameState,
  hiker: Hiker,
  hook: 'bringsActed' | 'broughtActed' | 'takesGroupHarm' | 'skipsRevealed' | 'extraToolUse',
): boolean {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).some((s) => s.hooks[hook]?.(ctx));
}

/** How much less a challenge on this tile asks for, from someone there (Easy Mode). */
export function challengeEase(state: GameState, tileId: TileId): number {
  let most = 0;
  for (const h of hikersOnTile(state, tileId)) {
    const ctx = queryContext(state, h);
    for (const s of effectSourcesFor(state, h))
      most = Math.max(most, s.hooks.easesChallenges?.(ctx) ?? 0);
  }
  return most;
}

/** The hiker put on clothes (Stylish). */
export function fireEquip(state: GameState, hiker: Hiker, item: ItemInstance): void {
  const ctx = effectContext(state, hiker);
  for (const s of effectSourcesFor(state, hiker)) s.hooks.onEquip?.({ item }, ctx);
}

/** The hiker gave something to someone (Gracie's day counts a far give). */
export function fireGive(state: GameState, giver: Hiker, toId: HikerId, distance: number): void {
  const ctx = effectContext(state, giver);
  for (const s of effectSourcesFor(state, giver)) s.hooks.onGive?.({ toId, distance }, ctx);
}

/** Does anything stop this injury reaching the hiker? */
export function blocksInjury(state: GameState, hiker: Hiker, cause: string): boolean {
  const ctx = effectContext(state, hiker);
  return effectSourcesFor(state, hiker).some((s) => s.hooks.blockInjury?.(cause, ctx));
}

/** Can this hiker trade with any hiker on any tile right now (Walkie-Talkie)? */
export function tradesAnywhere(state: GameState, hiker: Hiker): boolean {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).some((s) => s.hooks.tradeAnywhere?.(ctx));
}

/** The item keeping this hiker safe from night events whatever their tile (Bear Spray). */
export function nightSafeItem(state: GameState, hiker: Hiker): ItemId | undefined {
  const ctx = queryContext(state, hiker);
  const source = effectSourcesFor(state, hiker).find((s) => s.hooks.nightSafe?.(ctx));
  return source?.itemId;
}

// ── Trail trait questions (Phase 10a) ──────────────────────────────────────

/** Does being brought along by this leader's Move All keep this hiker's action (Follower)? */
export function keepsActionWhenBrought(
  state: GameState,
  hiker: Hiker,
  leaderId: HikerId,
): EffectSource | undefined {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).find((s) =>
    s.hooks.keepsActionWhenBrought?.(ctx, { leaderId }),
  );
}

/** The extra Appetite for this hiker to cross where there's no line, or undefined if they can't (Trespasser). */
export function offTrailExtra(
  state: GameState,
  hiker: Hiker,
  via: 'move' | 'moveAll',
): number | undefined {
  const ctx = queryContext(state, hiker);
  let best: number | undefined;
  for (const s of effectSourcesFor(state, hiker)) {
    const n = s.hooks.crossesOffTrail?.(via, ctx);
    if (n !== undefined) best = best === undefined ? n : Math.min(best, n);
  }
  return best;
}

/** The farther Move All this hiker has (Sleigh Puller IV), and whether it's still to be used. */
export function farMoveAll(
  state: GameState,
  hiker: Hiker,
): { source: string; ride: FarMoveAll; left: boolean } | undefined {
  const ctx = queryContext(state, hiker);
  for (const s of effectSourcesFor(state, hiker)) {
    const ride = s.hooks.movesAllFar?.(ctx);
    if (ride) return { source: s.name, ride, left: ctx.used(hiker, ride.key, ride.per) < 1 };
  }
  return undefined;
}

/** Moving alone onto a challenge: the trait that lets this hiker slip past it, if one does (Trespasser II). */
export function slipsPast(state: GameState, hiker: Hiker, tileId: TileId): string | undefined {
  const ctx = effectContext(state, hiker);
  return effectSourcesFor(state, hiker).find((s) => s.hooks.slipsPast?.({ tileId }, ctx))?.name;
}

/** The chance each hiker this leader brings onto a challenge has not to face it (Alpha Dog II). */
export function bringsPastChance(state: GameState, leader: Hiker): number {
  const ctx = queryContext(state, leader);
  return Math.max(0, ...effectSourcesFor(state, leader).map((s) => s.hooks.bringsPast?.(ctx) ?? 0));
}

/** Delicate: the chance this hiker's scavenge keeps Abundance, and the rise, the best any source gives. */
export function keepsAbundance(
  state: GameState,
  hiker: Hiker,
): { chance: number; rise: number; source: string } | undefined {
  const ctx = queryContext(state, hiker);
  let best: { chance: number; rise: number; source: string } | undefined;
  for (const s of effectSourcesFor(state, hiker)) {
    const k = s.hooks.keepsAbundance?.(ctx);
    if (k && (!best || k.chance > best.chance || k.rise > best.rise))
      best = { ...k, source: s.name };
  }
  return best;
}

/** The catalogues: one tier higher for this type, not stacking. */
export function craftTierBonus(state: GameState, hiker: Hiker, type: ItemType): number {
  const ctx = queryContext(state, hiker);
  return Math.max(
    0,
    ...effectSourcesFor(state, hiker).map((s) => s.hooks.craftTierBonus?.(type, ctx) ?? 0),
  );
}

/** How many cards of this hiker's deal are greyed out (Fatigued), the most any source says. */
export function tiredCards(state: GameState, hiker: Hiker, deal: 'scavenge' | 'craft'): number {
  const ctx = queryContext(state, hiker);
  return Math.max(
    0,
    ...effectSourcesFor(state, hiker).map((s) => s.hooks.tiredCards?.(deal, ctx) ?? 0),
  );
}

/** This hiker revealed a challenge on a tile (Prepper II rolls to drop it a tier). */
export function fireRevealChallenge(state: GameState, hiker: Hiker, tileId: TileId): void {
  const ctx = effectContext(state, hiker);
  for (const s of effectSourcesFor(state, hiker)) s.hooks.onRevealChallenge?.({ tileId }, ctx);
}

/** The free moves this hiker's traits give for a move between these tiles, unused so far. */
export function traitFreeMoves(
  state: GameState,
  hiker: Hiker,
  fromTileId: TileId,
  toTileId: TileId,
): { source: string; move: TraitFreeMove }[] {
  const ctx = queryContext(state, hiker);
  const out: { source: string; move: TraitFreeMove }[] = [];
  const left = (move: TraitFreeMove) =>
    move.unlimited || ctx.used(hiker, move.key, move.per) < (move.uses ?? 1);
  for (const source of effectSourcesFor(state, hiker)) {
    const move = source.hooks.freeMove?.({ fromTileId, toTileId }, ctx);
    if (move && left(move)) out.push({ source: source.name, move });
  }
  // Ones others give them, wherever they are (Super Trooper, level 3).
  for (const other of state.hikers) {
    if (other.id === hiker.id || other.status === 'abandoned') continue;
    const sources = effectSourcesFor(state, other).filter((s) => s.hooks.partyFreeMove);
    if (!sources.length) continue;
    const octx = queryContext(state, other);
    for (const source of sources) {
      const move = source.hooks.partyFreeMove?.({ fromTileId, toTileId }, hiker, octx);
      if (move && left(move)) out.push({ source: source.name, move });
    }
  }
  return out;
}

/**
 * The hikers a Move All doesn't use the turn of, and what keeps it (Super
 * Trooper across a paved line). Asked of everyone still on the hike.
 */
export function moveAllKeeps(
  state: GameState,
  e: { line: Line; group: readonly HikerId[]; leaderId: HikerId },
): Map<HikerId, string> {
  const out = new Map<HikerId, string>();
  for (const h of state.hikers) {
    if (h.status !== 'active' && h.status !== 'checkedIn') continue;
    const sources = effectSourcesFor(state, h).filter((s) => s.hooks.moveAllTurns);
    if (!sources.length) continue;
    const ctx = effectContext(state, h);
    for (const source of sources) {
      for (const id of source.hooks.moveAllTurns?.(e, ctx) ?? []) {
        if (!out.has(id)) out.set(id, source.name);
      }
    }
  }
  return out;
}

/** How many more resources a ranger station wants for this party (Supply and Demand II). */
export function marketHighExtra(state: GameState): number {
  let n = 0;
  for (const h of state.hikers) {
    if (h.status === 'abandoned') continue;
    const ctx = queryContext(state, h);
    for (const source of effectSourcesFor(state, h)) {
      for (const m of asList(source.hooks.modifyCapacity?.({ key: 'market.high' }, ctx))) {
        n += m.flat ?? 0;
      }
    }
  }
  return Math.max(0, n);
}

/** Resources a hiker gained didn't all fit (Surplus Seller). */
export function fireNoRoom(state: GameState, hiker: Hiker, count: number): void {
  if (count <= 0 || hiker.status === 'abandoned') return;
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) source.hooks.onNoRoom?.({ count }, ctx);
}

/**
 * Every gain since this event that didn't all fit, each heard once (Surplus
 * Seller; 55, section 30). Run after every action, so it catches every kind
 * of gain: a `gained` line's `noRoom` (challenges, crates, opportunities) and
 * a scavenge's `left` (a card taken with too little room).
 */
export function fireNoRoomSince(state: GameState, fromEventId: number): void {
  const over: { hikerId: HikerId; count: number }[] = [];
  for (const e of state.log) {
    if (e.id < fromEventId) continue;
    if (e.kind === 'gained' && e.hikerId && (e.noRoom ?? 0) > 0) {
      over.push({ hikerId: e.hikerId, count: e.noRoom ?? 0 });
    } else if (e.kind === 'scavenge' && (e.left ?? 0) > 0) {
      over.push({ hikerId: e.hikerId, count: e.left ?? 0 });
    }
  }
  for (const { hikerId, count } of over) {
    const h = state.hikers.find((x) => x.id === hikerId);
    if (h) fireNoRoom(state, h, count);
  }
}

/** A hiker dropped an item (Long Distance Logistics). */
export function fireDrop(state: GameState, hiker: Hiker, item: ItemInstance): void {
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) source.hooks.onDrop?.({ item }, ctx);
}

/** A toggle step was switched on: its own sources hear of it (Academic Weapon). */
export function fireSwitchOn(
  state: GameState,
  hiker: Hiker,
  isOfChain: (id: string) => boolean,
): void {
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) {
    if (isOfChain(source.id)) source.hooks.onSwitchOn?.(ctx);
  }
}

/** Does something waive the Energy of this cost (Boss Mode II, off)? Rolls now. */
export function waivesEnergy(state: GameState, hiker: Hiker, cause: string): string | undefined {
  const ctx = effectContext(state, hiker);
  return effectSourcesFor(state, hiker).find((s) => s.hooks.waiveEnergy?.({ cause }, ctx))?.name;
}

/** What keeps a challenge or night event from taking this from a hiker's pack (Carrier Dog III). */
export function packGuardedBy(
  state: GameState,
  hiker: Hiker,
  what: 'take' | 'wear',
): string | undefined {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).find((s) => s.hooks.guardsPack?.(what, ctx))?.name;
}

/** Does something waive the Appetite of this cost (Never Hungry's chance)? Rolls now. */
export function waivesAppetite(state: GameState, hiker: Hiker, cause: string): string | undefined {
  const ctx = effectContext(state, hiker);
  return effectSourcesFor(state, hiker).find((s) => s.hooks.waiveAppetite?.({ cause }, ctx))?.name;
}

/**
 * Does the hiker leading a Move All make one hiker's part of it free (Just
 * Around the Next Corner)? Rolls now, once for each hiker in the group.
 */
export function waivesForGroup(
  state: GameState,
  leader: Hiker,
  payerId: HikerId,
): string | undefined {
  const ctx = effectContext(state, leader);
  return effectSourcesFor(state, leader).find((s) => s.hooks.waiveForGroup?.({ payerId }, ctx))
    ?.name;
}

/** How far a hiker can hand this kind of thing over, as sender or receiver (0: same tile). */
export function giveReach(
  state: GameState,
  hiker: Hiker,
  what: GiveKind,
  role: 'sender' | 'receiver',
): number {
  const ctx = queryContext(state, hiker);
  let best = 0;
  for (const s of effectSourcesFor(state, hiker)) {
    best = Math.max(best, s.hooks.giveReach?.({ what, role }, ctx) ?? 0);
  }
  return best;
}

/** The tag of what lets `from` hand this to `to` from another tile, if it has one (EXPRESS). */
export function giveTag(
  state: GameState,
  from: Hiker,
  to: Hiker,
  what: GiveKind,
): string | undefined {
  if (from.tileId === to.tileId) return undefined;
  const away = tileDistance(state.section, from.tileId, to.tileId);
  for (const [hiker, role] of [
    [from, 'sender'],
    [to, 'receiver'],
  ] as const) {
    const ctx = queryContext(state, hiker);
    const found = effectSourcesFor(state, hiker).find(
      (s) => s.hooks.giveTag && (s.hooks.giveReach?.({ what, role }, ctx) ?? 0) >= away,
    );
    if (found) return found.hooks.giveTag;
  }
  return undefined;
}

/** The largest of a numeric hook across a hiker's sources (0 when none). */
function mostOf(state: GameState, hiker: Hiker, hook: 'watchReach' | 'bringReach'): number {
  const ctx = queryContext(state, hiker);
  let best = 0;
  for (const s of effectSourcesFor(state, hiker)) best = Math.max(best, s.hooks[hook]?.(ctx) ?? 0);
  return best;
}

/** How many lines away this hiker's watch reaches (0: their own tile) (Lookout). */
export const watchReach = (state: GameState, hiker: Hiker) => mostOf(state, hiker, 'watchReach');

/** How many tiles away Move All can bring hikers from (0: the same tile) (Sherpa). */
export const bringReach = (state: GameState, hiker: Hiker) => mostOf(state, hiker, 'bringReach');

/** The Energy a hiker's Move All costs instead of Appetite, if anything says so (Puller). */
export function pullsGroup(
  state: GameState,
  hiker: Hiker,
): { energy: number; source: string; everyone: boolean } | undefined {
  const ctx = queryContext(state, hiker);
  for (const s of effectSourcesFor(state, hiker)) {
    const pull = s.hooks.pullsGroup?.(ctx);
    if (pull === undefined) continue;
    // Leash Puller: nobody in the group pays Appetite, not just the leader.
    return typeof pull === 'number'
      ? { energy: pull, source: s.name, everyone: false }
      : { energy: pull.energy, source: s.name, everyone: true };
  }
  return undefined;
}

/**
 * The leader's chance that a hiker they bring costs no Appetite (Leash
 * Puller II and III, off), and the hiker's own (Experienced Traveler II).
 * Rolls now, once per brought hiker.
 */
export function broughtWaivers(
  state: GameState,
  leader: Hiker,
  brought: Hiker,
  /** How many the leader brings this time. */
  count = 1,
): { appetite?: string; keepAction?: string } {
  const out: { appetite?: string; keepAction?: string } = {};
  const lctx = effectContext(state, leader);
  for (const s of effectSourcesFor(state, leader)) {
    const w = s.hooks.broughtWaive?.({ hikerId: brought.id, count }, lctx);
    if (w?.appetite) out.appetite ??= s.name;
    if (w?.keepAction) out.keepAction ??= s.name;
  }
  const own = effectContext(state, brought);
  for (const s of effectSourcesFor(state, brought)) {
    if (!out.appetite && s.hooks.waiveWhenBrought?.(own)) out.appetite = s.name;
  }
  return out;
}

/** What a hiker can use in place of other resources when crafting this type (Garbage Connoisseur). */
export function recipeSubs(state: GameState, hiker: Hiker, type: ItemType): RecipeSubs | undefined {
  const ctx = queryContext(state, hiker);
  for (const s of effectSourcesFor(state, hiker)) {
    const subs = s.hooks.recipeSubs?.(type, ctx);
    if (subs) return subs;
  }
  return undefined;
}

/** Are the nodes around this hiker shown (Scout)? */
export function revealsAdjacent(state: GameState, hiker: Hiker): boolean {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).some((s) => s.hooks.revealsAdjacent?.(ctx));
}

/** Does no card trigger for this hiker right now (Trespasser)? */
export function skipsChallenges(state: GameState, hiker: Hiker): boolean {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).some((s) => s.hooks.skipsChallenges?.(ctx));
}

/** A new biome has begun: every hiker still hiking hears of it (Prepared, Tactical). */
export function fireBiomeStart(state: GameState): void {
  for (const hiker of state.hikers) {
    if (hiker.status !== 'active') continue;
    const ctx = effectContext(state, hiker);
    for (const source of effectSourcesFor(state, hiker)) source.hooks.onBiomeStart?.(ctx);
  }
}

// ── Utility trait questions (Phase 10a) ────────────────────────────────────

/**
 * A hiker took a scavenge card: their own sources hear of it (Pockets,
 * Generous), then everyone else on the tile (Dog Mom).
 */
export function fireScavenged(
  state: GameState,
  hiker: Hiker,
  e: { tileId: TileId; node?: NodeType },
): void {
  const own = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) source.hooks.onScavenged?.(e, own);
  for (const other of hikersOnTile(state, e.tileId)) {
    if (other.id === hiker.id) continue;
    const ctx = effectContext(state, other);
    for (const source of effectSourcesFor(state, other)) {
      source.hooks.onTileScavenged?.({ scavengerId: hiker.id, ...e }, ctx);
    }
  }
}

/** A hiker used a tool (German Efficiency); `last`: its last use (Recycler). */
export function fireToolUse(state: GameState, hiker: Hiker, itemId: ItemId, last = false): void {
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) {
    source.hooks.onToolUse?.({ itemId, ...(last ? { last } : {}) }, ctx);
  }
}

/**
 * Before a hiker's Morale type gives or takes at a phase's end: every source
 * on their tile is asked once (Therapist rolls), and the first that keeps
 * them from losing Morale to it is returned, with whose it is.
 */
export function moraleTypeKeeper(
  state: GameState,
  target: Hiker,
): { name: string; hikerId: HikerId } | undefined {
  if (target.status !== 'active') return undefined;
  let keeper: { name: string; hikerId: HikerId } | undefined;
  for (const other of hikersOnTile(state, target.tileId)) {
    const sources = effectSourcesFor(state, other).filter((s) => s.hooks.onMoraleTypeCheck);
    if (!sources.length) continue;
    const ctx = effectContext(state, other);
    for (const source of sources) {
      if (source.hooks.onMoraleTypeCheck?.({ targetId: target.id }, ctx)) {
        keeper ??= { name: source.name, hikerId: other.id };
      }
    }
  }
  return keeper;
}

/**
 * A hiker Sits by the Fire: 1 XP (action XP, under the row rule), then the
 * traits that listen (Singer, Chatty, Storyteller, Comedian, Bah Humbug).
 * The action itself is src/engine/actions/fire.ts (Phase 12c).
 */
export function fireSitByFire(state: GameState, hiker: Hiker): void {
  gainXp(state, hiker, BALANCE.xp.fire, 'fire', 'Sat by the fire');
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) source.hooks.onSitByFire?.(ctx);
  // Everyone else on the tile hears of it (Bah Humbug).
  for (const other of hikersOnTile(state, hiker.tileId)) {
    if (other.id === hiker.id) continue;
    const octx = effectContext(state, other);
    for (const source of effectSourcesFor(state, other)) {
      source.hooks.onTileSitByFire?.({ sitterId: hiker.id }, octx);
    }
  }
}

/** Whether this hiker gains the fire's Morale with nobody else there (Substitute Friend). */
export function hasFireCompany(state: GameState, hiker: Hiker): boolean {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).some((s) => s.hooks.fireCompany?.(ctx));
}

/** How far this hiker's fire counts as company (Scarlet's Fireside: 1); 0 for most. */
export function fireReachOf(state: GameState, hiker: Hiker): number {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).reduce(
    (n, s) => Math.max(n, s.hooks.fireReach?.(ctx) ?? 0),
    0,
  );
}

/** When this hiker gains Morale by the fire, everyone on their tile does (Fireside level 2). */
export function sharesFire(state: GameState, hiker: Hiker): boolean {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).some((s) => s.hooks.fireShare?.(ctx));
}

/** Sitting by the fire doesn't use this hiker's action (Fire Keeper). */
export function firesFree(state: GameState, hiker: Hiker): boolean {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).some((s) => s.hooks.sitsByFireFree?.(ctx));
}

/** How many bites this hiker eats at once (Food Fiend: 2). */
export function bitesAtOnce(state: GameState, hiker: Hiker): number {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).reduce(
    (n, s) => Math.max(n, s.hooks.eatsBites?.(ctx) ?? 1),
    1,
  );
}

/** An amount a source adds, and whose ("+1 from Food Fiend"; 59, section 16). */
export interface SourcedAmount {
  n: number;
  source: string;
}

/** Each source's amount from one hook, the ones that add something. */
function sourcedAmounts(
  state: GameState,
  hiker: Hiker,
  ask: (hooks: Hooks, ctx: QueryContext) => number | undefined,
): SourcedAmount[] {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker)
    .map((s) => ({ n: ask(s.hooks, ctx) ?? 0, source: s.name }))
    .filter((a) => a.n !== 0);
}

const sum = (parts: readonly SourcedAmount[]) => parts.reduce((n, p) => n + p.n, 0);

/** More Appetite each time this hiker eats (Food Fiend), by source. */
export const eatBonusParts = (
  state: GameState,
  hiker: Hiker,
  item?: ItemInstance,
): SourcedAmount[] => sourcedAmounts(state, hiker, (hooks, ctx) => hooks.eatBonus?.(ctx, item));

/** More Appetite from a food's last bite (Food Fiend level 3, Garfield III), by source. */
export const lastBiteParts = (state: GameState, hiker: Hiker): SourcedAmount[] =>
  sourcedAmounts(state, hiker, (hooks, ctx) => hooks.lastBiteBonus?.(ctx));

/** More Appetite each time this hiker eats (Food Fiend). */
export const eatBonus = (state: GameState, hiker: Hiker): number =>
  sum(eatBonusParts(state, hiker));

/** More Appetite from a food's last bite (Food Fiend level 3). */
export const lastBiteBonus = (state: GameState, hiker: Hiker): number =>
  sum(lastBiteParts(state, hiker));

/** Energy from a nap in the day (Day Napper), or undefined for the usual sleep Energy. */
export function dayNapEnergy(state: GameState, hiker: Hiker): number | undefined {
  const ctx = queryContext(state, hiker);
  let best: number | undefined;
  for (const s of effectSourcesFor(state, hiker)) {
    const n = s.hooks.dayNapEnergy?.(ctx);
    if (n !== undefined) best = Math.max(best ?? 0, n);
  }
  return best;
}

/** The extra Morale a hiker gains by the fire (Fire Kindling on their tile). */
export function fireMoraleBonus(state: GameState, hiker: Hiker): number {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).reduce(
    (n, s) => n + (s.hooks.fireMoraleBonus?.(ctx) ?? 0),
    0,
  );
}

/** The stat a night without sleep costs this hiker (Energy, or Appetite for a Nocturnal one). */
export function noSleepStat(state: GameState, hiker: Hiker): StatName {
  const ctx = queryContext(state, hiker);
  for (const s of effectSourcesFor(state, hiker)) {
    const stat = s.hooks.noSleepStat?.(ctx);
    if (stat) return stat;
  }
  return 'energy';
}

/** The trait that makes tonight's missed sleep cost this hiker nothing, if one does (Nocturnal II). */
export function waivesNoSleep(state: GameState, hiker: Hiker): string | undefined {
  const ctx = effectContext(state, hiker);
  return effectSourcesFor(state, hiker).find((s) => s.hooks.skipsNoSleep?.(ctx))?.name;
}

/** Can this hiker Sleep in the day (Day Napper)? */
export function sleepsByDay(state: GameState, hiker: Hiker): boolean {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).some((s) => s.hooks.sleepsByDay?.(ctx));
}

/**
 * The highest tier a hiker's traits let them craft this type at (0 for none).
 * `withTraits`: as it would be with a plush's traits on (Golden Crafter at
 * Very low Stuffing; 56, section 24), to say why a craft is refused.
 */
export function traitCraftTier(
  state: GameState,
  hiker: Hiker,
  type: ItemType,
  withTraits = false,
): number {
  const ctx = queryContext(state, hiker);
  const sources = effectSourcesFor(state, hiker);
  if (withTraits && traitsOff(hiker)) sources.push(...traitSourcesFor(state, hiker));
  let best = 0;
  for (const s of sources) best = Math.max(best, s.hooks.craftTier?.(type, ctx) ?? 0);
  return best;
}

/**
 * The highest Quality this hiker can craft an item of this type and tier at
 * (37-item-tiers.md, section 3): the lowest limit any source sets (Gdog's
 * Chef Path, Wink's Architect Path); 5 when none does.
 */
export function craftQualityLimit(
  state: GameState,
  hiker: Hiker,
  type: ItemType,
  tier: number,
): number {
  // Traits' limits are on the tiers traits give (58, section 12.2): a tier the hiker
  // crafts on their own (learned by crafting) has none.
  if (type !== 'present' && tier <= ownTier(hiker, type)) return 5;
  const ctx = queryContext(state, hiker);
  let limit = 5;
  for (const s of effectSourcesFor(state, hiker)) {
    const l = s.hooks.craftQualityLimit?.({ type, tier }, ctx);
    if (l !== undefined) limit = Math.min(limit, l);
  }
  return limit;
}

/** Does anyone in the party make one item at each shop free (Thrifty)? */
export function partyGetsFreeItem(state: GameState): boolean {
  return state.hikers.some((h) => {
    if (h.status !== 'active' && h.status !== 'checkedIn') return false;
    const ctx = queryContext(state, h);
    return effectSourcesFor(state, h).some((s) => s.hooks.freeShopItem?.(ctx));
  });
}

// ── Holiday hikers (Nov 20 update) ─────────────────────────────────────────

/** Does something keep the bite this hiker is eating from being used up (Feaster IV)? Rolls now. */
export function keepsBite(state: GameState, hiker: Hiker, item: ItemInstance): boolean {
  const ctx = effectContext(state, hiker);
  return effectSourcesFor(state, hiker).some((s) => s.hooks.keepsBite?.({ item }, ctx));
}

/** Does anyone keep this eater from an Advent Chocolate's bad condition (Advent Calendar III)? */
export function sparedBadChocolate(state: GameState, eater: Hiker): boolean {
  return state.hikers.some((h) => {
    if (h.status === 'abandoned') return false;
    const ctx = queryContext(state, h);
    return effectSourcesFor(state, h).some((s) => s.hooks.sparesBadChocolate?.(eater, ctx));
  });
}

/** What a Stinky hiker gives the others on their tile instead of taking Morale (Pheromones, on). */
export function sweetStink(
  state: GameState,
  hiker: Hiker,
): { source: string; morale: number; energy: number } | undefined {
  const ctx = queryContext(state, hiker);
  for (const s of effectSourcesFor(state, hiker)) {
    const gives = s.hooks.sweetensStink?.(ctx);
    if (gives) return { source: s.name, ...gives };
  }
  return undefined;
}

/**
 * The Luck a hiker's Morale gives them: the usual, or their own curve
 * (Rotten). Read from their traits alone, since every other source is worked
 * out after it.
 */
export function moraleLuckOf(state: GameState, hiker: Hiker): number {
  const usual = moraleLuck(hiker.stats.morale);
  if (!hiker.slots.some((s) => s.traitId && TRAITS[s.traitId]?.hooks?.bendsMoraleLuck)) {
    return usual;
  }
  if (traitsOff(hiker)) return usual;
  const ctx = queryContext(state, hiker);
  for (const s of traitSourcesFor(state, hiker)) {
    const own = s.hooks.bendsMoraleLuck?.(hiker.stats.morale, ctx);
    if (own !== undefined) return own;
  }
  return usual;
}

/** The Presents this hiker's steps teach them to make, in the steps' order (85, section 2.1). */
export function presentRecipesFor(state: GameState, hiker: Hiker): PresentRecipe[] {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).flatMap((s) => [...(s.hooks.presentRecipes?.(ctx) ?? [])]);
}

/** How this hiker opens this Present: every source's say, added up (the least Energy, the best Quality). */
export function presentOpening(
  state: GameState,
  hiker: Hiker,
  present: PresentInside,
): PresentOpening & { flips: number; keeps: number } {
  const ctx = queryContext(state, hiker);
  const out: PresentOpening & { flips: number; keeps: number } = { flips: 0, keeps: 0 };
  for (const s of effectSourcesFor(state, hiker)) {
    const o = s.hooks.opensPresent?.({ present }, ctx);
    if (!o) continue;
    out.flips += o.flips ?? 0;
    out.keeps += o.keeps ?? 0;
    if (o.energy !== undefined) out.energy = Math.min(out.energy ?? Infinity, o.energy);
    if (o.quality && o.quality > (out.quality ?? 0)) out.quality = o.quality;
    if (o.blocked) out.blocked ??= o.blocked;
  }
  return out;
}

/** This hiker opened a Present: their own sources hear of it (Present Peeker, Slop Lover II). */
export function firePresentOpened(state: GameState, hiker: Hiker, present: PresentInside): void {
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) {
    source.hooks.onPresentOpened?.({ present }, ctx);
  }
}

/** Why this hiker won't give or trade this item to other hikers, if they won't (Two Sizes Too Small). */
export function keepsItemsReason(
  state: GameState,
  hiker: Hiker,
  item: ItemInstance,
): string | undefined {
  const ctx = queryContext(state, hiker);
  for (const s of effectSourcesFor(state, hiker)) {
    const reason = s.hooks.keepsItems?.(item, ctx);
    if (reason) return reason;
  }
  return undefined;
}

// ── Events ─────────────────────────────────────────────────────────────────

/**
 * Is this source still there? An earlier one in the same pass may have
 * injured the hiker, and an injury clears every bad condition (95, section
 * 2): a condition it cleared doesn't get its turn.
 */
const stillOn = (hiker: Hiker, source: EffectSource): boolean =>
  !source.id.startsWith('condition:') ||
  hiker.conditions.some((c) => source.id === `condition:${c.id}`);

export function fireHook(state: GameState, hiker: Hiker, name: EventHookName): void {
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) {
    if (stillOn(hiker, source)) source.hooks[name]?.(ctx);
  }
}

export function fireMove(state: GameState, hiker: Hiker, e: MoveHookEvent): void {
  // Remembered for the traits about staying put or not moving (Slow and Steady, Wanderlust).
  tally(state, hiker, 'moved', 1, 'phase');
  hiker.lastMovedDay = state.day;
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) source.hooks.onMove?.(e, ctx);
  // Everyone else in the party hears of it too (Just Around the Next Corner).
  for (const other of state.hikers) {
    if (other.id === hiker.id || (other.status !== 'active' && other.status !== 'checkedIn')) {
      continue;
    }
    const octx = effectContext(state, other);
    for (const source of effectSourcesFor(state, other)) {
      source.hooks.onPartyMove?.({ ...e, hikerId: hiker.id }, octx);
    }
  }
  fireAction(state, hiker, {
    kind: 'move',
    role: e.role,
    tileId: e.to,
    from: e.from,
    ...(e.group ? { group: e.group } : {}),
  });
}

/** A hiker did something: their own sources hear of it (Action, Traveler, Simple Pleasures). */
export function fireAction(state: GameState, hiker: Hiker, e: ActionHookEvent): void {
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) source.hooks.onAction?.(e, ctx);
  // Everyone else on the tile where it happened hears of it too (Always Awake II).
  // A move happens where it set off from: whoever is still there, and whoever went along.
  const there =
    e.from === undefined
      ? hikersOnTile(state, e.tileId)
      : state.hikers.filter(
          (h) =>
            h.status === 'active' && (h.tileId === e.from || (e.group?.includes(h.id) ?? false)),
        );
  for (const other of there) {
    if (other.id === hiker.id) continue;
    const octx = effectContext(state, other);
    for (const source of effectSourcesFor(state, other)) {
      source.hooks.onTileAction?.({ ...e, hikerId: hiker.id }, octx);
    }
  }
  // And anyone in the party, wherever they are (Dictator).
  for (const other of state.hikers) {
    if (other.id === hiker.id || (other.status !== 'active' && other.status !== 'checkedIn')) {
      continue;
    }
    const sources = effectSourcesFor(state, other).filter((s) => s.hooks.onPartyAction);
    if (!sources.length) continue;
    const octx = effectContext(state, other);
    for (const source of sources) source.hooks.onPartyAction?.({ ...e, hikerId: hiker.id }, octx);
  }
}

/**
 * A challenge was passed or failed by these hikers: everyone on the tile
 * hears of it (Thrill-Seeker for their own, Soccer Mom for anyone's).
 */
export function fireChallengeResult(
  state: GameState,
  tileId: TileId,
  e: ChallengeResultEvent,
): void {
  for (const hiker of hikersOnTile(state, tileId)) {
    const ctx = effectContext(state, hiker);
    for (const source of effectSourcesFor(state, hiker)) source.hooks.onChallengeResult?.(e, ctx);
  }
}

/**
 * The total change to a stat change from the hiker's sources. A blocked loss
 * becomes 0. It runs as the change happens (stats.ts), so a chance to block
 * it (Peacekeeper) is rolled here.
 */
export function adjustStatChange(state: GameState, hiker: Hiker, q: StatChangeQuery): number {
  const ctx = queryContext(state, hiker);
  let delta = q.delta;
  let blocked = false;
  let chance = 0;
  const take = (m: StatChangeModifier | undefined) => {
    if (!m) return;
    delta += m.add ?? 0;
    if (m.blockLoss) blocked = true;
    if (m.blockChance) chance = Math.max(chance, m.blockChance);
  };
  for (const source of effectSourcesFor(state, hiker))
    take(source.hooks.modifyStatChange?.(q, ctx));
  // Someone on the tile can change it too (Show Girl).
  if (hiker.status === 'active') {
    for (const other of hikersOnTile(state, hiker.tileId)) {
      const octx = queryContext(state, other);
      for (const source of effectSourcesFor(state, other)) {
        take(source.hooks.modifyTileStatChange?.({ ...q, target: hiker }, octx));
      }
    }
  }
  // Adding can't flip a loss into a gain, or the other way.
  if (q.delta < 0) delta = Math.min(0, delta);
  if (q.delta > 0) delta = Math.max(0, delta);
  if (!blocked && chance > 0 && delta < 0) blocked = chance >= 1 || roll(state.rng, chance);
  return blocked && delta < 0 ? 0 : delta;
}

/**
 * Where a gain to this stat goes instead, and the source that sends it there
 * (Catsumer: Appetite as Energy). The first source that says wins.
 */
export function gainRedirect(
  state: GameState,
  hiker: Hiker,
  stat: StatName,
): { stat: StatName; source: string } | undefined {
  const ctx = queryContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) {
    const to = source.hooks.gainsAs?.(stat, ctx);
    if (to && to !== stat) return { stat: to, source: source.name };
  }
  return undefined;
}

/** Every change the hiker's sources make to a stat's maximum. */
export function statMaxModifiers(
  state: GameState,
  hiker: Hiker,
  stat: StatName,
): StatMaxModifier[] {
  const ctx = queryContext(state, hiker);
  const out: StatMaxModifier[] = [];
  for (const source of effectSourcesFor(state, hiker)) {
    const m = source.hooks.modifyStatMax?.(stat, ctx);
    if (m) out.push(m);
  }
  return out;
}

export function fireStatChange(
  state: GameState,
  hiker: Hiker,
  e: { stat: StatName; from: number; to: number; cause: string },
): void {
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) source.hooks.onStatChange?.(e, ctx);
}

/** A new phase has started (Dog Socks, Sleepy Socks). Active hikers only. */
export function firePhaseStart(state: GameState): void {
  for (const hiker of state.hikers) {
    // Stat changes waiting for this phase (LaCroix's −1 Energy).
    const later = hiker.later;
    if (later) {
      delete hiker.later;
      if (hiker.status === 'active' || hiker.status === 'passedOut') {
        for (const c of later) changeStat(state, hiker, c.stat, c.n, c.cause);
      }
    }
    if (hiker.status !== 'active') continue;
    const ctx = effectContext(state, hiker);
    for (const source of effectSourcesFor(state, hiker)) {
      source.hooks.onPhaseStart?.({ phase: state.phase }, ctx);
    }
  }
}

/** What the player picks after an ability's choice (Rule Changer: what the tile's challenge becomes). */
export function abilityOptions(
  state: GameState,
  hiker: Hiker,
  abilityId: string,
  choice: string,
): AbilityChoice[] {
  const found = abilitiesFor(state, hiker).find((a) => a.ability.id === abilityId);
  return found?.ability.optionsFor?.(queryContext(state, hiker), choice) ?? [];
}

/**
 * A minigame challenge opened with these hikers in it: does a trait pass it
 * for everyone without playing (Minigame Master)?
 */
export function fireMinigameOpen(
  state: GameState,
  hikers: readonly Hiker[],
  tileId: TileId,
): boolean {
  for (const hiker of hikers) {
    const ctx = effectContext(state, hiker);
    for (const source of effectSourcesFor(state, hiker)) {
      if (source.hooks.onMinigameOpen?.({ tileId }, ctx)) return true;
    }
  }
  return false;
}

/**
 * Prepare slots that cost nothing in a minigame challenge with these hikers
 * (Rule Changer II), and whose they are. The most any one hiker gives.
 */
export function freePrepareSlots(
  state: GameState,
  hikers: readonly Hiker[],
  game?: string,
): { count: number; who: string } | undefined {
  let best: { count: number; who: string } | undefined;
  const e = { ...(game ? { game } : {}), hikerIds: hikers.map((h) => h.id) };
  for (const hiker of hikers) {
    const ctx = queryContext(state, hiker);
    for (const source of effectSourcesFor(state, hiker)) {
      const count = source.hooks.freePrepareSlots?.(ctx, e) ?? 0;
      if (count > (best?.count ?? 0)) best = { count, who: hiker.name };
    }
  }
  return best;
}

/** A hiker took a scavenge card (Jeans and Pajamas wear). */
export function fireScavenge(state: GameState, hiker: Hiker, tileId: TileId): void {
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) source.hooks.onScavenge?.({ tileId }, ctx);
}

/**
 * Someone ate a bite: every hiker on their tile hears of it (Soup Socks), and
 * which bites they were (Food Finished).
 */
export function fireTileEat(
  state: GameState,
  eater: Hiker,
  itemId: ItemId,
  bites?: TileEatEvent['bites'],
): void {
  const e: TileEatEvent = { eaterId: eater.id, itemId, ...(bites ? { bites } : {}) };
  for (const hiker of hikersOnTile(state, eater.tileId)) {
    if (hiker.status !== 'active') continue;
    const ctx = effectContext(state, hiker);
    for (const source of effectSourcesFor(state, hiker)) {
      source.hooks.onTileEat?.(e, ctx);
    }
  }
}

/**
 * How much less likely a hiker is to be hit tonight, in percent: from anyone
 * on their tile (Disco Harness, Snores) and anyone whose step covers them
 * (Guard Dog, Chatter). Several shields multiply (44-phase-12g.md, section
 * 13): 50% and 50% leave a quarter of the chance.
 */
export function nightShield(state: GameState, hiker: Hiker): number {
  let left = 1;
  const take = (pct: number | undefined) => {
    if (pct && pct > 0) left *= 1 - Math.min(100, pct) / 100;
  };
  for (const other of state.hikers) {
    if (other.status === 'abandoned') continue;
    const ctx = queryContext(state, other);
    const here = other.tileId === hiker.tileId;
    for (const source of effectSourcesFor(state, other)) {
      if (here) take(source.hooks.nightShield?.(ctx));
      take(source.hooks.nightShieldFor?.(hiker, ctx));
    }
  }
  return Math.round((1 - left) * 1000) / 10;
}

/**
 * What a hiker's night event chance is multiplied by tonight (Troublemaker):
 * every active hiker's answer, multiplied together; 1 when nobody changes it.
 */
export function nightChanceMultiplier(state: GameState, hiker: Hiker): number {
  let x = 1;
  for (const other of state.hikers) {
    if (other.status !== 'active') continue;
    const ctx = queryContext(state, other);
    for (const source of effectSourcesFor(state, other)) {
      const m = source.hooks.nightChanceFor?.(hiker, ctx);
      if (m !== undefined && m >= 0) x *= m;
    }
  }
  return x;
}

/** How many lines away this hiker's Move reaches (Shifty II); 1 for everyone else. */
export function moveReach(state: GameState, hiker: Hiker): number {
  const ctx = queryContext(state, hiker);
  return Math.max(1, ...effectSourcesFor(state, hiker).map((s) => s.hooks.moveReach?.(ctx) ?? 1));
}

/**
 * Does a challenge's card stay on its tile, face up, once these hikers have
 * faced it (Shifty)? Any hiker's "no" wins over a "yes" (Hidden, level 2).
 */
export function challengeStays(
  state: GameState,
  e: { tileId: TileId; hikerIds: readonly HikerId[]; passedIds: readonly HikerId[] },
): boolean {
  let keep = false;
  for (const id of e.hikerIds) {
    const h = state.hikers.find((x) => x.id === id);
    if (!h) continue;
    const ctx = queryContext(state, h);
    for (const source of effectSourcesFor(state, h)) {
      const says = source.hooks.keepsChallenge?.(e, ctx);
      if (says === false) return false;
      if (says) keep = true;
    }
  }
  return keep;
}

/** Does this hiker sit out challenges that open with them (Hidden)? What does it, and the line. */
export function hidesFrom(
  state: GameState,
  hiker: Hiker,
): { source: string; line: string } | undefined {
  const ctx = queryContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) {
    const line = source.hooks.hidesFrom?.(ctx);
    if (line) return { source: source.name, line };
  }
  return undefined;
}

/** Skill points each level-up roll gets on top (Wise III), from anyone still hiking. */
export function levelRollBonus(state: GameState, p: PlayerIndex = 0): number {
  let n = 0;
  for (const h of state.hikers) {
    // In co-op a hiker's bonus is their own player's (97, section 7).
    if (h.status === 'abandoned' || (state.coop && playerOf(state, h.id) !== p)) continue;
    const ctx = queryContext(state, h);
    for (const source of effectSourcesFor(state, h)) n += source.hooks.levelRollBonus?.(ctx) ?? 0;
  }
  return n;
}

/** Why this hiker's toggle can't be switched back on yet (Fluff Armor after it's used). */
export function toggleHeldOff(state: GameState, hiker: Hiker, stepId: string): string | undefined {
  const ctx = queryContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) {
    const reason = source.hooks.holdsToggleOff?.(stepId, ctx);
    if (reason) return reason;
  }
  return undefined;
}

/**
 * A minigame challenge some hikers failed: the ones whose take is waived
 * (Fluff Armor). Every hiker in the party is asked; each step decides whom it
 * covers.
 */
export function waivedFailures(
  state: GameState,
  e: { failed: readonly HikerId[]; order: readonly HikerId[]; tileId: TileId },
): Set<HikerId> {
  const out = new Set<HikerId>();
  if (!e.failed.length) return out;
  for (const h of state.hikers) {
    if (h.status !== 'active') continue;
    const ctx = effectContext(state, h);
    for (const source of effectSourcesFor(state, h)) {
      for (const id of source.hooks.waiveFailures?.(e, ctx) ?? []) out.add(id);
    }
  }
  return out;
}

/** This hiker ate the last of a food (Nugget Puker), and the maker hears when someone else eats what they made. */
export function fireFoodFinished(
  state: GameState,
  eater: Hiker,
  item: { itemId: ItemId; madeBy?: HikerId },
): void {
  const ctx = effectContext(state, eater);
  for (const source of effectSourcesFor(state, eater)) {
    source.hooks.onFoodFinished?.({ itemId: item.itemId }, ctx);
  }
}

/** Someone ate a bite of something another hiker made (Nugget Puker III). */
export function fireMadeEaten(
  state: GameState,
  eater: Hiker,
  item: { itemId: ItemId; madeBy?: HikerId },
): void {
  const maker = item.madeBy ? state.hikers.find((h) => h.id === item.madeBy) : undefined;
  if (!maker || maker.id === eater.id) return;
  const ctx = effectContext(state, maker);
  for (const source of effectSourcesFor(state, maker)) {
    source.hooks.onMadeEaten?.({ eaterId: eater.id, itemId: item.itemId }, ctx);
  }
}

/**
 * Why an item can't leave its bag: Puked Nuggets a Nugget Puker made, until
 * Nugget Puker III. Only items of that kind stay (`staysWithMaker`): every
 * crafted item remembers its maker now (58, section 2).
 */
export function boundItemReason(
  state: GameState,
  owner: Hiker,
  item: { itemId: ItemId; madeBy?: HikerId },
): string | undefined {
  if (!item.madeBy || !ITEMS[item.itemId]?.staysWithMaker) return undefined;
  const maker = state.hikers.find((h) => h.id === item.madeBy);
  if (!maker) return undefined;
  const ctx = queryContext(state, maker);
  if (effectSourcesFor(state, maker).some((s) => s.hooks.freesMade?.(ctx))) return undefined;
  const name = ITEMS[item.itemId]?.name ?? 'That';
  return `${name} stays in ${owner.name}’s bag.`;
}

// ── Dec 9 (58-hikers-unlocks-and-crafters.md, sections 1 to 4) ─────────────

/** The hiker who made an item, if they're in the party. */
const makerOf = (state: GameState, item: { madeBy?: HikerId }): Hiker | undefined =>
  item.madeBy ? state.hikers.find((h) => h.id === item.madeBy) : undefined;

/** Hikers beat a challenge: everyone in the party hears of it, wherever they are (Soccer Player). */
export function fireChallengeBeaten(state: GameState, e: ChallengeBeatenEvent): void {
  if (!e.hikerIds.length) return;
  for (const hiker of state.hikers) {
    if (hiker.status !== 'active' && hiker.status !== 'checkedIn') continue;
    const ctx = effectContext(state, hiker);
    for (const source of effectSourcesFor(state, hiker)) source.hooks.onChallengeBeaten?.(e, ctx);
  }
}

/** This hiker's chance to sit out a challenge they land on, and whose (Tiny): the best one. */
export function sitOutChance(
  state: GameState,
  hiker: Hiker,
): { chance: number; source: string } | undefined {
  const ctx = queryContext(state, hiker);
  let best: { chance: number; source: string } | undefined;
  for (const source of effectSourcesFor(state, hiker)) {
    const chance = source.hooks.sitOutChance?.(ctx) ?? 0;
    if (chance > (best?.chance ?? 0)) best = { chance, source: source.name };
  }
  return best;
}

/** What the maker's steps change about eating something they made (Wine Tasting II). */
export function madeEat(state: GameState, eater: Hiker, item: ItemInstance): MadeEat[] {
  const maker = makerOf(state, item);
  if (!maker) return [];
  const ctx = queryContext(state, maker);
  return effectSourcesFor(state, maker).flatMap(
    (s) => s.hooks.eatMade?.({ itemId: item.itemId, eater }, ctx) ?? [],
  );
}

/** Caps added to selling this item, from its maker's steps (Wine Tasting III). */
export function madeSaleBonus(state: GameState, item: ItemInstance): number {
  const maker = makerOf(state, item);
  if (!maker) return 0;
  const ctx = queryContext(state, maker);
  return effectSourcesFor(state, maker).reduce(
    (n, s) => n + (s.hooks.madeSells?.({ itemId: item.itemId }, ctx) ?? 0),
    0,
  );
}

/** Can this hiker craft this blueprint whatever their tier: the item's own rule, or a step's. */
export function craftsAnyTier(state: GameState, hiker: Hiker, def: ItemDef): boolean {
  if (def.craftAnyTier) return true;
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).some((s) => s.hooks.blueprintAnyTier?.(def.id, ctx));
}

/** How many challenges Binoculars show when this hiker uses them, if a step says (Beautiful View). */
export function guessOptions(state: GameState, hiker: Hiker, itemId: ItemId): number | undefined {
  const ctx = queryContext(state, hiker);
  const said = effectSourcesFor(state, hiker)
    .map((s) => s.hooks.guessOptions?.(itemId, ctx))
    .filter((n): n is number => n !== undefined && n > 0);
  return said.length ? Math.min(...said) : undefined;
}

/** How many of a blueprint recipe's last spaces this crafter drops (Follows the Instructions II). */
export function blueprintDrops(state: GameState, hiker: Hiker, itemId: ItemId): number {
  const ctx = queryContext(state, hiker);
  return Math.max(
    0,
    ...effectSourcesFor(state, hiker).map((s) => s.hooks.blueprintDrops?.(itemId, ctx) ?? 0),
  );
}

/** Free NEW STOCK or ↻ at the merchant on this tile, from someone active there (Knows a Guy). */
export function freeShopRefreshes(state: GameState, tileId: TileId): number {
  let most = 0;
  for (const h of hikersOnTile(state, tileId)) {
    if (h.status !== 'active') continue;
    const ctx = queryContext(state, h);
    for (const s of effectSourcesFor(state, h)) {
      most = Math.max(most, s.hooks.freeShopRefreshes?.(ctx) ?? 0);
    }
  }
  return most;
}

/**
 * What a fail leaves out for a hiker the leader brought onto the challenge
 * by Move All, or the leader (No One Left Behind).
 */
export function failEase(
  state: GameState,
  leaderId: HikerId | undefined,
  hikerId: HikerId,
): FailEase | undefined {
  const leader = leaderId ? state.hikers.find((h) => h.id === leaderId) : undefined;
  if (!leader) return undefined;
  const ctx = queryContext(state, leader);
  for (const s of effectSourcesFor(state, leader)) {
    const ease = s.hooks.easesFail?.({ hikerId }, ctx);
    if (ease) return ease;
  }
  return undefined;
}

/** Arriving on a tile whose card would open: a step may make it wait (Traveller II). */
export function holdsArrival(state: GameState, hiker: Hiker, tileId: TileId): string | undefined {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).find((s) => s.hooks.holdsArrival?.({ tileId }, ctx))?.name;
}

/** A shelter went up on a tile: everyone there hears of it (Doghouse III). */
export function fireTileShelter(state: GameState, tileId: TileId): void {
  for (const h of hikersOnTile(state, tileId)) {
    if (h.status !== 'active') continue;
    const ctx = effectContext(state, h);
    for (const source of effectSourcesFor(state, h)) source.hooks.onTileShelter?.({ tileId }, ctx);
  }
}

export function firePhaseEnd(state: GameState, hiker: Hiker, phase: Phase): void {
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) {
    if (stillOn(hiker, source)) source.hooks.onPhaseEnd?.({ phase }, ctx);
  }
}

export function fireMoraleChange(state: GameState, hiker: Hiker, delta: number, cause: string) {
  const ctx = effectContext(state, hiker);
  for (const source of effectSourcesFor(state, hiker)) {
    source.hooks.onMoraleChange?.({ delta, cause }, ctx);
  }
}

// ── Abilities ──────────────────────────────────────────────────────────────

/**
 * The key that resets an ability's use count each day, phase or biome. A
 * biome is a section of the trail, so per-biome uses come back at each new section.
 */
export function abilityPeriod(state: Readonly<GameState>, per: AbilityDef['limit']['per']): string {
  if (per === 'day') return `day ${state.day}`;
  if (per === 'phase') return `day ${state.day} ${state.phase}`;
  return `section ${state.sectionIndex}`;
}

export interface AvailableAbility {
  ability: AbilityDef;
  sourceName: string;
  usesLeft: number;
  /** How often it can be used now: its own limit, or the one its level gives (Teleport). */
  limit: AbilityDef['limit'];
  /** Its choices now: fixed ones, or ones that depend on the moment. */
  choices?: readonly AbilityChoice[];
  /** Why it can't be used at all right now (Insider Trading, everything known). */
  unavailable?: string;
}

/** An ability's limit for this hiker now: what its level or another step makes it (Teleport, Dictator III). */
export function abilityLimit(
  state: GameState,
  hiker: Hiker,
  ability: AbilityDef,
): AbilityDef['limit'] {
  return ability.limitFor?.(queryContext(state, hiker)) ?? ability.limit;
}

/** The hiker's active traits with their uses left, for the Abilities panel. */
export function abilitiesFor(state: GameState, hiker: Hiker): AvailableAbility[] {
  const out: AvailableAbility[] = [];
  for (const source of effectSourcesFor(state, hiker)) {
    const ability = source.ability;
    if (!ability) continue;
    const limit = abilityLimit(state, hiker, ability);
    const use = hiker.abilityUses[ability.id];
    const period = abilityPeriod(state, limit.per);
    const used = use && use.period === period ? use.count : 0;
    const ctx = queryContext(state, hiker);
    const choices = ability.choicesFor?.(ctx) ?? ability.choices;
    const unavailable = ability.unavailable?.(ctx);
    out.push({
      ability,
      sourceName: source.name,
      usesLeft: Math.max(0, limit.uses - used),
      limit,
      ...(choices ? { choices } : {}),
      ...(unavailable ? { unavailable } : {}),
    });
  }
  return out;
}

/** Adds resources to a hiker's pack, as many as fit, and logs what they got. */
export function gainResources(
  state: GameState,
  hiker: Hiker,
  resources: readonly ResourceId[],
  cause: string,
): void {
  const carried = Object.values(hiker.inventory.resources).reduce<number>(
    (n, c) => n + (c ?? 0),
    0,
  );
  let room = resourceLimit(state, hiker) - carried;
  const got: ResourceId[] = [];
  for (const id of resources) {
    if (room <= 0) break;
    hiker.inventory.resources[id] = (hiker.inventory.resources[id] ?? 0) + 1;
    got.push(id);
    room -= 1;
  }
  const noRoom = resources.length - got.length;
  if (got.length || noRoom > 0) {
    pushEvent(state, {
      kind: 'gained',
      hikerId: hiker.id,
      resources: got,
      items: [],
      ...(noRoom > 0 ? { noRoom, noRoomIds: resources.slice(got.length) } : {}),
      cause,
    });
  }
}

/**
 * The party gains caps. Each gain can be bigger (Fancy Attire: +1, from any
 * hiker on the trail wearing it). Returns how many were gained.
 */
export function gainCaps(state: GameState, n: number): number {
  if (n <= 0) return 0;
  const party = state.hikers.filter((h) => h.status === 'active' || h.status === 'passedOut');
  const first = party[0];
  const total = first
    ? computeGain(
        state,
        party,
        { key: 'caps', actorId: first.id, subjectId: first.id, role: 'actor', phase: state.phase },
        n,
      )
    : n;
  // Each Wallet used adds to every gain, for good.
  const withWallets = total + (state.capsBonus ?? 0);
  state.caps += withWallets;
  return withWallets;
}

/**
 * Dec 5 (Speed Racer): how much faster each of these hikers moves in a Dodge
 * challenge, the most any active hiker's steps give.
 */
export function dodgeSpeeds(state: GameState, hikers: readonly Hiker[]): Record<HikerId, number> {
  const out: Record<HikerId, number> = {};
  const ids = new Set(hikers.map((h) => h.id));
  for (const giver of state.hikers) {
    if (giver.status !== 'active') continue;
    const ctx = queryContext(state, giver);
    for (const source of effectSourcesFor(state, giver)) {
      for (const target of hikers) {
        const n = source.hooks.dodgeSpeed?.({ target, with: ids.has(giver.id) }, ctx) ?? 0;
        if (n > (out[target.id] ?? 0)) out[target.id] = n;
      }
    }
  }
  return out;
}

/** Dec 5 (Truffle Food): the recipes this hiker's steps teach. */
export function stepRecipesFor(state: GameState, hiker: Hiker): StepRecipe[] {
  const ctx = queryContext(state, hiker);
  return effectSourcesFor(state, hiker).flatMap((s) => s.hooks.stepRecipes?.(ctx) ?? []);
}
