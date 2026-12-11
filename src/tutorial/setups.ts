/**
 * Each tutorial subsection's start, built from scratch
 * (49-tutorial-gallery-and-rewards.md, section 9.3), so skipping and
 * rewinding are always safe. Pure: a fixed seed, then direct edits. Nothing
 * here is ever saved.
 *
 * The tutorial party (Claude's call, section 9.3): Wyatt, Mom, Finn and
 * Ellie, in the Meadow, each on their first path.
 */
import { BALANCE } from '../config/balance';
import {
  applyAction,
  createGame,
  type DebugOp,
  type GameState,
  type HikerSetup,
  type TileId,
} from '../engine';
import { addCondition } from '../engine/conditions';
import { adjacentTileIds } from '../engine/map';
import { learnStep } from '../engine/trails';
import { TREES_BY_HIKER } from '../content/trails/trees';
import { startingParty, type Starts } from '../ui/select/selection';

/** The tutorial hike's seed: the same trail every time. */
export const TUT_SEED = 4242;

/** Mom first: Mom is picked when the hike opens, so Movement can ask for Wyatt. */
export const TUT_PARTY = ['mom', 'wyatt', 'finn', 'ellie'] as const;

/** What a subsection starts on. */
export type TutSetup =
  | { screen: 'menu' }
  | { screen: 'select' }
  | { screen: 'pack'; seed: number; hikers: readonly HikerSetup[] }
  | { screen: 'game'; state: GameState };

/**
 * The trail opens on the loading screen when the tutorial comes to it from
 * another screen (or starts there), as a hike does from packing; a new
 * subsection on the trail opens at once, its land already made
 * (63-phone-patch.md, section 8).
 */
export const opensOnLoading = (
  before: TutSetup['screen'] | null,
  now: TutSetup['screen'],
): boolean => now === 'game' && before !== 'game';

/** Each hiker on their first path. */
export function tutorialStarts(): Starts {
  const starts: Record<string, string> = {};
  for (const id of TUT_PARTY) {
    const first = TREES_BY_HIKER.get(id)?.trees[0]?.id;
    if (first) starts[id] = first;
  }
  return starts;
}

export const tutorialParty = (): HikerSetup[] => startingParty([...TUT_PARTY], tutorialStarts());

/** The tutorial hike as it starts: Day 1 Morning, everyone on the trailhead. */
export const baseGame = (): GameState =>
  createGame({ seed: TUT_SEED, hikers: tutorialParty(), biome: 'meadow' });

/** No cards and no special spaces: moving only moves (nothing opens mid-lesson). */
export function quietTrail(state: GameState): GameState {
  const s = structuredClone(state);
  for (const tile of Object.values(s.section.tiles)) {
    if (tile.id === s.section.trailheadId || tile.id === s.section.checkpointId) continue;
    tile.quiet = true;
    tile.special = null;
    delete tile.revealedCard;
    delete tile.opportunity;
  }
  return s;
}

/** A debug action (the backtick panel's tools), applied. */
const debug = (state: GameState, op: DebugOp): GameState =>
  applyAction(state, { type: 'debug', op });

const hiker = (state: GameState, id: string) => {
  const h = state.hikers.find((x) => x.id === id);
  if (!h) throw new Error(`No hiker "${id}" in the tutorial party.`);
  return h;
};

/** The first tile next to the trailhead with resource nodes: somewhere to work. */
export function workTile(state: GameState): TileId {
  const id = adjacentTileIds(state.section, state.section.trailheadId).find((t) =>
    state.section.tiles[t]?.nodes.some((n) => n.type !== 'caps'),
  );
  if (!id) throw new Error('The tutorial trail has no node tile next to the trailhead.');
  return id;
}

/** A quiet trail, with everyone on a tile with resource nodes (Lesson 5). */
const working = (): GameState => {
  const s = quietTrail(baseGame());
  return debug(s, { kind: 'gatherAt', tileId: workTile(s) });
};

/** Night on a quiet trail, everyone still to act. */
const atNight = (state: GameState): GameState =>
  debug(state, { kind: 'skipToPhase', phase: 'night' });

/** Everyone sleeps (the gold button then ends the night). */
const allAsleep = (state: GameState): GameState => applyAction(state, { type: 'sleepAll' });

/** The party bar as the last night recap showed it: as it is now. */
function recapNow(state: GameState): GameState {
  const s = structuredClone(state);
  const p = (s.party ??= { xp: 0, level: 0, points: 0 });
  p.recap = { xp: p.xp, level: p.level, eventId: s.nextEventId };
  return s;
}

/** An easy Tier I game for Lesson 7: Trail Blazes (one hiker at a time, one tap). */
export const TUT_GAME = 'trail-blazes';
/** An opportunity with SIT OUT at Line up (Lesson 7.5). */
export const TUT_OPPORTUNITY = 'hiker-dice';

/** Every setup, by name. */
export const SETUPS: Readonly<Record<string, () => TutSetup>> = {
  menu: () => ({ screen: 'menu' }),
  select: () => ({ screen: 'select' }),
  pack: () => ({ screen: 'pack', seed: TUT_SEED, hikers: tutorialParty() }),
  /** The hike as it starts, cards and all. */
  start: () => ({ screen: 'game', state: baseGame() }),
  /** The hike as it starts, with a quiet trail to move on. */
  quiet: () => ({ screen: 'game', state: quietTrail(baseGame()) }),
  /** Everyone has acted this phase: the gold button shows. */
  acted: () => {
    const s = quietTrail(baseGame());
    for (const h of s.hikers) h.acted = true;
    return { screen: 'game', state: s };
  },

  // ── Lesson 5, Actions ──
  /** Everyone on a tile with resource nodes: Scavenge and Tend work. */
  work: () => ({ screen: 'game', state: working() }),
  /** On a node tile, with the Abundance bar down a little, so Tending shows. */
  tend: () => ({
    screen: 'game',
    state: debug(working(), {
      kind: 'setAbundance',
      abundance: BALANCE.abundance.start - 2 * BALANCE.abundance.tend,
    }),
  }),
  /** On a node tile, Mom with enough for a Tier I food. */
  craft: () => ({
    screen: 'game',
    state: debug(working(), {
      kind: 'giveResources',
      hikerId: 'mom',
      resources: { meat: 2, fish: 1, wood: 2 },
    }),
  }),
  /** Mom is hungry and tired, with Trail Mix and Coffee in her bag. */
  food: () => {
    let s = quietTrail(baseGame());
    s = debug(s, {
      kind: 'setStats',
      hikerId: 'mom',
      stats: { appetite: BALANCE.thresholds.hungry, energy: BALANCE.thresholds.fatigued },
    });
    s = debug(s, { kind: 'giveItem', hikerId: 'mom', itemId: 'trailMix', quality: 3 });
    s = debug(s, { kind: 'giveItem', hikerId: 'mom', itemId: 'coffee', quality: 3 });
    return { screen: 'game', state: s };
  },
  /** Mom carries clothes (a Hiking Stick) and a tool (Binoculars). */
  items: () => {
    let s = quietTrail(baseGame());
    s = debug(s, { kind: 'giveItem', hikerId: 'mom', itemId: 'hikingStick', quality: 3 });
    s = debug(s, { kind: 'giveItem', hikerId: 'mom', itemId: 'binoculars', quality: 3 });
    return { screen: 'game', state: s };
  },
  /** Night on a node tile, with Mom's tent set up there. */
  camp: () => {
    let s = atNight(working());
    s = debug(s, { kind: 'addShelter', hikerId: 'mom', itemId: 'tent', deployments: 3 });
    const tent = hiker(s, 'mom').inventory.bag.find((i) => i.itemId === 'tent');
    if (tent) s = applyAction(s, { type: 'setUpShelter', hikerId: 'mom', itemUid: tent.uid });
    return { screen: 'game', state: s };
  },

  // ── Lesson 6, Bars and Conditions ──
  /** Mom low, Wyatt hurt and Bleeding, Finn with good conditions, Ellie with bad ones. */
  bars: () => {
    let s = quietTrail(baseGame());
    s = debug(s, {
      kind: 'setStats',
      hikerId: 'mom',
      stats: { energy: BALANCE.thresholds.fatigued, appetite: BALANCE.thresholds.hungry },
    });
    s = debug(s, { kind: 'setStats', hikerId: 'wyatt', stats: {}, injuries: 1 });
    s = debug(s, {
      kind: 'addCondition',
      hikerId: 'wyatt',
      conditionId: 'bleeding',
      remaining: 2,
      unit: 'phases',
    });
    s = structuredClone(s);
    const finn = hiker(s, 'finn');
    addCondition(s, finn, 'energized', 2, 'phases', 'the tutorial', { stacks: 2 });
    for (const id of ['motivated', 'lucky', 'happy', 'inspired']) {
      addCondition(s, finn, id, 2, 'phases', 'the tutorial');
    }
    const ellie = hiker(s, 'ellie');
    addCondition(s, ellie, 'burning', 2, 'weather', 'the tutorial');
    addCondition(s, ellie, 'wet', 1, 'days', 'the tutorial');
    addCondition(s, ellie, 'sluggish', 1, 'days', 'the tutorial');
    return { screen: 'game', state: s };
  },

  // ── Lesson 7, Challenges and Opportunities ──
  /** Every tile next to the trailhead holds a face-down Tier I card. */
  cards: () => {
    const s = quietTrail(baseGame());
    for (const id of adjacentTileIds(s.section, s.section.trailheadId)) {
      const tile = s.section.tiles[id];
      if (!tile || tile.kind !== 'normal') continue;
      delete tile.quiet;
      tile.special = null;
      tile.revealedCard = { cardId: TUT_GAME, tier: 1, scale: 1, shownTier: 1, hidden: true };
    }
    return { screen: 'game', state: s };
  },
  /** Trail Blazes is open for the whole party, with something in each pack to Prepare with. */
  challenge: () => {
    const s = working();
    const tileId = hiker(s, 'mom').tileId;
    return {
      screen: 'game',
      state: debug(s, { kind: 'openChallenge', cardId: TUT_GAME, tileId, tier: 1 }),
    };
  },
  /** A challenge space passed: the reward crates are up. */
  crates: () => {
    const s = working();
    return {
      screen: 'game',
      state: debug(s, { kind: 'offerCrates', tileId: hiker(s, 'mom').tileId }),
    };
  },
  /** Hiker Dice is open for the whole party. */
  opportunity: () => {
    const s = working();
    const tileId = hiker(s, 'mom').tileId;
    return {
      screen: 'game',
      state: debug(s, { kind: 'openChallenge', cardId: TUT_OPPORTUNITY, tileId }),
    };
  },

  // ── Lesson 8, Night and Weather ──
  /** Night, everyone asleep in the open: the raccoons come for Wyatt. */
  night: () => {
    let s = allAsleep(atNight(quietTrail(baseGame())));
    s = debug(s, { kind: 'giveCaps', caps: 5 });
    s = debug(s, { kind: 'forceNight', creatureId: 'raccoons', hit: 'wyatt' });
    return { screen: 'game', state: s };
  },
  /** Rain today, and a Weather App in Mom's bag. */
  weather: () => {
    let s = quietTrail(baseGame());
    s = debug(s, { kind: 'setWeather', weather: 'rain', hold: true });
    s = debug(s, { kind: 'giveItem', hikerId: 'mom', itemId: 'weatherApp', quality: 3 });
    return { screen: 'game', state: s };
  },

  // ── Lesson 9, Traits and Leveling Up ──
  /** Some party XP on the bar. */
  xp: () => {
    const s = debug(quietTrail(baseGame()), {
      kind: 'partyXp',
      xp: Math.floor((BALANCE.xp.levelAt[0] ?? 0) / 2),
    });
    return { screen: 'game', state: recapNow(s) };
  },
  /**
   * Night, everyone asleep, and the party bar at its first level since the
   * last recap: ending the night plays the level-up reel. (Claude's call:
   * at the level, not just short of it, since a few XP more would need an
   * action that only counts on a new row.)
   */
  levelUp: () => {
    let s = allAsleep(atNight(quietTrail(baseGame())));
    s = debug(s, { kind: 'partyXp', xp: BALANCE.xp.levelAt[0] ?? 0 });
    s = structuredClone(s);
    s.noNightEvents = true;
    return { screen: 'game', state: s };
  },
  /** Night, party level 2 with points to spend: a Tier II step can be learned. */
  trails: () => {
    const s = structuredClone(atNight(quietTrail(baseGame())));
    const level = BALANCE.trails.unlockLevel[2];
    const xp = BALANCE.xp.levelAt[level - 1] ?? 0;
    s.party = { xp, level, points: 2 * BALANCE.trails.cost.tier2 };
    s.noNightEvents = true;
    return { screen: 'game', state: recapNow(s) };
  },
  /** Finn's Leash Puller is a switch; Ellie knows Singer (Entertainer's first step). */
  abilities: () => {
    const s = structuredClone(quietTrail(baseGame()));
    learnStep(s, hiker(s, 'ellie'), 'ellie-entertainer-t1', { start: true });
    return { screen: 'game', state: s };
  },

  // ── Lesson 10, Ranger Stations ──
  /** Some caps in the purse. */
  caps: () => ({
    screen: 'game',
    state: debug(quietTrail(baseGame()), { kind: 'giveCaps', caps: 12 }),
  }),
  /** Everyone checked in: the ranger station is open, with caps to spend. */
  station: () => {
    let s = debug(quietTrail(baseGame()), { kind: 'giveCaps', caps: 20 });
    s = structuredClone(debug(s, { kind: 'openStation' }));
    // The check-in XP's level is taken as already shown: no reel at the counter.
    if (s.party) s.party.rolls = [];
    return { screen: 'game', state: recapNow(s) };
  },
};

/** Runs a setup by name. */
export function runSetup(name: string): TutSetup {
  const make = SETUPS[name];
  if (!make) throw new Error(`No tutorial setup "${name}".`);
  return make();
}

/** The stats a hiker starts the tutorial with (full). */
export const START_STATS = BALANCE.stats.start;
