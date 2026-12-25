/**
 * Trail passes and their hike slots (46-menu-and-trail-passes.md, section 3).
 *
 * Each player on this computer has a trail pass: their own record, caps,
 * unlocks and 3 hike slots. The list lives under one key; each slot's game
 * under its own, `serialize`d exactly as the old single autosave was. Pure
 * functions over a `StorageLike`, like `autosave.ts`: every storage call is
 * in try/catch, so a private window or full storage never crashes the game.
 */
import { andNames, isOnline, type CoopOrder, type PlayerIndex } from '../engine/coop';
import { BALANCE } from '../config/balance';
import {
  DIFFICULTY,
  DIFFICULTY_IDS,
  readDifficulty,
  type DifficultyId,
  type HikeLength,
} from '../config/difficulty';
import { BIOME_IDS } from '../content/biomes';
import {
  isPlayerColorId,
  DEFAULT_PLAYER_COLORS,
  type PlayerColorId,
} from '../content/playerColors';
import { openHikerIds } from '../content/hikerLocks';
import { isPackId, RETIRED_CHOICE_PACKS, type PackId } from '../content/packs';
import { ROSTER } from '../content/roster';
import {
  isNightmareStep,
  isUnlockId,
  type CardFoil,
  type NightmareStep,
  type UnlockId,
} from '../content/unlocks';
import {
  deserialize,
  isHikeOver,
  serialize,
  type BiomeId,
  type GameState,
  type HikerId,
  type LoadResult,
  summitReached,
} from '../engine';
import {
  CUSTOM_MEDIUM,
  customHardness,
  readCustomRules,
  shownHardness,
  type CustomRules,
} from '../engine/custom';
import { runBiomes } from '../engine/run';
import { CLASS_IDS, type ClassId } from '../engine/types';
import {
  blackDiamondScore,
  compareBlackDiamond,
  hikeScore,
  type BlackDiamondScore,
} from '../engine/score';
import { AUTOSAVE_KEY, loadAutosave, type StorageLike } from './autosave';
import { keptRules } from './customKept';
import { bonusOf, todayKey } from './dailyDay';
import { capsEarned, earnCaps, earnInputOf, readCaps } from './goldenCaps';
import {
  addPastHike,
  keepHistories,
  newBlackDiamondTrail,
  pastHikeOf,
  readPastHikes,
  type PastHike,
  type PastDaily,
} from './pastHikes';
import {
  backfillStamps,
  earnStamps,
  freshStamps,
  readStamps,
  settleStamps,
  stampsFor,
  type StampState,
} from './stamps';
import { ownsColor, readColors } from './playerColors';
import { earnUnlocks } from './unlocks';

const W = BALANCE.ui.who;
const S = BALANCE.score;

/**
 * The pass list's version. 2 (55-medium-fixes-caps-and-the-shop.md, section
 * 21): the Trading Post's keys, card art, cosmetics, looks, unopened packs,
 * repeats and best tiers. A version 1 list is read and filled in. 3
 * (56-custom-black-diamond-and-shop.md, section 17.2): Black Diamond's new
 * trail starts fresh, so an older pass's record is rebuilt from its new-trail
 * tries (none yet). 4 (58-hikers-unlocks-and-crafters.md, section 23): unlocks
 * (`unlocks`, `unlocksNew`) and Tier V wins (`record.tierVWins`), from none;
 * a pass then earns what its Past Hikes already meet as it loads. 5
 * (59-injuries-slots-and-black-diamond.md, sections 11 to 13 and 21): a
 * ripped pack's cashed-in repeats (`draw.cashed`; an older one paid every
 * repeat in full), the Nightmare card's step (`nightmareSteps`), the two new
 * Black Diamond flags, and Past Hikes' areas (`area`; an older record works
 * its area out from rows climbed). 6 (74-stamps-daily-and-pass-and-play.md):
 * stamps and the Daily Challenge. 7 (76-daily-paths-geocache-and-gallery.md,
 * section 11): hats are gone (`style.hats` and every `hat:` cosmetic are
 * dropped, with no refund); the Art gallery's `record.seenItems` and
 * `record.metRangers` (empty on an older pass); the daily's path picks
 * (`daily.paths`) and the codes used (`codesUsed`). 8
 * (77-new-hikers-citro-tub-and-sounds.md, section 11): the luck game Citro
 * Tub is gone and Gone Fishin' is called Citro Tub, so a pass that met
 * `citroTub` has met `goneFishin`, and one that saw the `gone-fishin` card
 * has seen `citro-tub` (the Minigame Gallery's tile settings are the
 * device's, not the pass's).
 */
export const PASS_VERSION = 8;
/** The versions `readPasses` can read: older ones are filled in. */
const READABLE_VERSIONS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8];
/** Games renamed in a pass's `metGames`, by the version that renamed them (77, section 11). */
const RENAMED_GAMES: Readonly<Record<string, { before: number; to: string }>> = {
  citroTub: { before: 8, to: 'goneFishin' },
};
/**
 * Cards renamed in a pass's `seenCards`, the same way: Gone Fishin's card is
 * gone and its game is Citro Tub's, so a pass that saw it has seen Citro Tub
 * (77, section 6).
 */
const RENAMED_SEEN: Readonly<Record<string, { before: number; to: string }>> = {
  'gone-fishin': { before: 8, to: 'citro-tub' },
};
export const PASSES_KEY = 'hike-in-the-woods/passes';

export type PassColor = keyof typeof W.passColors;
export const PASS_COLORS = Object.keys(W.passColors) as PassColor[];
export const passColorHex = (c: PassColor): string => W.passColors[c] ?? W.passColors.blue;

/** A pass's place for a hike: 0, 1 or 2 (shown as Slot 1–3). */
export type SlotIndex = 0 | 1 | 2;
export const SLOT_INDEXES: readonly SlotIndex[] = [0, 1, 2];

/**
 * Where a pass keeps a hike: one of its 3 slots, or its daily slot
 * (74-stamps-daily-and-pass-and-play.md, section 4.6), apart from them.
 */
export type SlotPlace = SlotIndex | 'daily';
export const SLOT_PLACES: readonly SlotPlace[] = [...SLOT_INDEXES, 'daily'];

export interface SlotInfo {
  /**
   * Standard, a Custom hike (56-custom-black-diamond-and-shop.md, section 8),
   * or a Daily Challenge try (74, section 4.6: in the daily slot).
   */
  mode: 'standard' | 'custom' | 'daily';
  /** A daily try's day and theme. */
  daily?: { dayKey: string; themeId: string };
  /** A Custom hike's hardness as shown (one decimal): the slot's `CUSTOM · HARDNESS 1.4`. */
  hardness?: number;
  /** The hike's level (54, section 5.5). */
  difficulty: DifficultyId;
  /** 2 biomes or 3 (missing on older slots: full). */
  length?: HikeLength;
  /** ISO date. */
  started: string;
  seed: number;
  /** The hike has ended. */
  over: boolean;
  /** Its end is already in the pass's record. */
  recorded: boolean;
  /** Pass and play (72, section 1.5): player 2's pass, shown `CO-OP WITH {name}`. */
  coop?: { passId: string; name: string };
  /** Online co-op (87, section 3): every player's name, the host's first; shown `ONLINE`. */
  online?: string[];
  /** When it was last opened (ISO), for LAST PLAYED at the Trailhead (93, section 2.2). */
  played?: string;
}

/** A best score: the overall's average and its letter. */
export interface Best {
  average: number;
  letter: string;
}

/** The best for each level and length. */
export type BestBy = Partial<Record<DifficultyId, Partial<Record<HikeLength, Best>>>>;

/** Black Diamond's best try (54, section 7.4): its counters and how many days it lasted. */
export interface BlackDiamondBest extends BlackDiamondScore {
  days: number;
}

export interface PassRecord {
  /** Hikes started. */
  hikes: number;
  /** Hikes that ended: the summit, or abandoned. */
  finished: number;
  summits: number;
  /** The best finished hike, by its score's average (any level: the older screens' best). */
  best: Best | null;
  /**
   * The best finished hike for each level and length (54, section 3.2).
   * Passes from before levels: from their Past Hikes.
   */
  bestBy: BestBy;
  /** Summits by level (54, section 5.5). Passes from before levels: from their Past Hikes. */
  summitsBy: Partial<Record<DifficultyId, number>>;
  /** The level and length last picked on How Hard? (54, section 5.2): it opens on them. */
  lastDifficulty: DifficultyId | null;
  lastLength: HikeLength | null;
  /** Pass and play's last order (72, section 1.3): How do you take turns? opens on it. */
  lastCoopOrder?: CoopOrder;
  /**
   * Black Diamond (54, section 7.4): the best try (more rows climbed, then
   * more challenges beaten, then more items crafted), how many tries ended,
   * and where the latest [8] ended, newest first (the tracker's ✕ marks).
   * Black Diamond hikes don't change the letter bests. Passes from before
   * this: from their Past Hikes.
   */
  bestBlackDiamond: BlackDiamondBest | null;
  blackDiamondTries: number;
  blackDiamondEnds: number[];
  /** Every biome a hike of this pass has reached. */
  biomes: BiomeId[];
  lastBiome: BiomeId | null;
  /**
   * Every minigame a hike of this pass has played, by catalog id (the
   * Gallery unlocks these: 48-hikers-games-and-gallery.md, section 10.2).
   */
  metGames: string[];
  /**
   * Every card a hike of this pass has revealed, by poster key: the card's id,
   * and `<id>--<version>` for a version (the Gallery's Art wall shows these:
   * 49-tutorial-gallery-and-rewards.md, section 1.2).
   */
  seenCards: string[];
  /**
   * Every item a hiker on this pass has held, by item id (76-daily-paths-
   * geocache-and-gallery.md, section 5.6: the Art gallery's ITEMS). Passes
   * from before start with none.
   */
  seenItems: string[];
  /**
   * The rangers met on this pass (76, section 5.6: RANGERS): station themes
   * (`themeId`), and `'trader'` for the Traveling Trader. Passes from before
   * start with none.
   */
  metRangers: string[];
  /**
   * The Locked hikers this pass has opened with a key (49-tutorial-gallery-
   * and-rewards.md, section 3.1). The six open from the start aren't listed.
   */
  unlocked: string[];
  /**
   * The Team Builder's four CUSTOM lineups (49, section 4.2): 4 rows of 4
   * spots, each a class or blank (any class).
   */
  teamBuilds: (ClassId | null)[][];
  /**
   * The tutorial lessons this pass finished, by id (49, section 9.1). The
   * booklet replaced the tutorial (78, section 9): old passes keep theirs,
   * and nothing adds to it now.
   */
  tutorials: string[];
  /**
   * The hikers last picked on the Minigame Gallery's Who's Playing? (50-
   * gallery-mode-fixes-and-new-looks.md, section 1.1), up to 4, so the next
   * visit starts with them.
   */
  galleryHikers: string[];
  /**
   * The highest Skill Trail tier each hiker has reached on this pass (55,
   * section 15.3: the golden and prismatic cards' medallion), updated at
   * each hike's end. A hiker who isn't here reads as 1 (`bestTierOf`).
   */
  bestTier: Record<string, number>;
  /**
   * Every finished hike, newest first (51-past-hikes-pop-up-shops-and-trail-
   * signs.md, section 1.2): the Gallery's Past Hikes. Passes from before it
   * read as none, then get their finished slots back (`backfillPastHikes`).
   */
  pastHikes: PastHike[];
  /**
   * Custom's presets (56-custom-black-diamond-and-shop.md, section 6): up
   * to `BALANCE.custom.presetsMax` named setups. Passes from before Custom
   * have none.
   */
  customPresets: CustomPreset[];
  /** The last Custom setup started: the Custom Hike window opens on it (section 6). */
  lastCustom: CustomRules | null;
  /**
   * Tier V minigame challenges beaten, across hikes (58-hikers-unlocks-and-
   * crafters.md, section 17: the Nightmare TrailMate). Custom hikes don't
   * count. Passes from before it start at 0.
   */
  tierVWins: number;
}

/** A named Custom setup (56, section 6). */
export interface CustomPreset {
  name: string;
  rules: CustomRules;
}

export type Slots = [SlotInfo | null, SlotInfo | null, SlotInfo | null];

/** A golden or prismatic card (55, section 15), or a Nightmare one (58, section 14). */
export type Foil = CardFoil;

/** A pack in the Trading Post's machine (55, section 13.1). */
export type { PackId };

/** The card art a pass owns and shows (55, section 15.4). */
export interface PassArt {
  owned: Record<string, Foil[]>;
  /** The version showing for a hiker; Standard when they're not here. */
  shown: Record<string, Foil>;
  /** When each was bought (ISO dates, for the postmark). */
  bought: Record<string, Partial<Record<Foil, string>>>;
}

/** The looks a pass has on (55, sections 16 to 19). */
export interface PassStyle {
  flag?: string;
  /** Flags drop onto beaten challenges' tiles (on unless switched off). */
  plantFlags: boolean;
  table?: string;
  device?: string;
  cover?: string;
  /**
   * Each spot's player color, Player 1 to 4 (56-custom-black-diamond-and-
   * shop.md, section 19.3): four, owned, none twice. Token rings (`ring`)
   * are gone (19.2).
   */
  colors: PlayerColorId[];
  /** The color picked in the tent at the Trailhead (87-online-co-op.md, section 2.3). */
  roomColor?: PlayerColorId;
}

/**
 * A one-time note for the Trading Post's next visit, which shows it and then
 * clears it (56, section 19.2): token rings paid back.
 */
export type PassNotice =
  | { kind: 'rings'; gold: number; prism: number }
  /** The Choice packs left in the tray, paid back (56, section 22.2). */
  | { kind: 'choicePacks'; gold: number }
  /**
   * Something the pass unlocked in the shop (58, section 13), and the level
   * that did it where one did; a Nightmare card's step (59, section 12). The
   * menu shows these too.
   */
  | { kind: 'unlock'; id: UnlockId; level?: DifficultyId; step?: NightmareStep };

/**
 * A pack's cards, drawn when it's ripped and kept on it until a hiker is
 * chosen, so closing it halfway never draws again (55, section 14).
 */
export interface SavedDraw {
  /** In a bundle: which of its packs this is (it has left `inside`). */
  pack?: PackId;
  /** A typed pack's type (a Random type is picked when it's drawn). */
  type?: string;
  /** The hikers, in their places. */
  cards: string[];
  /**
   * The repeats already paid, as each was turned over (56, section 23.2):
   * coming back to the pack shows them paid, and never pays twice.
   */
  counted?: string[];
  /**
   * The step each of those paid (1 to 3), so a pack reopened after another
   * counted the same hiker still shows its own.
   */
  paidSteps?: Record<string, number>;
  /**
   * Of those, the ones paid their full reward (59-injuries-slots-and-black-
   * diamond.md, section 11): a Mini Pack's, cashed in as they turned. They
   * can't be cashed in again. A pack ripped before (pass version 4) paid
   * every repeat in full as it turned: all of its counted ones.
   */
  cashed?: string[];
}

/**
 * A pack bought but not opened yet (55, section 11.3); a bundle keeps its
 * packs in `inside`, picked when it's first opened.
 */
export interface UnopenedPack {
  pack: PackId;
  inside?: PackId[];
  /** Ripped, with its cards drawn, and no hiker chosen yet. */
  draw?: SavedDraw;
  /** A bundle's packs already opened, and who was kept from each. */
  done?: { pack: PackId; kept: string[] }[];
}

/** A pass's Daily Challenge (74-stamps-daily-and-pass-and-play.md, sections 4.6 to 4.8). */
export interface PassDaily {
  /** The day the first summit's bonus was paid (`YYYY-MM-DD`). */
  paidDay?: string;
  /** The best summit on a day: its grade (and average, to compare) and days. */
  best?: { day: string; grade: string; average: number; days: number };
  /** A day a try ended without a summit (`TRIED`). */
  tried?: string;
  /** Tries started on a day. */
  tries?: { day: string; n: number };
  /** The daily slot's hike. */
  slot?: SlotInfo;
  /**
   * The paths picked in a Pick theme's window (76, section 1.4): each hiker's
   * tree by hiker id, for one day. A new day's window ignores them.
   */
  paths?: { day: string; picks: Record<string, string> };
}

export interface TrailPass {
  /** 'p_' + 10 base-36 characters; kept when moved by save code. */
  id: string;
  /** NO. 001 on the card. */
  no: number;
  /** 1–12 characters. */
  name: string;
  color: PassColor;
  /** The photo on the pass and the menu chip. */
  favorite: HikerId;
  /** ISO date. */
  created: string;
  lastPlayed: string | null;
  lastSlot: SlotPlace | null;
  slots: Slots;
  record: PassRecord;
  /** The Daily Challenge on this pass (74, section 4.6 to 4.8): none until the first try. */
  daily?: PassDaily;
  /** Golden and prismatic caps (55, section 9): earned by playing, spent in the Trading Post. */
  caps: { gold: number; prism: number };
  /**
   * Every golden and prismatic cap earned by playing, spent or not: hikes and
   * repeats, not the welcome gift (YOUR HIKERS' "Golden caps earned", 10.3).
   */
  capsEarned: { gold: number; prism: number };
  /**
   * Stamps (74-stamps-daily-and-pass-and-play.md, section 3.5): the counts,
   * the tiers earned, the caps waiting in the Gallery and the pass's row.
   */
  stamps: StampState;
  /** Golden and prismatic keys (55, section 12). */
  keys: { gold: number; prism: number };
  art: PassArt;
  /** Every cosmetic owned, by id: flags, table skins, player colors, device colors, covers. */
  cosmetics: string[];
  style: PassStyle;
  /** Notes the Trading Post shows once and clears (none: nothing to say). */
  notices?: PassNotice[];
  /**
   * What the pass has unlocked in the shop (58-hikers-unlocks-and-crafters.md,
   * section 13), earned once and kept. Passes from before earn theirs as they
   * load.
   */
  unlocks: UnlockId[];
  /** Of those, the ones not looked at in the shop yet: their `NEW` tag. */
  unlocksNew: UnlockId[];
  /** Codes from Settings that work once a pass, once used (76, section 10: SYLLABUS). */
  codesUsed?: string[];
  /**
   * Each hiker's Nightmare card step (59-injuries-slots-and-black-diamond.md,
   * section 12), by roster id: the furthest a Black Diamond hike with them
   * went (The Embers, The Blaze, the summit), kept once earned. It sets the
   * card's price; the summit gives it.
   */
  nightmareSteps: Record<string, NightmareStep>;
  unopened: UnopenedPack[];
  /** Each hiker's repeats from packs, 0 to 3 (55, section 13.4). */
  repeats: Record<string, number>;
  packsOpened: number;
  /**
   * Hiker Select's sort choices on this pass (71-phone-select-and-audit.md,
   * section 8). Left out on a pass from before: Hiker Select gives it this
   * device's choices once, as it opens.
   */
  select?: SelectPrefs;
}

/**
 * ORDER, GROUP BY, ONE CARD PER PATH, SHOW LOCKED and the hidden rows for
 * each GROUP BY. The ids are Hiker Select's (`ui/select/sorting.ts`), which
 * reads an unknown one as its default.
 */
export interface SelectPrefs {
  order: string;
  group: string;
  perPath: boolean;
  showLocked: boolean;
  /** Each GROUP BY's hidden rows: `{ "class": ["leader"] }`. */
  hidden: Record<string, string[]>;
}

/** A new pass's: unlock order, no groups, every card, the locked ones too, none hidden. */
export const NEW_PASS_SELECT: Readonly<SelectPrefs> = {
  order: 'unlock',
  group: 'none',
  perPath: false,
  showLocked: true,
  hidden: {},
};

export interface PassList {
  passVersion: typeof PASS_VERSION;
  passes: TrailPass[];
  /** The pass picked last. */
  last: string | null;
}

export const emptyPassList = (): PassList => ({
  passVersion: PASS_VERSION,
  passes: [],
  last: null,
});

export const slotKey = (passId: string, slot: SlotPlace): string =>
  `hike-in-the-woods/slot/${passId}/${slot === 'daily' ? 'daily' : slot + 1}`;
export const brokenKey = (day: string): string => `hike-in-the-woods/passes-broken-${day}`;

/** "2026-12-03", for keys. */
export const dayOf = (iso: string): string => iso.slice(0, 10);

// ---------------------------------------------------------------- storage

function get(storage: StorageLike | undefined, key: string): string | null {
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function set(storage: StorageLike | undefined, key: string, value: string): boolean {
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function remove(storage: StorageLike | undefined, key: string): boolean {
  if (!storage) return false;
  try {
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

// ------------------------------------------------------------ the shape

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown, or = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : or);
const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const isSlot = (v: unknown): v is SlotPlace => v === 0 || v === 1 || v === 2 || v === 'daily';
const isBiome = (v: unknown): v is BiomeId =>
  typeof v === 'string' && (BIOME_IDS as readonly string[]).includes(v);
const isColor = (v: unknown): v is PassColor =>
  typeof v === 'string' && (PASS_COLORS as readonly string[]).includes(v);

function slotInfoFrom(v: unknown): SlotInfo | null {
  if (!isRecord(v)) return null;
  const custom = v.mode === 'custom';
  const daily =
    v.mode === 'daily' &&
    isRecord(v.daily) &&
    typeof v.daily.dayKey === 'string' &&
    typeof v.daily.themeId === 'string'
      ? { dayKey: v.daily.dayKey, themeId: v.daily.themeId }
      : null;
  return {
    mode: daily ? 'daily' : custom ? 'custom' : 'standard',
    ...(daily ? { daily } : {}),
    // Hardness runs from below Easy to past Black Diamond; none kept: the slot works it out.
    ...(custom && typeof v.hardness === 'number' && Number.isFinite(v.hardness)
      ? {
          hardness: Math.max(
            BALANCE.custom.hardness.min,
            Math.min(BALANCE.custom.hardness.max, v.hardness),
          ),
        }
      : {}),
    difficulty: readDifficulty(v.difficulty),
    ...(v.length === 'normal' || v.length === 'full' ? { length: v.length } : {}),
    started: str(v.started) ?? new Date(0).toISOString(),
    seed: num(v.seed),
    over: v.over === true,
    recorded: v.recorded === true,
    ...(isRecord(v.coop) && typeof v.coop.passId === 'string' && typeof v.coop.name === 'string'
      ? { coop: { passId: v.coop.passId, name: v.coop.name } }
      : {}),
    ...(Array.isArray(v.online) &&
    v.online.length > 1 &&
    v.online.every((n) => typeof n === 'string')
      ? { online: v.online.slice(0, BALANCE.online.players) as string[] }
      : {}),
    ...(str(v.played) ? { played: str(v.played)! } : {}),
  };
}

/** A pass's daily, read leniently: a part that doesn't read is left out. */
function readDaily(v: unknown): { daily?: PassDaily } {
  if (!isRecord(v)) return {};
  const day = (x: unknown) => (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : null);
  const b = isRecord(v.best) ? v.best : null;
  const t = isRecord(v.tries) ? v.tries : null;
  const slot = slotInfoFrom(v.slot);
  const out: PassDaily = {
    ...(day(v.paidDay) ? { paidDay: day(v.paidDay)! } : {}),
    ...(b && day(b.day) && typeof b.grade === 'string'
      ? {
          best: {
            day: day(b.day)!,
            grade: b.grade,
            average: num(b.average),
            days: Math.max(1, Math.round(num(b.days, 1))),
          },
        }
      : {}),
    ...(day(v.tried) ? { tried: day(v.tried)! } : {}),
    ...(t && day(t.day)
      ? { tries: { day: day(t.day)!, n: Math.max(0, Math.round(num(t.n))) } }
      : {}),
    ...(slot?.mode === 'daily' ? { slot } : {}),
    ...(readPathPicks(v.paths, day) ? { paths: readPathPicks(v.paths, day)! } : {}),
  };
  return Object.keys(out).length ? { daily: out } : {};
}

/** A daily's path picks (76, section 1.4), or null when they don't read. */
function readPathPicks(v: unknown, day: (x: unknown) => string | null): PassDaily['paths'] | null {
  if (!isRecord(v) || !day(v.day) || !isRecord(v.picks)) return null;
  const picks: Record<string, string> = {};
  for (const [hikerId, treeId] of Object.entries(v.picks)) {
    if (typeof treeId === 'string' && treeId) picks[hikerId] = treeId;
  }
  return { day: day(v.day)!, picks };
}

/** A list of strings, read leniently: anything else is left out, and none twice. */
const uniqueStrs = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((g): g is string => typeof g === 'string'))] : [];

const LENGTHS: readonly HikeLength[] = ['normal', 'full'];

function readBest(v: unknown): Best | null {
  return isRecord(v) && typeof v.average === 'number' && typeof v.letter === 'string'
    ? { average: v.average, letter: v.letter }
    : null;
}

function readBestBy(v: Record<string, unknown>): BestBy {
  const out: BestBy = {};
  for (const id of DIFFICULTY_IDS) {
    const by = v[id];
    if (!isRecord(by)) continue;
    for (const length of LENGTHS) {
      const best = readBest(by[length]);
      if (best) out[id] = { ...out[id], [length]: best };
    }
  }
  return out;
}

function readSummitsBy(v: Record<string, unknown>): Partial<Record<DifficultyId, number>> {
  const out: Partial<Record<DifficultyId, number>> = {};
  for (const id of DIFFICULTY_IDS) if (num(v[id]) > 0) out[id] = Math.round(num(v[id]));
  return out;
}

/** A best with this hike, if it's better (a higher average). */
export function betterBest(best: Best | null | undefined, average: number, letter: string): Best {
  return !best || average > best.average ? { average, letter } : best;
}

/** Bests by level and length, from Past Hikes (a pass from before levels). Black Diamond has no letters. */
export function bestByOf(hikes: readonly PastHike[]): BestBy {
  const out: BestBy = {};
  for (const h of hikes) {
    // Black Diamond keeps its own record, and Custom hikes aren't Standard's bests (56, section 8).
    if (h.blackDiamond || h.custom) continue;
    const by = out[h.level] ?? {};
    by[h.length] = betterBest(by[h.length], h.card.average, h.card.overall);
    out[h.level] = by;
  }
  return out;
}

/** Summits by level, from Past Hikes (a pass from before levels). */
export function summitsByOf(hikes: readonly PastHike[]): Partial<Record<DifficultyId, number>> {
  const out: Partial<Record<DifficultyId, number>> = {};
  for (const h of hikes) if (h.summit && !h.custom) out[h.level] = (out[h.level] ?? 0) + 1;
  return out;
}

/** The better of two Black Diamond tries (the first, on a tie). */
export function betterBlackDiamond(
  best: BlackDiamondBest | null | undefined,
  next: BlackDiamondBest,
): BlackDiamondBest {
  return !best || compareBlackDiamond(next, best) > 0 ? next : best;
}

/**
 * Black Diamond's record from Past Hikes (a pass from before it kept one,
 * or from before the new trail): only the new trail's tries (`trail: 2`;
 * 56, section 17.2), since its rows can't be compared with the old ones.
 */
export function blackDiamondOf(
  hikes: readonly PastHike[],
): Pick<PassRecord, 'bestBlackDiamond' | 'blackDiamondTries' | 'blackDiamondEnds'> {
  let best: BlackDiamondBest | null = null;
  const tries = hikes.filter((h) => h.blackDiamond && h.trail === 2);
  for (const h of tries) {
    const bd = h.blackDiamond!;
    best = betterBlackDiamond(best, {
      climbed: bd.climbed,
      beaten: bd.beaten,
      crafted: bd.crafted,
      days: h.day,
    });
  }
  return {
    bestBlackDiamond: best,
    blackDiamondTries: tries.length,
    blackDiamondEnds: tries.slice(0, S.blackDiamondEnds).map((h) => h.blackDiamond!.climbed),
  };
}

/** A kept best, read leniently. */
function readBlackDiamondBest(v: unknown): BlackDiamondBest | null {
  if (!isRecord(v) || typeof v.climbed !== 'number') return null;
  const whole = (x: unknown) => Math.max(0, Math.round(num(x)));
  return {
    climbed: whole(v.climbed),
    beaten: whole(v.beaten),
    crafted: whole(v.crafted),
    days: whole(v.days),
  };
}

const strs = (v: unknown): string[] =>
  Array.isArray(v) ? [...new Set(v.filter((g): g is string => typeof g === 'string'))] : [];
const isFoil = (v: unknown): v is Foil => v === 'gold' || v === 'prism' || v === 'nightmare';

/** The pass's card art, read leniently: a version shows only if it's owned. */
function readArt(v: unknown): PassArt {
  const o = isRecord(v) ? v : {};
  const owned: PassArt['owned'] = {};
  if (isRecord(o.owned)) {
    for (const [id, list] of Object.entries(o.owned)) {
      const foils = Array.isArray(list) ? [...new Set(list.filter(isFoil))] : [];
      if (foils.length) owned[id] = foils;
    }
  }
  const shown: PassArt['shown'] = {};
  if (isRecord(o.shown)) {
    for (const [id, f] of Object.entries(o.shown))
      if (isFoil(f) && owned[id]?.includes(f)) shown[id] = f;
  }
  const bought: PassArt['bought'] = {};
  if (isRecord(o.bought)) {
    for (const [id, b] of Object.entries(o.bought)) {
      if (!isRecord(b)) continue;
      const dates: Partial<Record<Foil, string>> = {};
      for (const f of ['gold', 'prism', 'nightmare'] as const) {
        const date = str(b[f]);
        if (date) dates[f] = date;
      }
      if (Object.keys(dates).length) bought[id] = dates;
    }
  }
  return { owned, shown, bought };
}

const STYLE_PICKS = ['flag', 'table', 'device', 'cover'] as const;

/**
 * The pass's looks, read leniently: flags are planted unless switched off,
 * and each spot has an owned player color (a pass from before has the four
 * defaults). A token ring's pick (`ring`) is gone (56, section 19.2).
 */
function readStyle(v: unknown, cosmetics: readonly string[]): PassStyle {
  const o = isRecord(v) ? v : {};
  // Hats are gone (76, section 2): a pass's `hats` is left behind.
  const has = { cosmetics: [...cosmetics] };
  const colors = readColors(o.colors, (id) => ownsColor(has, id));
  const style: PassStyle = { plantFlags: o.plantFlags !== false, colors };
  for (const k of STYLE_PICKS) {
    const pick = str(o[k]);
    if (pick) style[k] = pick;
  }
  const room = str(o.roomColor);
  if (room && isPlayerColorId(room) && ownsColor(has, room)) style.roomColor = room;
  return style;
}

/** Packs bought and not opened yet, read leniently (`from`: the pass list's version). */
function readUnopened(v: unknown, from: number): UnopenedPack[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((u): UnopenedPack[] => {
    if (!isRecord(u) || !isPackId(u.pack)) return [];
    // A bundle's packs, repeats kept (a Booster Box can hold two of one).
    const inside = Array.isArray(u.inside) ? u.inside.filter(isPackId) : null;
    const draw = readDraw(u.draw, from);
    const done = Array.isArray(u.done)
      ? u.done.flatMap((d): { pack: PackId; kept: string[] }[] =>
          isRecord(d) && isPackId(d.pack) ? [{ pack: d.pack, kept: strings(d.kept) }] : [],
        )
      : null;
    return [
      {
        pack: u.pack,
        ...(inside ? { inside } : {}),
        ...(draw ? { draw } : {}),
        ...(done?.length ? { done } : {}),
      },
    ];
  });
}

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string' && s !== '') : [];

/**
 * A ripped pack's cards, read leniently: none without any cards. From before
 * pass version 5, every counted repeat was paid in full: it's cashed in.
 */
function readDraw(v: unknown, from: number): SavedDraw | null {
  if (!isRecord(v)) return null;
  const cards = strings(v.cards);
  if (!cards.length) return null;
  const type = str(v.type);
  // The repeats already paid: drawn in this pack, each once.
  const counted = [...new Set(strings(v.counted).filter((id) => cards.includes(id)))];
  const steps = isRecord(v.paidSteps) ? v.paidSteps : {};
  const paidSteps: Record<string, number> = {};
  for (const id of counted) {
    const n = steps[id];
    if (typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= BALANCE.packs.repeats) {
      paidSteps[id] = n;
    }
  }
  const cashed =
    from < 5 ? counted : [...new Set(strings(v.cashed).filter((id) => counted.includes(id)))];
  return {
    ...(isPackId(v.pack) ? { pack: v.pack } : {}),
    ...(type ? { type } : {}),
    cards,
    ...(counted.length ? { counted } : {}),
    ...(Object.keys(paidSteps).length ? { paidSteps } : {}),
    ...(cashed.length ? { cashed } : {}),
  };
}

/**
 * The Choice packs are gone (56-custom-black-diamond-and-shop.md, section
 * 22.2): an unopened one leaves the tray and its golden caps come back; a
 * ripped one (its cards already drawn) finishes as its Random pack.
 * Idempotent: none are left once done.
 */
export function retireChoicePacks(v: unknown): { unopened: unknown[]; gold: number } {
  if (!Array.isArray(v)) return { unopened: [], gold: 0 };
  let gold = 0;
  const unopened = v.flatMap((u): unknown[] => {
    const as = isRecord(u) && typeof u.pack === 'string' ? RETIRED_CHOICE_PACKS[u.pack] : undefined;
    if (!isRecord(u) || !as) return [u];
    if (readDraw(u.draw, PASS_VERSION)) return [{ ...u, pack: as }];
    gold += BALANCE.packs.choiceRefund;
    return [];
  });
  return { unopened, gold };
}

/** A count for each hiker, read leniently: whole, and only the ones above 0. */
function readCounts(v: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!isRecord(v)) return out;
  for (const [id, n] of Object.entries(v)) {
    const k = Math.max(0, Math.round(num(n)));
    if (k > 0) out[id] = k;
  }
  return out;
}

/** The highest tier a Skill Trail goes to. */
const TOP_TIER = 4;

/** Best tiers, read leniently: each from 1 to the top tier. */
function readBestTier(v: Record<string, unknown>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, n] of Object.entries(v)) {
    if (typeof n === 'number' && Number.isFinite(n)) {
      out[id] = Math.max(1, Math.min(TOP_TIER, Math.round(n)));
    }
  }
  return out;
}

/** Best tiers with a hike's party in: each hiker's highest, where the record knows it. */
export function bestTierWith(
  best: Readonly<Record<string, number>>,
  party: readonly { id: string; characterId?: string; tier?: number }[],
): Record<string, number> {
  const out = { ...best };
  for (const h of party) {
    if (!h.tier) continue;
    const id = h.characterId ?? h.id;
    out[id] = Math.max(out[id] ?? 1, Math.min(TOP_TIER, h.tier));
  }
  return out;
}

/** A pass from before best tiers: its Past Hikes say, where they kept tiers (else 1). */
export const bestTierOfHikes = (hikes: readonly PastHike[]): Record<string, number> =>
  hikes.reduce<Record<string, number>>((best, h) => bestTierWith(best, h.party), {});

/** The highest tier a hiker has reached on this pass: 1 before any. */
export const bestTierOf = (pass: { record: Pick<PassRecord, 'bestTier'> }, hikerId: string) =>
  pass.record.bestTier[hikerId] ?? 1;

/** A new pass's Trading Post things: nothing yet, and flags planted (55, section 21). */
const freshShop = (): Pick<
  TrailPass,
  | 'capsEarned'
  | 'keys'
  | 'art'
  | 'cosmetics'
  | 'style'
  | 'unopened'
  | 'repeats'
  | 'packsOpened'
  | 'unlocks'
  | 'unlocksNew'
  | 'nightmareSteps'
> => ({
  capsEarned: { gold: 0, prism: 0 },
  keys: { gold: 0, prism: 0 },
  art: { owned: {}, shown: {}, bought: {} },
  cosmetics: [],
  style: { plantFlags: true, colors: [...DEFAULT_PLAYER_COLORS] },
  unopened: [],
  repeats: {},
  packsOpened: 0,
  unlocks: [],
  unlocksNew: [],
  nightmareSteps: {},
});

const isWhole = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** The notes waiting for the Trading Post, read leniently. */
function readNotices(v: unknown): PassNotice[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((n): PassNotice[] =>
    !isRecord(n)
      ? []
      : n.kind === 'rings' && isWhole(n.gold) && isWhole(n.prism)
        ? [{ kind: 'rings', gold: Math.round(n.gold), prism: Math.round(n.prism) }]
        : n.kind === 'choicePacks' && isWhole(n.gold)
          ? [{ kind: 'choicePacks', gold: Math.round(n.gold) }]
          : n.kind === 'unlock' && isUnlockId(n.id)
            ? [
                {
                  kind: 'unlock',
                  id: n.id,
                  ...(typeof n.level === 'string' &&
                  (DIFFICULTY_IDS as readonly string[]).includes(n.level)
                    ? { level: n.level as DifficultyId }
                    : {}),
                  ...(isNightmareStep(n.step) ? { step: n.step } : {}),
                },
              ]
            : [],
  );
}

/** Stored unlocks, read leniently: known ids, each once. */
const readUnlocks = (v: unknown): UnlockId[] =>
  Array.isArray(v) ? [...new Set(v.filter(isUnlockId))] : [];

/**
 * Token rings are gone (56, section 19.2): every ring id leaves the
 * cosmetics, and what each cost comes back, once (a pass with none left pays
 * nothing again).
 */
export function refundRings(cosmetics: readonly string[]): {
  cosmetics: string[];
  gold: number;
  prism: number;
} {
  let gold = 0;
  let prism = 0;
  for (const id of cosmetics) {
    if (!id.startsWith('ring:')) continue;
    const paid = BALANCE.cosmetics.ringRefund[id.slice('ring:'.length)];
    gold += paid?.gold ?? 0;
    prism += paid?.prism ?? 0;
  }
  return { cosmetics: cosmetics.filter((id) => !id.startsWith('ring:')), gold, prism };
}

/**
 * A stored or pasted pass, checked and filled in where a field is missing
 * (so a later version's extra fields never break it). Null when it has no
 * id or name.
 *
 * Token rings bought before they went (56, section 19.2), and Choice packs
 * still in the tray (22.2), are taken off and paid back here, with a note
 * for the Trading Post: idempotent, since they're gone once paid.
 *
 * `from` is the version it was stored at: a pass from before version 3 has
 * its Black Diamond record rebuilt from the new trail's tries (56, section 17.2).
 *
 * Then it earns any unlock it now meets (58, section 13): a pass with a P on
 * Hard earns the Diamond flag the first time it loads. Idempotent: what it
 * has earned is kept, and only the new ones get a notice.
 */
export function normalizePass(v: unknown, from: number = PASS_VERSION): TrailPass | null {
  const pass = readPass(v, from);
  return (
    pass &&
    earnUnlocks(withStamps(pass, renameStampGames(isRecord(v) ? v.stamps : undefined, from)))
  );
}

/** The games its stamps have seen, renamed as `metGames` is (77, section 11). */
function renameStampGames(v: unknown, from: number): unknown {
  if (!isRecord(v) || !isRecord(v.seen) || !Array.isArray(v.seen.games)) return v;
  const games = v.seen.games.map((g: unknown) => {
    const renamed = typeof g === 'string' ? RENAMED_GAMES[g] : undefined;
    return renamed && from < renamed.before ? renamed.to : g;
  });
  return { ...v, seen: { ...v.seen, games: [...new Set(games)] } };
}

/**
 * Its stamps (74, section 3.6): as kept, with any tier it now meets; a pass
 * from before stamps works them out once from its record and Past Hikes.
 */
function withStamps(pass: TrailPass, v: unknown): TrailPass {
  const kept = readStamps(v);
  if (kept) return settleStamps({ ...pass, stamps: kept });
  return backfillStamps(pass, pass.record.pastHikes, pass.record.tierVWins);
}

function readPass(v: unknown, from: number): TrailPass | null {
  if (!isRecord(v)) return null;
  const id = str(v.id);
  const name = str(v.name);
  if (!id || !name) return null;
  const r = isRecord(v.record) ? v.record : {};
  const best = isRecord(r.best) ? r.best : null;
  const slots = Array.isArray(v.slots) ? v.slots : [];
  const pastHikes = readPastHikes(r.pastHikes);
  const rings = refundRings(strs(v.cosmetics));
  // Hats are gone, with no refund (76, section 2).
  const cosmetics = rings.cosmetics.filter((c) => !c.startsWith('hat:'));
  const choice = retireChoicePacks(v.unopened);
  const caps = readCaps(v.caps);
  const notices = [
    ...readNotices(v.notices),
    ...(rings.gold || rings.prism
      ? [{ kind: 'rings' as const, gold: rings.gold, prism: rings.prism }]
      : []),
    ...(choice.gold ? [{ kind: 'choicePacks' as const, gold: choice.gold }] : []),
  ];
  return {
    id,
    no: Math.max(1, Math.round(num(v.no, 1))),
    name,
    color: isColor(v.color) ? v.color : 'blue',
    favorite: str(v.favorite) ?? 'finn',
    created: str(v.created) ?? new Date(0).toISOString(),
    lastPlayed: str(v.lastPlayed),
    lastSlot: isSlot(v.lastSlot) ? v.lastSlot : null,
    slots: [slotInfoFrom(slots[0]), slotInfoFrom(slots[1]), slotInfoFrom(slots[2])],
    // Passes from before the Daily Challenge have none (74, section 4).
    ...readDaily(v.daily),
    record: {
      hikes: num(r.hikes),
      finished: num(r.finished),
      summits: num(r.summits),
      best:
        best && typeof best.average === 'number' && typeof best.letter === 'string'
          ? { average: best.average, letter: best.letter }
          : null,
      biomes: Array.isArray(r.biomes) ? r.biomes.filter(isBiome) : [],
      lastBiome: isBiome(r.lastBiome) ? r.lastBiome : null,
      // Passes from before the Gallery have none.
      metGames: Array.isArray(r.metGames)
        ? [
            ...new Set(
              r.metGames
                .filter((g): g is string => typeof g === 'string')
                .map((g) => {
                  const renamed = RENAMED_GAMES[g];
                  return renamed && from < renamed.before ? renamed.to : g;
                }),
            ),
          ]
        : [],
      // Passes from before the Art wall have seen none.
      seenCards: Array.isArray(r.seenCards)
        ? [
            ...new Set(
              r.seenCards
                .filter((g): g is string => typeof g === 'string')
                .map((g) => {
                  const renamed = RENAMED_SEEN[g];
                  return renamed && from < renamed.before ? renamed.to : g;
                }),
            ),
          ]
        : [],
      // Passes from before the Art gallery's sections have seen and met none (76, section 5.6).
      seenItems: uniqueStrs(r.seenItems),
      metRangers: uniqueStrs(r.metRangers),
      // Passes from before Character Keys have opened none.
      unlocked: Array.isArray(r.unlocked)
        ? [...new Set(r.unlocked.filter((g): g is string => typeof g === 'string'))]
        : [],
      // Passes from before the Team Builder have four empty lineups.
      teamBuilds: readTeamBuilds(r.teamBuilds),
      // Passes from before the tutorial have finished no lessons.
      tutorials: Array.isArray(r.tutorials)
        ? [...new Set(r.tutorials.filter((g): g is string => typeof g === 'string'))]
        : [],
      // Passes from before the Gallery's own mode have picked nobody yet.
      galleryHikers: readGalleryHikers(r.galleryHikers),
      // Passes from before Past Hikes have none.
      pastHikes,
      // Passes from before the Trading Post: their Past Hikes say, where they kept tiers.
      bestTier: isRecord(r.bestTier) ? readBestTier(r.bestTier) : bestTierOfHikes(pastHikes),
      // Passes from before levels: their Past Hikes say.
      bestBy: isRecord(r.bestBy) ? readBestBy(r.bestBy) : bestByOf(pastHikes),
      summitsBy: isRecord(r.summitsBy) ? readSummitsBy(r.summitsBy) : summitsByOf(pastHikes),
      // Passes from before How Hard? open on Medium.
      lastDifficulty: r.lastDifficulty == null ? null : readDifficulty(r.lastDifficulty),
      lastLength: r.lastLength === 'normal' || r.lastLength === 'full' ? r.lastLength : null,
      // Chosen is gone (74, section 1.1): a pass that last picked it opens on Normal.
      ...(r.lastCoopOrder === 'normal' || r.lastCoopOrder === 'serpentine'
        ? { lastCoopOrder: r.lastCoopOrder }
        : r.lastCoopOrder === 'chosen'
          ? { lastCoopOrder: 'normal' as const }
          : {}),
      // Passes from before Black Diamond's record, or its new trail: their Past Hikes say.
      ...(typeof r.blackDiamondTries === 'number' && from >= 3
        ? {
            bestBlackDiamond: readBlackDiamondBest(r.bestBlackDiamond),
            blackDiamondTries: Math.max(0, Math.round(num(r.blackDiamondTries))),
            blackDiamondEnds: Array.isArray(r.blackDiamondEnds)
              ? r.blackDiamondEnds
                  .filter((e): e is number => typeof e === 'number' && Number.isFinite(e))
                  .map((e) => Math.max(0, Math.round(e)))
                  .slice(0, S.blackDiamondEnds)
              : [],
          }
        : blackDiamondOf(pastHikes)),
      // Passes from before Custom have no presets and no last setup (56, section 25).
      customPresets: readCustomPresets(r.customPresets),
      lastCustom: readLastCustom(r.lastCustom),
      // Passes from before the unlocks have won none: the count starts now (58, section 13).
      tierVWins: from >= 4 ? Math.max(0, Math.round(num(r.tierVWins))) : 0,
    },
    caps: { gold: caps.gold + rings.gold + choice.gold, prism: caps.prism + rings.prism },
    // Read with the rest of the pass in `withStamps` (patches retired, 74 section 3.11).
    stamps: freshStamps(),
    // Passes from before the Trading Post (version 1) start with none of these.
    capsEarned: readCaps(v.capsEarned),
    keys: readCaps(v.keys),
    art: readArt(v.art),
    cosmetics,
    style: readStyle(v.style, cosmetics),
    ...(notices.length ? { notices } : {}),
    unopened: readUnopened(choice.unopened, from),
    repeats: readCounts(v.repeats),
    packsOpened: Math.max(0, Math.round(num(v.packsOpened))),
    // Passes from before the unlocks have none yet: they earn theirs below.
    ...readUnlockLists(v),
    // Passes from before the codes that work once have used none (76, section 10).
    ...(uniqueStrs(v.codesUsed).length ? { codesUsed: uniqueStrs(v.codesUsed) } : {}),
    // Passes from before (or an unreadable one): none, so Hiker Select gives the device's (71, section 8).
    ...(readSelect(v.select) ? { select: readSelect(v.select)! } : {}),
  };
}

/** A pass's sort choices, read leniently; null when it's missing or can't be read. */
export function readSelect(v: unknown): SelectPrefs | null {
  if (!isRecord(v)) return null;
  if (typeof v.order !== 'string' || typeof v.group !== 'string') return null;
  const hidden: Record<string, string[]> = {};
  if (isRecord(v.hidden)) {
    for (const [group, keys] of Object.entries(v.hidden)) {
      if (!Array.isArray(keys)) continue;
      hidden[group] = [...new Set(keys.filter((k): k is string => typeof k === 'string'))].sort();
    }
  }
  return {
    order: v.order,
    group: v.group,
    perPath: v.perPath === true,
    showLocked: v.showLocked !== false,
    hidden,
  };
}

/** Hiker Select's choices changed on this pass (or given it, the first time). */
export function setSelect(pass: TrailPass, change: Partial<SelectPrefs>): TrailPass {
  const was = pass.select ?? NEW_PASS_SELECT;
  return { ...pass, select: readSelect({ ...was, ...change }) ?? { ...NEW_PASS_SELECT } };
}

/**
 * The unlocks kept, which are still NEW (only ones kept), and the Nightmare
 * cards' steps (59, section 12). A pass from before steps has none: its kept
 * Nightmare cards came from summits, and `earnUnlocks` gives them as it loads.
 */
function readUnlockLists(
  v: Record<string, unknown>,
): Pick<TrailPass, 'unlocks' | 'unlocksNew' | 'nightmareSteps'> {
  const unlocks = readUnlocks(v.unlocks);
  const steps = isRecord(v.nightmareSteps) ? v.nightmareSteps : {};
  const nightmareSteps: Record<string, NightmareStep> = {};
  for (const [id, step] of Object.entries(steps))
    if (isNightmareStep(step)) nightmareSteps[id] = step;
  return {
    unlocks,
    unlocksNew: readUnlocks(v.unlocksNew).filter((id) => unlocks.includes(id)),
    nightmareSteps,
  };
}

export interface PassesRead {
  list: PassList;
  /** The stored list couldn't be read: its text is kept under `passes-broken-<date>`. */
  broken: boolean;
  /** No list was stored yet (the first launch with passes). */
  fresh: boolean;
}

/** The passes on this computer (section 3.2, with 3.6's failure handling). */
export function readPasses(storage: StorageLike | undefined, now: string): PassesRead {
  const raw = get(storage, PASSES_KEY);
  if (raw === null) return { list: emptyPassList(), broken: false, fresh: true };
  try {
    const v: unknown = JSON.parse(raw);
    // A version 1 list is read as it is: each pass is filled in (55, section 21).
    if (
      !isRecord(v) ||
      !READABLE_VERSIONS.includes(v.passVersion as number) ||
      !Array.isArray(v.passes)
    ) {
      throw new Error('not a pass list');
    }
    const from = v.passVersion as number;
    const passes = v.passes.map((p) => normalizePass(p, from)).filter((p): p is TrailPass => !!p);
    const last = str(v.last);
    return {
      list: {
        passVersion: PASS_VERSION,
        passes,
        last: last && passes.some((p) => p.id === last) ? last : null,
      },
      broken: false,
      fresh: false,
    };
  } catch {
    set(storage, brokenKey(dayOf(now)), raw);
    return { list: emptyPassList(), broken: true, fresh: false };
  }
}

/** Saves the list. False when the browser refused. */
export const writePasses = (storage: StorageLike | undefined, list: PassList): boolean =>
  set(storage, PASSES_KEY, JSON.stringify(list));

// ---------------------------------------------------------- the passes

export interface PassInput {
  name: string;
  color: PassColor;
  favorite: HikerId;
}

export type PassError = 'name' | 'full' | 'missing';

/** A name as it's kept: trimmed, inner runs of spaces made one. */
export const cleanName = (name: string): string => name.trim().replace(/\s+/g, ' ');
export const nameOk = (name: string): boolean => {
  const n = cleanName(name);
  return n.length >= 1 && n.length <= W.nameMax;
};

/** The next pass number on this computer: one more than the highest. */
export const nextNo = (list: PassList): number =>
  list.passes.reduce((m, p) => Math.max(m, p.no), 0) + 1;

/** A new id, 'p_' + 10 base-36 characters, not already in the list. */
export function newPassId(list: PassList, rand: () => number): string {
  for (;;) {
    let id = 'p_';
    for (let i = 0; i < 10; i++) id += Math.floor(rand() * 36).toString(36);
    if (!list.passes.some((p) => p.id === id)) return id;
  }
}

const freshRecord = (): PassRecord => ({
  hikes: 0,
  finished: 0,
  summits: 0,
  best: null,
  biomes: [],
  lastBiome: null,
  metGames: [],
  seenCards: [],
  seenItems: [],
  metRangers: [],
  unlocked: [],
  teamBuilds: readTeamBuilds(undefined),
  tutorials: [],
  galleryHikers: [],
  pastHikes: [],
  bestTier: {},
  bestBy: {},
  summitsBy: {},
  lastDifficulty: null,
  lastLength: null,
  bestBlackDiamond: null,
  blackDiamondTries: 0,
  blackDiamondEnds: [],
  customPresets: [],
  lastCustom: null,
  tierVWins: 0,
});

export type PassResult =
  { ok: true; list: PassList; pass: TrailPass } | { ok: false; error: PassError };

/**
 * Fills out a new pass (section 2.4). At most 6. It starts with the welcome
 * gift of golden caps (55, section 9.1).
 */
export function makePass(
  list: PassList,
  input: PassInput,
  { now, rand }: { now: string; rand: () => number },
): PassResult {
  if (!nameOk(input.name)) return { ok: false, error: 'name' };
  if (list.passes.length >= W.maxPasses) return { ok: false, error: 'full' };
  const pass: TrailPass = {
    id: newPassId(list, rand),
    no: nextNo(list),
    name: cleanName(input.name),
    color: input.color,
    favorite: input.favorite,
    created: now,
    lastPlayed: null,
    lastSlot: null,
    slots: [null, null, null],
    record: freshRecord(),
    caps: { gold: 0, prism: 0 },
    stamps: freshStamps(),
    ...freshShop(),
    // A new pass opens Hiker Select with no groups (71, section 8).
    select: { ...NEW_PASS_SELECT, hidden: {} },
  };
  const gifted = earnCaps(pass, { gold: BALANCE.goldenCaps.welcome }, 'welcome');
  return { ok: true, list: { ...list, passes: [...list.passes, gifted] }, pass: gifted };
}

/** Changes a pass's name, color and favorite (Manage Passes' Edit). */
export function editPass(list: PassList, id: string, input: PassInput): PassResult {
  const at = list.passes.findIndex((p) => p.id === id);
  if (at < 0) return { ok: false, error: 'missing' };
  if (!nameOk(input.name)) return { ok: false, error: 'name' };
  const pass = {
    ...list.passes[at]!,
    name: cleanName(input.name),
    color: input.color,
    favorite: input.favorite,
  };
  const passes = [...list.passes];
  passes[at] = pass;
  return { ok: true, list: { ...list, passes }, pass };
}

/** Deletes a pass and its slot saves from this computer. */
export function deletePass(storage: StorageLike | undefined, list: PassList, id: string): PassList {
  for (const slot of SLOT_PLACES) remove(storage, slotKey(id, slot));
  return {
    ...list,
    passes: list.passes.filter((p) => p.id !== id),
    last: list.last === id ? null : list.last,
  };
}

/**
 * Deletes one trail slot (47-opportunities-and-new-challenges.md, section
 * 15.3): its save text goes and the slot is empty. The pass's record (hikes,
 * summits, best) stays. If it was the last played, the pass forgets that, so
 * Continue picks the next unfinished hike.
 */
export function clearSlot(
  storage: StorageLike | undefined,
  list: PassList,
  passId: string,
  slot: SlotPlace,
): PassList {
  const pass = list.passes.find((p) => p.id === passId);
  if (!pass) return list;
  writeSlotText(storage, passId, slot, null);
  return putPass(list, {
    ...withSlotInfo(pass, slot, null),
    lastSlot: pass.lastSlot === slot ? null : pass.lastSlot,
  });
}

/** Replaces one pass in the list (by id). */
export const putPass = (list: PassList, pass: TrailPass): PassList => ({
  ...list,
  passes: list.passes.map((p) => (p.id === pass.id ? pass : p)),
});

/** The first color no pass uses yet (the form's start), or the first. */
export const freeColor = (list: PassList): PassColor =>
  PASS_COLORS.find((c) => !list.passes.some((p) => p.color === c)) ?? PASS_COLORS[0]!;

// ------------------------------------------------------------- the slots

/** A slot's save text, as stored. */
export const readSlotText = (storage: StorageLike | undefined, passId: string, slot: SlotPlace) =>
  get(storage, slotKey(passId, slot));

/** A slot's game (the same `LoadFailure`s as the old autosave). */
export const readSlot = (
  storage: StorageLike | undefined,
  passId: string,
  slot: SlotPlace,
): LoadResult =>
  storage ? deserialize(readSlotText(storage, passId, slot)) : { ok: false, reason: 'empty' };

/** Saves a slot's game. False when the browser refused. */
export const writeSlot = (
  storage: StorageLike | undefined,
  passId: string,
  slot: SlotPlace,
  state: GameState,
): boolean => set(storage, slotKey(passId, slot), serialize(state));

/** Writes (or, for null, clears) a slot's save text as it is. */
export function writeSlotText(
  storage: StorageLike | undefined,
  passId: string,
  slot: SlotPlace,
  text: string | null,
): boolean {
  return text === null
    ? remove(storage, slotKey(passId, slot))
    : set(storage, slotKey(passId, slot), text);
}

// ------------------------------------------------------------- the record

/** A new hike's slot info. */
export const slotInfoFor = (state: GameState, started: string): SlotInfo => ({
  mode: state.daily ? 'daily' : state.custom ? 'custom' : 'standard',
  ...(state.daily ? { daily: { dayKey: state.daily.dayKey, themeId: state.daily.themeId } } : {}),
  ...(state.custom && !state.daily
    ? { hardness: shownHardness(customHardness(state.custom)) }
    : {}),
  difficulty: state.difficulty ?? 'medium',
  length: state.length,
  started,
  seed: state.seed,
  over: isHikeOver(state),
  recorded: false,
  played: started,
  ...(isOnline(state)
    ? { online: state.coop!.players.map((p) => p.name) }
    : state.coop
      ? { coop: { passId: state.coop.players[1].passId, name: state.coop.players[1].name } }
      : {}),
});

/** A place's slot info: one of the 3 slots', or the daily slot's. */
export const slotInfoOf = (pass: TrailPass, slot: SlotPlace): SlotInfo | null =>
  slot === 'daily' ? (pass.daily?.slot ?? null) : pass.slots[slot];

/** The pass with a place's slot info changed (null: empty). */
export function withSlotInfo(pass: TrailPass, slot: SlotPlace, info: SlotInfo | null): TrailPass {
  if (slot === 'daily') {
    const daily: PassDaily = { ...pass.daily };
    if (info) daily.slot = info;
    else delete daily.slot;
    return { ...pass, daily };
  }
  const slots = [...pass.slots] as Slots;
  slots[slot] = info;
  return { ...pass, slots };
}

/**
 * When a slot's hike was last played, or null when it isn't known: hikes from
 * before each slot kept its own date have the pass's, if they're its last one.
 */
export const slotPlayed = (pass: TrailPass, slot: SlotPlace): string | null =>
  slotInfoOf(pass, slot)?.played ?? (pass.lastSlot === slot ? pass.lastPlayed : null);

/** A slot opened: it's the last played, and the pass's footer shows where it is. */
export function touchSlot(
  pass: TrailPass,
  slot: SlotPlace,
  state: GameState | null,
  now: string,
): TrailPass {
  const info = slotInfoOf(pass, slot);
  return {
    ...(info ? withSlotInfo(pass, slot, { ...info, played: now }) : pass),
    lastSlot: slot,
    lastPlayed: now,
    record: state ? { ...pass.record, lastBiome: state.section.biome } : pass.record,
  };
}

/** A hike starts in a slot (section 3.3): one more hike, and the slot's info. */
export function recordStart(
  pass: TrailPass,
  slot: SlotPlace,
  state: GameState,
  now: string,
): TrailPass {
  const touched = touchSlot(pass, slot, state, now);
  const started = withSlotInfo(touched, slot, slotInfoFor(state, now));
  return {
    ...started,
    // Under the try's own day: debug's ?day= counts there too (76, section 1.5).
    ...(state.daily ? { daily: countTry(started.daily ?? {}, state.daily.dayKey) } : {}),
    record: { ...touched.record, hikes: touched.record.hikes + 1 },
  };
}

/** PLAY ON ALONE (87-online-co-op.md, section 7): the slot stops saying ONLINE. */
export function playedOnAlone(pass: TrailPass, slot: SlotPlace, state: GameState): TrailPass {
  const info = slot === 'daily' ? null : pass.slots[slot];
  if (!info?.online || isOnline(state)) return pass;
  const alone = { ...info };
  delete alone.online;
  return withSlotInfo(pass, slot, alone);
}

/** A pass's path picks for a day (76, section 1.4): none kept from another day. */
export const dailyPicks = (pass: TrailPass, day: string): Readonly<Record<string, string>> =>
  pass.daily?.paths?.day === day ? pass.daily.paths.picks : {};

/**
 * A path picked in a Pick theme's window (76, section 1.4): kept on the pass
 * for that day, across its tries. A pick on a new day starts fresh.
 */
export function withDailyPath(
  pass: TrailPass,
  day: string,
  hikerId: string,
  treeId: string,
): TrailPass {
  const picks = { ...dailyPicks(pass, day), [hikerId]: treeId };
  return { ...pass, daily: { ...(pass.daily ?? {}), paths: { day, picks } } };
}

/** One more daily try today (74, section 4.10: TRIES TODAY). */
const countTry = (d: PassDaily, today: string): PassDaily => ({
  ...d,
  tries: { day: today, n: d.tries?.day === today ? d.tries.n + 1 : 1 },
});

/** The biomes a hike reached: its run's, up to the section it's in. */
export const biomesReached = (state: GameState): BiomeId[] => [
  ...new Set([...runBiomes(state).slice(0, state.sectionIndex + 1), state.section.biome]),
];

/**
 * The open slot's hike has ended (section 3.3): recorded once, guarded by the
 * slot's `recorded` flag, so a reload never counts it twice. Returns the
 * same pass when there's nothing to record. The hike goes in Past Hikes now,
 * before any end screen draws (51, section 1.2), with the golden and
 * prismatic caps it paid (55, section 9), and its hikers' tiers go in the
 * best tiers (55, section 15.3). Its Tier V wins go in the record, and the
 * pass earns any unlock it now meets (58-hikers-unlocks-and-crafters.md,
 * section 13).
 */
export function recordEnd(
  pass: TrailPass,
  slot: SlotPlace,
  state: GameState,
  now: string,
): TrailPass {
  const info = slotInfoOf(pass, slot);
  if (!info || info.recorded || !isHikeOver(state)) return pass;
  const recorded = hikeRecorded(pass, state, now, 0);
  return earnUnlocks(withSlotInfo(recorded, slot, { ...info, over: true, recorded: true }));
}

/**
 * Pass and play (72-pass-and-play.md, section 8): player 2's pass gets what
 * a pass gets at a hike's end, as player 1's does through its slot: the
 * hike's caps, its unlocks by this pass's own rules, the record, and a Past
 * Hike marked `CO-OP WITH {player 1}`. Player 2 has no slot for it, so it
 * counts as one of their hikes here. Once only: a co-op hike already in its
 * Past Hikes isn't counted again. Any other pass is returned as it is.
 */
export function recordCoopEnd(pass: TrailPass, state: GameState, now: string): TrailPass {
  const coop = state.coop;
  // Online, each player's own device records it (87, section 3).
  if (!coop || isOnline(state) || !isHikeOver(state)) return pass;
  if (coop.players[1].passId !== pass.id) return pass;
  if (pass.record.pastHikes.some((h) => h.seed === state.seed && h.coopWith !== undefined)) {
    return pass;
  }
  const recorded = hikeRecorded(pass, state, now, 1);
  // It was played today: the pass's footer says so (LAST HIKED · its biome).
  return earnUnlocks({
    ...recorded,
    lastPlayed: now,
    record: { ...recorded.record, hikes: recorded.record.hikes + 1 },
  });
}

/**
 * An online hike on a joiner's own device (87-online-co-op.md, sections 3 and
 * 5.3): their pass gets what a pass gets at a hike's end, for their own
 * hikers. They have no slot for it, so it counts as one of their hikes here,
 * once only. `left`: they left it for good before its end, and their Past
 * Hike says `LEFT EARLY`.
 */
export function recordOnlineEnd(
  pass: TrailPass,
  state: GameState,
  player: PlayerIndex,
  now: string,
  left = false,
): TrailPass {
  if (!isOnline(state) || !(left || isHikeOver(state))) return pass;
  if (pass.record.pastHikes.some((h) => h.seed === state.seed && h.coopWith !== undefined)) {
    return pass;
  }
  const recorded = hikeRecorded(pass, state, now, player, left);
  return earnUnlocks({
    ...recorded,
    lastPlayed: now,
    record: { ...recorded.record, hikes: recorded.record.hikes + 1 },
  });
}

/**
 * Co-op (72, section 8; 87, section 3): the other players' names, kept with
 * this pass's Past Hike. `player` is this pass's place.
 */
const coopMark = (passId: string, state: GameState, player: PlayerIndex): { coopWith?: string } => {
  const players = state.coop?.players ?? [];
  const others = isOnline(state)
    ? players.filter((_, i) => i !== player)
    : players.filter((p) => p.passId !== passId).slice(0, 1);
  return others.length ? { coopWith: andNames(others.map((p) => p.name)) } : {};
};

/**
 * A hike's end on a pass, before its slot and unlocks: its caps, record,
 * Past Hike and stamps. `player` is this pass's player in pass and play.
 */
function hikeRecorded(
  pass: TrailPass,
  state: GameState,
  now: string,
  player: PlayerIndex,
  left = false,
): TrailPass {
  const level = state.difficulty ?? 'medium';
  const r = pass.record;
  // Black Diamond keeps its own record and leaves the letter bests alone (54, section 7.4).
  const bd = level === 'blackDiamond' ? blackDiamondScore(state) : null;
  // A Custom hike counts as a hike, a finish and a summit, and in biomes and
  // met games, but the bests and summits by level are Standard's, and only
  // Standard hikes open levels (56, section 8).
  const custom = !!state.custom;
  const score = hikeScore(state);
  const best = bd || custom ? r.best : betterBest(r.best, score.average, score.overall);
  // By level and length too (54, section 3.2).
  const by = r.bestBy[level] ?? {};
  const bestBy: BestBy =
    bd || custom
      ? r.bestBy
      : {
          ...r.bestBy,
          [level]: {
            ...by,
            [state.length]: betterBest(by[state.length], score.average, score.overall),
          },
        };
  // Only the new trail's tries count for the record (56, section 17.2); an older try still ends.
  const blackDiamond =
    bd && newBlackDiamondTrail(state)
      ? {
          bestBlackDiamond: betterBlackDiamond(r.bestBlackDiamond, { ...bd, days: state.day }),
          blackDiamondTries: r.blackDiamondTries + 1,
          blackDiamondEnds: [bd.climbed, ...r.blackDiamondEnds].slice(0, S.blackDiamondEnds),
        }
      : {};
  // Endless reached the summit before it went on (56, section 15.1).
  const summit = summitReached(state);
  const summitsBy =
    summit && !custom
      ? { ...pass.record.summitsBy, [level]: (pass.record.summitsBy[level] ?? 0) + 1 }
      : pass.record.summitsBy;
  const biomes = [...pass.record.biomes];
  for (const b of biomesReached(state)) if (!biomes.includes(b)) biomes.push(b);
  const hike = {
    ...pastHikeOf(state, now, r.bestBlackDiamond),
    ...coopMark(pass.id, state, player),
    ...(left ? { leftEarly: true as const } : {}),
  };
  const earned = capsEarned(earnInputOf(state, hike));
  // A Daily Challenge try (74, sections 4.7 and 4.8): the day's bonus once, on top, and the best today.
  const daily = state.daily ? dailyEnded(pass.daily ?? {}, state, score, summit, now) : null;
  const paid = earnCaps(earnCaps(pass, earned, 'hike'), daily?.bonus ?? {}, 'hike');
  // A trial hiker's tier isn't kept (4.3): they hiked on loan.
  const trial = new Set(state.daily?.trial ?? []);
  const kept = hike.party.filter((h) => !trial.has(h.characterId ?? h.id));
  // Tier V wins (58, section 17): never from a Custom hike.
  const tierVWins = r.tierVWins + (custom ? 0 : (state.counters.tierVWins ?? 0));
  // Its stamps (74, section 3.5), kept on its Past Hike too; its unlocks (58, section 13) come after.
  const stamps = stampsFor(state, state.coop ? { player } : {});
  const ended: TrailPass = {
    ...paid,
    ...(daily ? { daily: daily.pass } : {}),
    record: {
      ...pass.record,
      finished: pass.record.finished + 1,
      summits: pass.record.summits + (summit ? 1 : 0),
      best,
      bestBy,
      summitsBy,
      biomes,
      lastBiome: state.section.biome,
      pastHikes: addPastHike(r.pastHikes, {
        ...hike,
        earned,
        ...(stamps ? { stamps } : {}),
        ...(daily ? { daily: daily.past } : {}),
      }),
      bestTier: bestTierWith(r.bestTier, kept),
      tierVWins,
      ...blackDiamond,
    },
  };
  // "Also got closer" reads the pass before this hike's caps and biomes.
  return earnStamps(ended, stamps, pass);
}

/**
 * A daily try's end on its pass (74, sections 4.7 and 4.8). A summit of
 * today's daily pays the bonus the first time today, and is the pass's best
 * today if it beats it (the grade, then fewer days); a try from an earlier
 * day pays none. A try that ends without a summit marks the day TRIED.
 */
function dailyEnded(
  d: PassDaily,
  state: GameState,
  score: { overall: string; average: number },
  summit: boolean,
  now: string,
): { pass: PassDaily; bonus: { gold: number; prism: number } | null; past: PastDaily } {
  const ds = state.daily!;
  const today = todayKey(new Date(now));
  const isToday = ds.dayKey === today;
  const base = { dayKey: ds.dayKey, themeId: ds.themeId };
  if (!summit) {
    return { pass: isToday ? { ...d, tried: today } : d, bonus: null, past: base };
  }
  if (!isToday) return { pass: d, bonus: null, past: { ...base, bonus: 'old' } };
  const mine = { day: today, grade: score.overall, average: score.average, days: state.day };
  const was = d.best?.day === today ? d.best : undefined;
  const better =
    !was || mine.average > was.average || (mine.average === was.average && mine.days < was.days);
  const best = better ? mine : was;
  if (d.paidDay === today)
    return { pass: { ...d, best }, bonus: null, past: { ...base, bonus: 'paid' } };
  const bonus = bonusOf(state.custom ?? CUSTOM_MEDIUM);
  return { pass: { ...d, best, paidDay: today }, bonus, past: { ...base, bonus } };
}

/**
 * Past Hikes for the finished slots it doesn't have yet (51, section 1.2):
 * each slot whose hike is over, scored from its save. It ended when the
 * slot was last played, or (not known) when it started. This recovers a
 * hike whose end screen crashed. The same list when nothing was added.
 */
export function backfillPastHikes(storage: StorageLike | undefined, list: PassList): PassList {
  let changed = false;
  const passes = list.passes.map((pass) => {
    let hikes = pass.record.pastHikes;
    for (const slot of SLOT_INDEXES) {
      const info = pass.slots[slot];
      if (!info?.over || hikes.some((h) => h.seed === info.seed)) continue;
      const read = readSlot(storage, pass.id, slot);
      if (!read.ok || !isHikeOver(read.state) || read.state.seed !== info.seed) continue;
      const ended = pass.lastSlot === slot && pass.lastPlayed ? pass.lastPlayed : info.started;
      hikes = addPastHike(hikes, {
        ...pastHikeOf(read.state, ended),
        // A slot's hike is its host's, or player 1's.
        ...coopMark(pass.id, read.state, 0),
      });
    }
    // Newest first, whatever order the slots were in.
    if (hikes === pass.record.pastHikes) return pass;
    changed = true;
    const sorted = keepHistories([...hikes].sort((a, b) => b.ended.localeCompare(a.ended)));
    return { ...pass, record: { ...pass.record, pastHikes: sorted } };
  });
  return changed ? { ...list, passes } : list;
}

/** A minigame was played on a hike: the pass has met it. The same pass when it already had. */
export function meetGame(pass: TrailPass, gameId: string): TrailPass {
  if (pass.record.metGames.includes(gameId)) return pass;
  return { ...pass, record: { ...pass.record, metGames: [...pass.record.metGames, gameId] } };
}

/** Cards were revealed on a hike: the pass has seen their posters. The same pass when it had. */
export function seeCards(pass: TrailPass, keys: readonly string[]): TrailPass {
  const fresh = [...new Set(keys)].filter((k) => !pass.record.seenCards.includes(k));
  if (!fresh.length) return pass;
  return { ...pass, record: { ...pass.record, seenCards: [...pass.record.seenCards, ...fresh] } };
}

/**
 * Items a hiker on this pass has held: the Art gallery's ITEMS
 * (76-daily-paths-geocache-and-gallery.md, section 5.6). The same pass when
 * it had them all.
 */
export function seeItems(pass: TrailPass, itemIds: readonly string[]): TrailPass {
  const fresh = [...new Set(itemIds)].filter((id) => !pass.record.seenItems.includes(id));
  if (!fresh.length) return pass;
  return { ...pass, record: { ...pass.record, seenItems: [...pass.record.seenItems, ...fresh] } };
}

/**
 * Rangers met on this pass, by station theme id or `'trader'`: the Art
 * gallery's RANGERS (section 5.6). The same pass when it had met them.
 */
export function meetRangers(pass: TrailPass, ids: readonly string[]): TrailPass {
  const fresh = [...new Set(ids)].filter((id) => !pass.record.metRangers.includes(id));
  if (!fresh.length) return pass;
  return { ...pass, record: { ...pass.record, metRangers: [...pass.record.metRangers, ...fresh] } };
}

/** The items in the hikers' bags and worn, for `seeItems`. */
export function heldItemIds(state: GameState): string[] {
  const ids = new Set<string>();
  for (const h of state.hikers) {
    for (const it of h.inventory.bag) ids.add(it.itemId);
    for (const it of Object.values(h.inventory.equipped)) if (it) ids.add(it.itemId);
  }
  return [...ids];
}

// ---------------------------------------------------------- the counts

type WithUnlocks = { record: Pick<PassRecord, 'unlocked'> };

/**
 * HIKERS n / N (section 3.4): the hikers this pass can pick (the six open
 * from the start and its unlocks: 49, section 3), of every hiker in the game.
 */
export function passHikers(pass: WithUnlocks): { n: number; total: number } {
  return { n: passHikerIds(pass).length, total: ROSTER.length };
}

/** The hikers this pass can pick (the menu's hikers and the Gallery's parties come from these). */
export const passHikerIds = (pass: WithUnlocks): string[] =>
  openHikerIds(pass.record.unlocked, false);

/** A key opened a Locked hiker on this pass (49, section 3.3). The same pass when it was open. */
export function unlockHiker(pass: TrailPass, hikerId: string): TrailPass {
  if (pass.record.unlocked.includes(hikerId)) return pass;
  return { ...pass, record: { ...pass.record, unlocked: [...pass.record.unlocked, hikerId] } };
}

/** The Team Builder's lineups: always 4 × 4, read leniently (an unknown class is blank). */
export function readTeamBuilds(v: unknown): (ClassId | null)[][] {
  const rows: unknown[] = Array.isArray(v) ? v : [];
  return Array.from({ length: 4 }, (_, r) => {
    const row: unknown[] = Array.isArray(rows[r]) ? (rows[r] as unknown[]) : [];
    return Array.from({ length: 4 }, (_, s) => {
      const c = row[s];
      return typeof c === 'string' && (CLASS_IDS as readonly string[]).includes(c)
        ? (c as ClassId)
        : null;
    });
  });
}

/** The Team Builder's CUSTOM lineups changed (49, section 4.2). */
export function setTeamBuilds(
  pass: TrailPass,
  builds: readonly (readonly (ClassId | null)[])[],
): TrailPass {
  return { ...pass, record: { ...pass.record, teamBuilds: readTeamBuilds(builds) } };
}

/** The Gallery's picked hikers: up to 4 ids, each once (anything else is dropped). */
function readGalleryHikers(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((g): g is string => typeof g === 'string'))].slice(0, 4);
}

/** Who's Playing? picked these hikers for the Minigame Gallery (50, section 1.1). */
export function setGalleryHikers(pass: TrailPass, ids: readonly string[]): TrailPass {
  return { ...pass, record: { ...pass.record, galleryHikers: readGalleryHikers(ids) } };
}

/**
 * How Hard?'s START: the pass remembers the level and length (54, section
 * 5.2). Hard and Black Diamond are always full, so they keep the length last
 * picked for Easy or Medium.
 */
export function setLastLevel(
  pass: TrailPass,
  difficulty: DifficultyId,
  length: HikeLength,
): TrailPass {
  const r = pass.record;
  const lastLength = DIFFICULTY[difficulty].lengths.includes('normal') ? length : r.lastLength;
  if (r.lastDifficulty === difficulty && r.lastLength === lastLength) return pass;
  return { ...pass, record: { ...r, lastDifficulty: difficulty, lastLength } };
}

/** How do you take turns?'s NEXT: the order it opens on next time (72, section 1.3). */
export function setLastCoopOrder(pass: TrailPass, order: CoopOrder): TrailPass {
  return pass.record.lastCoopOrder === order
    ? pass
    : { ...pass, record: { ...pass.record, lastCoopOrder: order } };
}

// ------------------------------------------------------------ Custom's presets

const CU = BALANCE.custom;

/** A preset's name as it's kept: trimmed, inner runs of spaces made one, at most `presetNameMax`. */
export const presetName = (name: string): string => cleanName(name).slice(0, CU.presetNameMax);

/** The last setup started, read leniently; games and items the game no longer has dropped. */
export function readLastCustom(v: unknown): CustomRules | null {
  const rules = readCustomRules(v);
  return rules && keptRules(rules);
}

/**
 * Kept presets, read leniently: each with a name and rules, up to the most;
 * games and items the game no longer has dropped from them.
 */
export function readCustomPresets(v: unknown): CustomPreset[] {
  if (!Array.isArray(v)) return [];
  return v
    .flatMap((p): CustomPreset[] => {
      if (!isRecord(p)) return [];
      const name = typeof p.name === 'string' ? presetName(p.name) : '';
      const rules = readCustomRules(p.rules);
      return name && rules ? [{ name, rules: keptRules(rules) }] : [];
    })
    .slice(0, CU.presetsMax);
}

/** The name a new preset starts with: "Custom {n}", the first not taken. */
export function nextPresetName(pass: TrailPass): string {
  const taken = new Set(pass.record.customPresets.map((p) => p.name));
  for (let n = pass.record.customPresets.length + 1; ; n++) {
    if (!taken.has(`Custom ${n}`)) return `Custom ${n}`;
  }
}

const withPresets = (pass: TrailPass, customPresets: CustomPreset[]): TrailPass => ({
  ...pass,
  record: { ...pass.record, customPresets },
});

/** SAVE AS PRESET (section 6): a new preset at the end. The same pass at the limit or with no name. */
export function addCustomPreset(pass: TrailPass, name: string, rules: CustomRules): TrailPass {
  const kept = presetName(name);
  const list = pass.record.customPresets;
  if (!kept || list.length >= CU.presetsMax) return pass;
  return withPresets(pass, [...list, { name: kept, rules }]);
}

/** A loaded preset's SAVE: its rules written over. */
export function saveCustomPreset(pass: TrailPass, index: number, rules: CustomRules): TrailPass {
  const list = pass.record.customPresets;
  if (!list[index]) return pass;
  return withPresets(
    pass,
    list.map((p, i) => (i === index ? { ...p, rules } : p)),
  );
}

/** A preset's RENAME. The same pass with no name. */
export function renameCustomPreset(pass: TrailPass, index: number, name: string): TrailPass {
  const kept = presetName(name);
  const list = pass.record.customPresets;
  if (!kept || !list[index]) return pass;
  return withPresets(
    pass,
    list.map((p, i) => (i === index ? { ...p, name: kept } : p)),
  );
}

/** A preset's DELETE (after its confirm). */
export function deleteCustomPreset(pass: TrailPass, index: number): TrailPass {
  const list = pass.record.customPresets;
  if (!list[index]) return pass;
  return withPresets(
    pass,
    list.filter((_, i) => i !== index),
  );
}

/** A Custom hike's START: the pass remembers the setup, and the window opens on it next time. */
export function setLastCustom(pass: TrailPass, rules: CustomRules): TrailPass {
  return { ...pass, record: { ...pass.record, lastCustom: rules } };
}

/** How many of the pass's slots hold a hike. */
export const hikesHeld = (pass: TrailPass): number => pass.slots.filter(Boolean).length;

// ------------------------------------------------------------ migration

/**
 * The old single autosave, when it holds a game that loads (section 3.5): it
 * waits in memory for the first pass. One that can't be read is left alone.
 */
export function waitingAutosave(storage: StorageLike | undefined): GameState | null {
  const loaded = loadAutosave(storage);
  return loaded.ok ? loaded.state : null;
}

/**
 * The waiting game goes into a pass's Slot 1, and the old autosave is removed
 * only after that write succeeds. Returns the pass with its slot filled, or
 * null when the browser refused the write (nothing is removed).
 *
 * Claude's call: the moved hike counts as one of the pass's hikes, and its
 * end is recorded at once if it was already over.
 */
export function adoptWaiting(
  storage: StorageLike | undefined,
  pass: TrailPass,
  state: GameState,
  now: string,
): TrailPass | null {
  if (!writeSlot(storage, pass.id, 0, state)) return null;
  remove(storage, AUTOSAVE_KEY);
  return recordEnd(recordStart(pass, 0, state, now), 0, state, now);
}
