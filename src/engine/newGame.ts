import { countedXp, freshScore, scoreCaps } from './score';
import { makeItem, withDefaults } from './items/make';
import { ITEMS, isOfferedOn } from '../content/items';
import { PARTY_COLORS } from '../content/partyColors';
import type { PlayerColorId } from '../content/playerColors';
import { fireBiomeStart } from './effects';
import { makePresent } from './items/presents';
import { scoutAround } from './traits/reveal';
import { rollDailyTraits } from './traits/daily';
import { noteXpRows, xpForLevel } from './xp';
import { startTrails, treesOf } from './trails';
import { freshCounters } from './counters';
import { BALANCE } from '../config/balance';
import {
  CLASSIC_LENGTH,
  CLASSIC_RULES,
  CLASSIC_SECTION_ROWS,
  difficultyOf,
  lengthFor,
  rulesFor,
  sectionRowsFor,
  type DifficultyId,
  type HikeLength,
} from '../config/difficulty';
import { freshAbundance } from './abundance';
import { RESOURCES } from '../content/resources';
import { bagSlots, resourceCount, resourceLimit } from './inventory';
import { pick, seedRng, shuffle } from './rng';
import { SAVE_VERSION } from './save';
import { generateSection } from './trail/generate';
import { firstAreaRows } from './areas';
import { customLength, pickCustomBiomes, pickRunBiomes } from './run';
import { customHikeRules, type CustomRules } from './custom';
import { freshWeather, weatherRuleOf } from './weather';
import type {
  BiomeId,
  ClassId,
  DailyState,
  Family,
  GameState,
  Hiker,
  HikerId,
  Inventory,
  ItemId,
  PartyXp,
  PresentTier,
  ItemTypeName,
  ResourceId,
  Section,
  Stats,
  TraitSlot,
} from './types';
import { startBiomePopup } from './station/popup';
import { startStorm } from './storm';
import { placePool } from './challenges/pool';
import { revealWholeMap } from './challenges/reveal';
import { pushEvent } from './log';
import { splitPoints } from './points';
import { recordSection } from './trailRecord';
import {
  coopAfter,
  newCoop,
  type CoopMode,
  type CoopOrder,
  type CoopPlayers,
  type PlayerIndex,
} from './coop';

/**
 * What a character brings (07-characters.md, "Starting bags"): random
 * blueprints they already know (no item slot), Tier 1 and maybe of one type,
 * and the holiday hikers' Presents. No items: the packing machine is the
 * whole start (29-core-loop.md, section 7).
 */
export interface StartingBag {
  blueprints?: { count: number; tier: 1; type?: ItemTypeName };
  /** Red Presents (Grammy Clause, the Grinch; 85, section 1), made by nobody in the party. */
  presents?: readonly { tier: PresentTier; quality: 1 | 2 | 3 | 4 | 5 }[];
}

export interface HikerSetup {
  id: HikerId;
  name: string;
  family: Family;
  slots: TraitSlot[];
  placeholder?: boolean;
  /** Their 1 or 2 classes (07-characters.md). */
  classes?: readonly ClassId[];
  /** Who they are, for traits that belong to certain characters. */
  characterId?: string;
  /** A dev-only test hiker. */
  test?: true;
  /** A Duo: the two characters sharing the card. */
  duo?: readonly [string, string];
  /** Starting stats when a character doesn't start full. */
  stats?: Partial<Stats>;
  /** Items and resources the character starts with. */
  inventory?: Partial<Inventory>;
  /** Handed out when the run starts (the real roster, Phase 10b). */
  startingBag?: StartingBag;
  /** Their party color. Without one, their spot's: 1 orange, 2 blue, 3 yellow, 4 purple. */
  color?: string;
  /** Their spot's player color (56, section 19.5); `color` is its still shade. */
  colorId?: PlayerColorId;
  /**
   * Skill Trails (Phase 10.7): the tree whose Tier 1 trait a designed hiker
   * starts with (the first tree when left out).
   */
  start?: string;
  /** Pass and play (72, section 2): the player who plays them (player 1 when left out). */
  player?: PlayerIndex;
}

export interface NewGameOptions {
  seed: number;
  hikers: readonly HikerSetup[];
  /** A ready-made section (tests). Without one, the seed generates the trail. */
  section?: Section;
  biome?: BiomeId;
  tier?: number;
  /** Each hiker starts with a few random resources (on unless a test turns it off). */
  startingResources?: boolean;
  /**
   * What each hiker packed on the packing screen (27-packing-screen.md), in
   * party order. It replaces the random starting resources.
   */
  packed?: readonly PackedHiker[];
  /**
   * The level picked on How Hard? (54-difficulty-storm-and-food.md, section
   * 5). Without one (the tutorial, tests, the dev "Test hike"): today's shape,
   * 3 biomes of 5 rows with Medium's dials and no storm.
   */
  difficulty?: DifficultyId;
  /** Easy and Medium: 2 biomes (normal) or 3 (full). Hard and Black Diamond are always full. */
  length?: HikeLength;
  /**
   * A Custom hike's rules (56-custom-black-diamond-and-shop.md, section 9.1).
   * The hike is Medium underneath (`difficulty` is set to it), with these
   * rules over it; the level and length asked for are ignored.
   */
  custom?: CustomRules;
  /** The preset it was started from, if one was loaded and unchanged (Past Hikes). */
  customPreset?: string;
  /**
   * Pass and play (72-pass-and-play.md): the two players and how they take
   * turns. Online co-op (87-online-co-op.md): `mode` online, 2 to 4 players,
   * in this room, with a turn timer (s) if there is one.
   */
  coop?: {
    players: CoopPlayers;
    order: CoopOrder;
    mode?: CoopMode;
    room?: string;
    timer?: number;
  };
  /**
   * A Daily Challenge try (74-stamps-daily-and-pass-and-play.md, section
   * 4.6), with `custom` as the rules underneath. Never with `coop` (no pass
   * and play dailies): a co-op hike drops it.
   */
  daily?: DailyState;
}

/** One hiker's packing: item ids for the bag, and the resources their bundles opened into. */
export interface PackedHiker {
  items: readonly ItemId[];
  resources: readonly ResourceId[];
  /** Caps from their bundles (39-phase-12c.md, #1): into the party purse. */
  caps?: number;
}

/** A new hike: Day 1 Morning, every hiker on the trailhead. The seed decides the trail. */
export function createGame({
  seed,
  hikers,
  section: given,
  biome,
  tier = 1,
  startingResources = true,
  packed,
  difficulty: askedLevel,
  length: asked,
  custom: askedCustom,
  customPreset,
  coop,
  daily: askedDaily,
}: NewGameOptions): GameState {
  const daily = askedDaily && !coop ? structuredClone(askedDaily) : undefined;
  const rng = seedRng(seed);
  // A Custom hike is Medium underneath, with its rules over it (56, section 9.1).
  const custom = askedCustom ? structuredClone(askedCustom) : undefined;
  const difficulty: DifficultyId | undefined = custom ? 'medium' : askedLevel;
  // The hike's shape, saved now and read from the state after (54, section 2).
  const length = custom
    ? customLength(custom)
    : difficulty
      ? lengthFor(difficulty, asked)
      : (asked ?? CLASSIC_LENGTH);
  const sectionRows = custom
    ? Math.max(1, custom.tilesPerBiome)
    : difficulty
      ? sectionRowsFor(difficulty, BALANCE.trail.middleRows)
      : CLASSIC_SECTION_ROWS;
  const rules = custom
    ? customHikeRules(custom)
    : difficulty
      ? rulesFor(difficulty)
      : { ...CLASSIC_RULES };
  // Each run picks its biomes (43-phase-12f.md, section 4); a Custom hike's
  // are its own, with its Randoms rolled (56, section 2.1). A biome asked for
  // (tests, the debug map) or a ready-made section takes the first slot.
  const runBiomes = custom
    ? pickCustomBiomes(seed, custom)
    : pickRunBiomes(seed, difficulty, length);
  const first = given?.biome ?? biome;
  if (first) runBiomes[0] = first;
  const section = structuredClone(
    given ??
      generateSection(rng, {
        biome: runBiomes[0] ?? 'meadow',
        tier,
        first: true,
        // A one-biome trail's later areas stand in for later biomes (56, section 11).
        ...(runBiomes.length === 1 ? { firstRows: firstAreaRows(sectionRows) } : {}),
        rows: sectionRows,
        ...(difficulty ? { difficulty } : {}),
        ...(custom ? { custom } : {}),
      }),
  );
  const trailhead = section.tiles[section.trailheadId];
  if (trailhead) trailhead.visited = true;
  const state: GameState = {
    saveVersion: SAVE_VERSION,
    seed,
    runBiomes,
    ...(difficulty ? { difficulty } : {}),
    length,
    sectionRows,
    rules,
    ...(custom ? { custom } : {}),
    ...(custom && customPreset ? { customPreset } : {}),
    ...(daily ? { daily } : {}),
    ...(coop
      ? {
          coop: {
            ...newCoop(
              coop.players,
              coop.order,
              Object.fromEntries(hikers.map((h) => [h.id, h.player ?? 0])),
              coop.mode,
            ),
            ...(coop.room ? { room: coop.room } : {}),
            ...(coop.timer ? { timer: coop.timer } : {}),
          },
        }
      : {}),
    rng,
    day: 1,
    phase: 'morning',
    sectionIndex: 0,
    section,
    weather: freshWeather(seed, 1, section.biome, weatherRuleOf(custom, daily)),
    hikers: hikers.map((setup, i): Hiker => ({
      id: setup.id,
      name: setup.name,
      family: setup.family,
      color: setup.color ?? PARTY_COLORS[i % PARTY_COLORS.length] ?? '#C9C2B2',
      ...(setup.colorId ? { colorId: setup.colorId } : {}),
      ...(setup.placeholder ? { placeholder: true } : {}),
      classes: [...(setup.classes ?? [])],
      ...(setup.characterId ? { characterId: setup.characterId } : {}),
      ...(setup.test ? { test: true } : {}),
      ...(setup.duo ? { duo: setup.duo } : {}),
      status: 'active',
      tileId: section.trailheadId,
      stats: {
        ...BALANCE.stats.start,
        // A Plush hiker starts with full Stuffing (kept in both Energy and Appetite).
        ...(setup.family === 'plush'
          ? { energy: BALANCE.plush.stuffingMax, appetite: BALANCE.plush.stuffingMax }
          : {}),
        ...setup.stats,
      },
      injuries: 0,
      lost: 0,
      slots: setup.slots.map((s) => ({
        ...s,
        ...(s.setting ? { setting: { ...s.setting } } : {}),
      })),
      conditions: [],
      inventory: {
        bag: (setup.inventory?.bag ?? []).map(withDefaults),
        equipped: Object.fromEntries(
          Object.entries(setup.inventory?.equipped ?? {}).map(([slot, item]) => [
            slot,
            item && withDefaults(item),
          ]),
        ),
        resources: structuredClone(setup.inventory?.resources ?? {}),
      },
      acted: false,
      slept: false,
      abilityUses: {},
      xp: 0,
      // Hikers start at level 0 (Wyatt, Nov 20).
      level: 0,
    })),
    caps: 0,
    abundance: freshAbundance(section.biome),
    scavengedToday: [],
    usedCards: [],
    counters: freshCounters(),
    score: freshScore(),
    history: [],
    party: startingParty(difficulty, custom),
    // A one-biome hike starts in its first area (56, section 18.2).
    ...(runBiomes.length === 1 ? { stage: 0 } : {}),
    // Black Diamond's party injuries start empty (59-injuries-slots-and-black-diamond.md, section 3).
    ...(difficultyOf({ difficulty, custom }).partyInjuries ? { partyInjuries: { filled: 0 } } : {}),
    nextEventId: 1,
    log: [],
  };
  // Skill Trails: each designed hiker's starting trait (a gift gives its things now).
  hikers.forEach((setup, i) => {
    const h = state.hikers[i];
    if (h && treesOf(h)) startTrails(state, h, setup.start);
  });
  hikers.forEach((setup, i) => {
    const h = state.hikers[i];
    if (h && setup.startingBag) giveStartingBag(state, h, setup.startingBag);
  });
  if (packed) givePacked(state, packed);
  else if (startingResources) giveStartingResources(state);
  // The biome's challenge pool goes on its tiles (25-challenges-on-the-map.md,
  // section 1). A ready-made section (tests) draws its cards on landing, as before.
  if (!given) placePool(state);
  // Custom's Map Revealed: every tile shows from the start (56, section 9.7).
  revealWholeMap(state);
  // The storm, if Biome 1 has one: behind the trailhead, first moving on Day 2
  // (54, section 6.2). Before the Merchant, which never pops up under it.
  startStorm(state, false);
  // Every biome's Merchant: a pop-up from its own stream (51, section 2.2).
  if (!given) startBiomePopup(state);
  // The run begins (Gift Wrapper rolls the wish lists), then the first day's daily
  // traits, then the first biome begins (Prepared, Tactical), and Scouts see around the trailhead.
  rollDailyTraits(state);
  fireBiomeStart(state);
  scoutAround(state);
  // Day 1 on the trailhead's row is their first: action XP counts there today.
  noteXpRows(state);
  // Co-op: the points it starts with are each player's share of them (97, section 7).
  splitPoints(state, 'up');
  // Pass and play: the first morning's turns.
  coopAfter(state);
  // Co-op: XP the hike starts with is nobody's (92-co-op-shared-grade.md, section 3).
  const startXp = (state.party?.xp ?? 0) - countedXp(state.score);
  if (coop && startXp > 0 && state.score)
    state.score.sharedXp = (state.score.sharedXp ?? 0) + startXp;
  // The trail record starts, with the map as the hike first shows it (80, section 1.1).
  recordSection(state);
  return state;
}

/**
 * The party bar a new hike starts with (56-custom-black-diamond-and-shop.md,
 * section 12): Black Diamond's at Level 3 with 6 points to spend, and no
 * level-up rolls owed for the levels it starts with; any other at 0.
 */
export function startingParty(difficulty?: DifficultyId, custom?: CustomRules): PartyXp {
  // A Custom hike's starting level, with its points a level (56, section 2.3).
  const d = difficulty || custom ? difficultyOf({ difficulty, custom }) : undefined;
  const level = Math.max(0, d?.startLevel ?? 0);
  const points = Math.max(0, d?.startPoints ?? 0);
  if (!level && !points) return { xp: 0, level: 0, points: 0 };
  const xp = xpForLevel(level);
  // The Party LV pill shows the bar as of the last recap: the hike starts
  // with that at the starting level, so it reads Level 3 from the first turn.
  return { xp, level, points, rolls: [], recap: { xp, level, eventId: 0 } };
}

/**
 * A character's starting bag: its Presents, and its random Tier 1 blueprints
 * learned, each one they don't know yet.
 */
function giveStartingBag(state: GameState, h: Hiker, bag: StartingBag): void {
  for (const p of bag.presents ?? []) {
    h.inventory.bag.push(makePresent(state, { color: 'red', ...p }, 'start'));
  }
  const want = bag.blueprints;
  if (!want) return;
  const known = new Set(h.blueprints ?? []);
  const pool = Object.values(ITEMS)
    .filter(
      (d) =>
        d.tier === want.tier &&
        !!d.recipe &&
        isOfferedOn(state, d) &&
        (!want.type || d.type === want.type) &&
        !known.has(d.id),
    )
    .map((d) => d.id);
  const picked = shuffle(state.rng, pool).slice(0, want.count);
  if (picked.length) h.blueprints = [...known, ...picked];
}

/**
 * The packing screen's picks, after starting kits and gifts: items in the bag
 * (rolling Quality), and resources up to the hiker's limit. Anything over
 * the limit is dropped, with a note in the log.
 */
function givePacked(state: GameState, packed: readonly PackedHiker[]): void {
  state.hikers.forEach((h, i) => {
    const p = packed[i];
    if (!p) return;
    // Items past the bag's room (Custom's Heavy Packs can make it smaller) stay behind.
    const left: ItemId[] = [];
    for (const itemId of p.items) {
      if (!ITEMS[itemId]) continue;
      if (h.inventory.bag.length < bagSlots(state, h).total) {
        h.inventory.bag.push(makeItem(state, itemId, { prefix: 'pack' }));
      } else left.push(itemId);
    }
    const dropped: ResourceId[] = [];
    for (const id of p.resources) {
      if (resourceCount(h) < resourceLimit(state, h)) {
        h.inventory.resources[id] = (h.inventory.resources[id] ?? 0) + 1;
      } else dropped.push(id);
    }
    if (dropped.length || left.length) {
      pushEvent(state, {
        kind: 'lost',
        hikerId: h.id,
        resources: dropped,
        items: left,
        cause: 'no room in the pack',
      });
    }
    // Caps take no room: they go straight into the purse (no bonuses yet at the start),
    // and count toward the score's caps (53-dec-7, section 5).
    state.caps += p.caps ?? 0;
    // In pass and play they're the packing hiker's (72, section 8).
    scoreCaps(state, p.caps ?? 0, { [h.id]: p.caps ?? 0 });
  });
}

/**
 * Each hiker gets `BALANCE.inventory.startingResources` random resources, each
 * picked evenly from every type (duplicates are fine), up to their limit.
 */
function giveStartingResources(state: GameState): void {
  for (const h of state.hikers) {
    const room = Math.max(0, resourceLimit(state, h) - resourceCount(h));
    const n = Math.min(BALANCE.inventory.startingResources, room);
    for (let i = 0; i < n; i++) {
      const id = pick(state.rng, RESOURCES).id;
      h.inventory.resources[id] = (h.inventory.resources[id] ?? 0) + 1;
    }
  }
}
