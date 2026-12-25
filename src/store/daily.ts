/**
 * The Daily Challenge's day (74-stamps-daily-and-pass-and-play.md, sections
 * 4.1 to 4.7): the day key, its seed, the theme, the biomes, the hikers, the
 * games and the Custom rules underneath. Pure: the UI reads the clock and
 * passes the day key in, so the same day gives the same daily on every pass.
 * Every number is in `BALANCE.daily`.
 */
import { BALANCE } from '../config/balance';
import { DIFFICULTY, sectionRowsFor } from '../config/difficulty';
import { BIOME_IDS } from '../content/biomes';
import { CARDS } from '../content/challenges';
import { CLASS_NAMES } from '../content/classes';
import {
  DAILY_THEMES,
  DAILY_THEME_BY_ID,
  HOUSEHOLD_PLURALS,
  type DailyLevel,
  type DailyPath,
  type DailyTheme,
  type HikerRule,
} from '../content/dailies';
import { bandOf } from '../content/difficultyBands';
import { lockOf } from '../content/hikerLocks';
import { OFFERED_ITEMS } from '../content/items';
import { canJoin, ROSTER, type HouseholdId, type RosterHiker } from '../content/roster';
import { TREES_BY_HIKER } from '../content/trails/trees';
import {
  levelDials,
  NIGHTMARE_LANDS,
  type CustomDials,
  type CustomRules,
  type HelperId,
  type TwistId,
  type TwistStep,
} from '../engine/custom';
import { hashText, pick, seedRng, shuffle, weightedPick } from '../engine/rng';
import type { BiomeId, ClassId, DailyRuleId, DailyState, RngState } from '../engine/types';
import { CUSTOM_GAME_TILES } from './customKept';
import { addDays, bonusOf, daysBetween } from './dailyDay';

export {
  addDays,
  bandOfHardness,
  bonusOf,
  dailyBand,
  dateOfKey,
  dayKeyOf,
  daysBetween,
  setDayOverride,
  todayKey,
} from './dailyDay';
import type { GalleryTile } from '../minigames/galleryTiles';

const D = BALANCE.daily;

/** A party's spots (Hiker Select's four). */
const PARTY = 4;

// ── The day (4.1) ──────────────────────────────────────────────────────────

/** The day's seed: FNV-1a of `hitwo-daily:<dayKey>`, unsigned 32-bit. */
export const daySeed = (dayKey: string): number => hashText(`hitwo-daily:${dayKey}`) >>> 0;

/** A stream of the day's seed, for one part of the daily. */
export const dayRng = (dayKey: string, part: string): RngState =>
  seedRng(hashText(`hitwo-daily:${dayKey}|${part}`) >>> 0);

// ── The theme (4.1, 4.2) ───────────────────────────────────────────────────

/** The themes the day picks from: Wyatt's kept ones. */
export const KEPT_THEMES: readonly DailyTheme[] = DAILY_THEMES.filter((t) => t.keep);

/** No theme twice in this many days (fewer themes kept: one less than kept). */
export const noRepeatDays = (): number =>
  Math.max(0, Math.min(D.noRepeatDays, KEPT_THEMES.length - 1));

/**
 * The first day the walk starts from. A day before it walks from itself (a
 * clock set back that far), with no days before it to leave out.
 */
const FIRST_DAY = '2026-12-01';

/** Each day's theme from the first day on, worked out once (no storage: the walk is the same everywhere). */
const themeWalk: string[] = [];

function pickTheme(dayKey: string, recent: readonly string[]): DailyTheme {
  const open = KEPT_THEMES.filter((t) => !recent.includes(t.id));
  const from = open.length ? open : KEPT_THEMES;
  return weightedPick(
    dayRng(dayKey, 'theme'),
    from.map((t) => ({ item: t, weight: D.themeWeight })),
  );
}

/**
 * The day's theme (4.1): from the kept themes by the day's seed, never one of
 * the [7] days before. Those days are worked out the same way, from the
 * first day on, so every device agrees without saving anything.
 */
export function themeOf(dayKey: string): DailyTheme {
  const n = daysBetween(FIRST_DAY, dayKey);
  const window = noRepeatDays();
  if (n < 0) return pickTheme(dayKey, []);
  while (themeWalk.length <= n) {
    const i = themeWalk.length;
    themeWalk.push(
      pickTheme(addDays(FIRST_DAY, i), themeWalk.slice(Math.max(0, i - window), i)).id,
    );
  }
  return DAILY_THEME_BY_ID.get(themeWalk[n]!)!;
}

// ── The biomes (4.1) ───────────────────────────────────────────────────────

/** The biomes a daily can visit: every one but the Nightmare Lands. */
export const DAILY_BIOMES: readonly BiomeId[] = BIOME_IDS.filter((b) => b !== NIGHTMARE_LANDS);

/** The day's 2 biomes, in order. */
export function biomesOf(dayKey: string): [BiomeId, BiomeId] {
  const [a, b] = shuffle(dayRng(dayKey, 'biomes'), DAILY_BIOMES);
  return [a!, b!];
}

// ── The hikers (4.3) ───────────────────────────────────────────────────────

/** The hikers a daily can pick: every designed (non-WIP) hiker. */
const DESIGNED: readonly RosterHiker[] = ROSTER.filter((h) => !h.wip);

/** Family Reunion's families: the named households with 4 or more designed hikers. */
export const REUNION_HOUSEHOLDS: readonly HouseholdId[] = (
  Object.keys(HOUSEHOLD_PLURALS) as HouseholdId[]
).filter((id) => DESIGNED.filter((h) => h.households.includes(id)).length >= PARTY);

const familyWord = (h: RosterHiker) => h.family.toUpperCase();
const classWord = (h: RosterHiker) =>
  h.classes?.[0] ? CLASS_NAMES[h.classes[0]].toUpperCase() : familyWord(h);

export interface DailyHikers {
  /** In the party's order. */
  ids: string[];
  /** The word under each portrait (CHALLENGER, DOG). */
  reasons: Record<string, string>;
  /** Hikers the pass hasn't unlocked: they hike as trials. */
  trial: string[];
  /** Family Reunion's family. */
  household?: HouseholdId;
}

/** Who can hike on this pass (the unlocked list, and the dev unlock). */
export interface PassHikers {
  unlocked: readonly string[];
  dev?: boolean;
}

/** The party size: a Small Party's 2 or 3 by the seed, or the rule's own. */
function partySize(theme: DailyTheme, rng: RngState): number {
  const rule = theme.hikers;
  if ('ids' in rule) return rule.ids.length;
  if (theme.rules.some((r) => 'own' in r && r.own === 'smallParty')) {
    return pick(rng, D.smallParty);
  }
  if ('mixed' in rule) return rule.mixed.length;
  if ('all' in rule) return DESIGNED.filter((h) => h.family === rule.family).length + rule.plus;
  return Math.min(PARTY, rule.n);
}

/**
 * The day's hikers (4.3), for a pass: from the designed hikers by the day's
 * seed (a New Faces theme: the try's). Too few that fit: every one that
 * does, then the same family as those picked, then anyone.
 */
export function hikersOf(
  theme: DailyTheme,
  dayKey: string,
  pass: PassHikers,
  tryNo = 1,
): DailyHikers {
  const rng = dayRng(dayKey, theme.newEachTry ? `hikers|try${tryNo}` : 'hikers');
  const rule: HikerRule = theme.hikers;
  const size = partySize(theme, rng);
  const ids: string[] = [];
  const reasons: Record<string, string> = {};
  const add = (list: readonly RosterHiker[], word: (h: RosterHiker) => string, upTo = size) => {
    for (const h of list) {
      if (ids.length >= upTo) return;
      if (!canJoin(ids, h.id)) continue;
      ids.push(h.id);
      reasons[h.id] = word(h);
    }
  };
  const mixed = (list: readonly RosterHiker[]) => shuffle(rng, list);
  let household: HouseholdId | undefined;

  if ('ids' in rule) {
    const fixed = rule.ids.flatMap((id) => DESIGNED.filter((h) => h.id === id));
    add(fixed, (h) => rule.reason ?? classWord(h));
  } else if ('class' in rule) {
    const word = CLASS_NAMES[rule.class].toUpperCase();
    const lead = rule.lead ? DESIGNED.filter((h) => h.id === rule.lead) : [];
    add(lead, classWord);
    add(mixed(DESIGNED.filter((h) => !!h.classes?.includes(rule.class))), () => word);
  } else if ('all' in rule) {
    add(
      DESIGNED.filter((h) => h.family === rule.family),
      familyWord,
    );
    add(mixed(DESIGNED.filter((h) => h.family !== rule.family)), familyWord);
  } else if ('family' in rule) {
    add(mixed(DESIGNED.filter((h) => h.family === rule.family)), familyWord);
  } else if ('band' in rule) {
    add(
      mixed(DESIGNED.filter((h) => rule.band.includes(bandOf(h.difficulty).label))),
      (h) => bandOf(h.difficulty).label,
    );
  } else if ('household' in rule) {
    household = REUNION_HOUSEHOLDS.length ? pick(rng, REUNION_HOUSEHOLDS) : undefined;
    add(mixed(DESIGNED.filter((h) => !!household && h.households.includes(household))), classWord);
  } else if ('notUnlocked' in rule) {
    add(
      mixed(DESIGNED.filter((h) => lockOf(h.id, pass.unlocked, !!pass.dev) === 'locked')),
      classWord,
    );
  } else if ('mixed' in rule) {
    for (const family of rule.mixed) {
      add(mixed(DESIGNED.filter((h) => h.family === family)), familyWord, ids.length + 1);
    }
  } else {
    add(mixed(DESIGNED), classWord);
  }

  // Too few: the same family as those picked, then anyone.
  if (ids.length < size) {
    const families = new Set(ids.map((id) => DESIGNED.find((h) => h.id === id)?.family));
    add(mixed(DESIGNED.filter((h) => families.has(h.family))), classWord);
    add(mixed(DESIGNED), classWord);
  }

  const trial = ids.filter((id) => lockOf(id, pass.unlocked, !!pass.dev) !== 'open');
  return { ids, reasons, trial, ...(household ? { household } : {}) };
}

// ── The games (4.4) ────────────────────────────────────────────────────────

/** The Gallery's challenge and opportunity tiles a card uses (Custom's switches). */
const TILES = CUSTOM_GAME_TILES;

/** A tile's card can come up in one of these biomes (no biome list: anywhere). */
function tileFits(tile: GalleryTile, biomes: readonly BiomeId[]): boolean {
  const card = tile.cardId ? CARDS[tile.cardId] : undefined;
  const only = card && 'biomes' in card ? card.biomes : undefined;
  return !only || only.some((b) => biomes.includes(b));
}

export interface DailyGames {
  /** Custom's `gamesOff`: every tile outside the day's set. */
  off: string[];
  /** The tiles the window shows, one a game (One Game: its creatures). */
  shown: GalleryTile[];
  /** Any game: nothing's off, and the window says ANY GAME. */
  any: boolean;
  /** One Game's game. */
  one?: 'dodge';
}

/** One tile a game: the first of each game's tiles, in the Gallery's order. */
function oneEach(tiles: readonly GalleryTile[]): GalleryTile[] {
  const seen = new Set<string>();
  return tiles.filter((t) => !seen.has(t.game) && !!seen.add(t.game));
}

/** Switches off the tiles of these kinds that aren't kept. */
function offOutside(keep: (t: GalleryTile) => boolean, kinds: readonly string[]): string[] {
  return TILES.filter((t) => kinds.includes(t.kind) && !keep(t)).map((t) => t.key);
}

/**
 * The day's games (4.4) as Custom's game switches. A set keeps each kind it
 * names (challenges, opportunities) to the set; a category, the mix and One
 * Game act on challenges. The mix is [12] challenge games, from those that
 * can come up in the day's biomes.
 */
export function gamesOf(theme: DailyTheme, dayKey: string, biomes: readonly BiomeId[]): DailyGames {
  const rule = theme.games;
  if ('any' in rule) return { off: [], shown: [], any: true };
  if ('one' in rule) {
    const creatures = TILES.filter((t) => t.game === rule.one && t.kind === 'challenge');
    return {
      off: offOutside((t) => t.game === rule.one, ['challenge']),
      shown: shuffle(dayRng(dayKey, 'games'), creatures).slice(0, 3),
      any: false,
      one: rule.one,
    };
  }
  if ('only' in rule) {
    const set = TILES.filter((t) => rule.only.includes(t.game));
    const kinds = [...new Set(set.map((t) => t.kind))];
    return {
      off: offOutside((t) => rule.only.includes(t.game), kinds),
      shown: oneEach(set),
      any: false,
    };
  }
  if ('category' in rule) {
    const keep = (t: GalleryTile) => t.category === rule.category;
    return {
      off: offOutside(keep, ['challenge']),
      shown: oneEach(TILES.filter((t) => t.kind === 'challenge' && keep(t))),
      any: false,
    };
  }
  // The day's mix.
  const games = oneEach(TILES.filter((t) => t.kind === 'challenge' && tileFits(t, biomes))).map(
    (t) => t.game,
  );
  const picked = shuffle(dayRng(dayKey, 'games'), games).slice(0, D.mixGames);
  const keep = (t: GalleryTile) => picked.includes(t.game);
  return {
    off: offOutside(keep, ['challenge']),
    shown: oneEach(TILES.filter((t) => t.kind === 'challenge' && keep(t))),
    any: false,
  };
}

// ── The rules underneath (4.5, 4.6) ────────────────────────────────────────

/** The daily's own rules a theme has. */
export const ownRules = (theme: DailyTheme): DailyRuleId[] =>
  theme.rules.flatMap((r) => ('own' in r ? [r.own] : []));

/**
 * The level's dials (4.6): Very Hard is Hard's with tiers +1 and an injury
 * less. Every daily's injuries bring stats back up as Medium's do (95, section
 * 1), and it has Medium's practices (94, section 2.4).
 */
export function dailyDials(level: DailyLevel): CustomDials {
  const { injuryRaiseTo, practices } = DIFFICULTY.medium;
  const asMedium = { injuryRaiseTo, practices };
  if (level !== 'veryHard') return { ...levelDials(level), ...asMedium };
  const d = levelDials('hard');
  return {
    ...d,
    ...asMedium,
    challengeTierOffset: d.challengeTierOffset + D.veryHard.tierOffset,
    injuryLimit: Math.max(1, d.injuryLimit + D.veryHard.injuryLimit),
  };
}

/** Every shelter on offer (No Shelters switches them off). */
const SHELTERS: readonly string[] = OFFERED_ITEMS.filter((d) => d.type === 'shelter').map(
  (d) => d.id,
);

/**
 * The Custom rules a daily is underneath (4.6): the day's 2 biomes, Medium's
 * rows, the level's dials and Storm, the theme's twists and helpers, and the
 * day's games switched off.
 */
export function rulesOf(theme: DailyTheme, dayKey: string): CustomRules {
  const biomes = biomesOf(dayKey);
  const own = ownRules(theme);
  const dials = dailyDials(theme.level);
  if (own.includes('steepStart')) dials.fixedTiers = [3, 4, 5];
  if ('any' in theme.games && theme.games.opportunities) {
    dials.opportunitiesPerSection = D.opportunitiesPerSection;
  }
  const level = DIFFICULTY[theme.level === 'veryHard' ? 'hard' : theme.level];
  const twists: Partial<Record<TwistId, TwistStep>> = {};
  const helpers: HelperId[] = [];
  for (const r of theme.rules) {
    if ('twist' in r) twists[r.twist] = r.step ?? 1;
    if ('helper' in r) helpers.push(r.helper);
  }
  return {
    biomes: [...biomes],
    tilesPerBiome: sectionRowsFor('medium', BALANCE.trail.middleRows),
    dials,
    storm: level.storm,
    stormFastLastThird: level.stormFastLastThird,
    weather: 'usual',
    gamesOff: gamesOf(theme, dayKey, biomes).off,
    itemsOff: own.includes('noShelters') ? [...SHELTERS] : [],
    twists,
    helpers,
  };
}

// ── The paths (76-daily-paths-geocache-and-gallery.md, section 1) ──────────

/** A theme's kind of path: Set (one class), Pick, Random or Surprise. */
export type DailyPathKind = 'set' | 'pick' | 'random' | 'surprise';

export const pathKind = (path: DailyPath): DailyPathKind =>
  typeof path === 'object' ? 'set' : path;

/** A hiker's paths, as tree ids in their order (none for a hiker without paths). */
export const treeIdsOf = (hikerId: string): string[] =>
  (TREES_BY_HIKER.get(hikerId)?.trees ?? []).map((t) => t.id);

/** A hiker's tree of a class, else their first (Ellie on Garbage Day: her Chef path). */
export function treeOfClass(hikerId: string, cls: ClassId): string | undefined {
  const trees = TREES_BY_HIKER.get(hikerId)?.trees ?? [];
  return (trees.find((t) => t.cls === cls) ?? trees[0])?.id;
}

/**
 * The path a hiker shows in the window and starts on, before Random's roll:
 * Set, the class's; Pick, the pass's pick (else the first); Random and
 * Surprise, the first. A pick that isn't one of the hiker's paths is ignored.
 */
export function chosenPath(
  theme: Pick<DailyTheme, 'path'>,
  hikerId: string,
  picks: Readonly<Record<string, string>> = {},
): string | undefined {
  const path = theme.path;
  if (typeof path === 'object') return treeOfClass(hikerId, path.set);
  const trees = treeIdsOf(hikerId);
  const picked = picks[hikerId];
  if (path === 'pick' && picked && trees.includes(picked)) return picked;
  return trees[0];
}

/**
 * Random's paths for a try (1.1): one roll per hiker with paths, in party
 * order, from the day's `paths|try<n>` stream. The same day and try always
 * roll the same.
 */
export function rollPaths(
  dayKey: string,
  ids: readonly string[],
  tryNo: number,
): Record<string, string> {
  const rng = dayRng(dayKey, `paths|try${tryNo}`);
  const out: Record<string, string> = {};
  for (const id of ids) {
    const trees = treeIdsOf(id);
    if (trees.length) out[id] = pick(rng, trees);
  }
  return out;
}

/** The paths a try starts on (1.4), by hiker id; hikers without paths are left out. */
export function pathsFor(
  daily: Pick<Daily, 'dayKey' | 'theme' | 'hikers'>,
  picks: Readonly<Record<string, string>>,
  tryNo: number,
): Record<string, string> {
  if (daily.theme.path === 'random') return rollPaths(daily.dayKey, daily.hikers.ids, tryNo);
  const out: Record<string, string> = {};
  for (const id of daily.hikers.ids) {
    const tree = chosenPath(daily.theme, id, picks);
    if (tree) out[id] = tree;
  }
  return out;
}

// ── The whole day ──────────────────────────────────────────────────────────

/** Everything the window and the hike need for one pass's daily today. */
export interface Daily {
  dayKey: string;
  theme: DailyTheme;
  biomes: [BiomeId, BiomeId];
  hikers: DailyHikers;
  games: DailyGames;
  rules: CustomRules;
  own: DailyRuleId[];
  bonus: { gold: number; prism: number };
  /** The trail's seed: the day's, the same for every try. */
  seed: number;
}

/** The day's daily for a pass (a New Faces theme: for this try). */
export function dailyFor(dayKey: string, pass: PassHikers, tryNo = 1): Daily {
  const theme = themeOf(dayKey);
  const rules = rulesOf(theme, dayKey);
  const biomes = biomesOf(dayKey);
  return {
    dayKey,
    theme,
    biomes,
    hikers: hikersOf(theme, dayKey, pass, tryNo),
    games: gamesOf(theme, dayKey, biomes),
    rules,
    own: ownRules(theme),
    bonus: bonusOf(rules),
    seed: daySeed(dayKey),
  };
}

/** The hike's `state.daily` for a try, with the paths it started on (76, section 1.4). */
export function dailyState(
  daily: Daily,
  tryNo: number,
  paths: Readonly<Record<string, string>> = {},
): DailyState {
  return {
    dayKey: daily.dayKey,
    themeId: daily.theme.id,
    level: daily.theme.level,
    rules: daily.own,
    ...(daily.games.one ? { oneGame: daily.games.one } : {}),
    trial: [...daily.hikers.trial],
    tryNo,
    ...(Object.keys(paths).length ? { paths: { ...paths } } : {}),
  };
}
