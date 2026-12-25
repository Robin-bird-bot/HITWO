/**
 * Past Hikes (51-past-hikes-pop-up-shops-and-trail-signs.md, sections 1.2
 * and 1.3): every finished hike, kept on its pass the moment it ends, with
 * enough to show its board and play its end screen again.
 *
 * Pure, like `passes.ts`: a hike's record from its state, a stored list read
 * leniently, and the device's older list (`recordHike`'s, from before Past
 * Hikes) for the hikes no pass has.
 */
import { BALANCE } from '../config/balance';
import {
  CUSTOM_NAME,
  DAILY_NAME,
  DEFAULT_DIFFICULTY,
  DIFFICULTY,
  DIFFICULTY_IDS,
  readDifficulty,
  type DifficultyId,
  type HikeLength,
} from '../config/difficulty';
import { AREAS } from '../content/areas';
import { BIOME_IDS, biome } from '../content/biomes';
import { hikerColor } from '../content/characters';
import { isPlayerColorId, type PlayerColorId } from '../content/playerColors';
import { areaFromRows } from '../content/unlocks';
import {
  summitReached,
  type BiomeId,
  type GameState,
  type Hiker,
  type TrailRecord,
} from '../engine';
import type { PlayerIndex } from '../engine/coop';
import { coopColumns, hikerColumns, type CoopColumn, type HikerColumn } from '../engine/coopScore';
import { customHardness, shownHardness } from '../engine/custom';
import { runBiomes } from '../engine/run';
import {
  blackDiamondScore,
  compareBlackDiamond,
  fullLengthBonus,
  hikeScore,
  rowName,
  trailLength,
  type BlackDiamondScore,
  type RowId,
} from '../engine/score';
import { freshTotals } from '../engine/totals';
import { readTrail } from '../engine/trailRecord';
import { tierReached } from '../engine/trails';
import { readCaps, readHow, type Earned } from './goldenCaps';
import { readStampAdds, type StampAdds } from './stamps';
import {
  PHASES,
  type Family,
  type HikerTotals,
  type PhaseSnap,
  type PhaseSnapHiker,
} from '../engine/types';

/** The summit's look, by the run's Biome 3 (Hike Abandoned has its own). */
export type SummitLookId = 'alpine' | 'lava' | 'glacier';

export interface PastHikeRow {
  id: RowId;
  name: string;
  /** "41/48 ×1.9", "96 / 75", "−2". */
  shown: string;
  letter: string | null;
  /** Injuries and hikers abandoned: the value shows in pale red. */
  penalty?: true;
}

export interface PastHiker {
  id: string;
  name: string;
  family: Family;
  /** Their party color (the still shade). */
  color: string;
  /**
   * Their player color (56-custom-black-diamond-and-shop.md, section 19.5):
   * the summit's circles move in an animated one. Older records have none.
   */
  colorId?: PlayerColorId;
  /** Who they are (for the title's sprites). */
  characterId?: string;
  /** They left the hike (LEFT THE HIKE under their portrait). */
  left?: true;
  /**
   * On Black Diamond, the highest area they reached with the hike, 0 to 2
   * (59-injuries-slots-and-black-diamond.md, section 12): for one who left,
   * the area when they left. An older record: the hike's.
   */
  area?: number;
  /**
   * The highest Skill Trail tier they reached on it (55-medium-fixes-caps-
   * and-the-shop.md, section 15.3: the card's medallion). Older records have none.
   */
  tier?: number;
}

export interface PastHike {
  seed: number;
  /** When it ended (ISO date and time). */
  ended: string;
  /** The difficulty's name ("Medium"). */
  difficulty: string;
  /** The level (54, section 3.2). An older record: from its name, else Medium. */
  level: DifficultyId;
  /** 2 biomes or 3. An older record: full. */
  length: HikeLength;
  /** An Easy or Medium hike at full length (the board's FULL LENGTH +5). */
  fullLength?: true;
  /** The run's biomes. */
  biomes: BiomeId[];
  /** How many of them the party reached. */
  reached: number;
  /**
   * On Black Diamond, the highest area reached, 0 (The Ashes) to 2 (The
   * Blaze) (59-injuries-slots-and-black-diamond.md, section 12). An older
   * record works it out from rows climbed.
   */
  area?: number;
  day: number;
  /** Summit Reached, or Hike Abandoned. */
  summit: boolean;
  /** The run's peak ("Mount Jefferson"). */
  peak: string;
  look: SummitLookId;
  card: {
    rows: PastHikeRow[];
    overall: string;
    average: number;
    partial: boolean;
    /** The full-length bonus added to the average. */
    bonus?: number;
  };
  party: PastHiker[];
  /**
   * A Black Diamond hike's counters (54-difficulty-storm-and-food.md, section
   * 7.4): it shows these instead of letters, and its `card.rows` stay empty.
   * Kept with them: the whole trail in rows, the pass's best before this
   * hike (the board's BEST mark), and whether this one beat it.
   */
  blackDiamond?: PastBlackDiamond;
  /**
   * The hike graph's snapshots (54-difficulty-storm-and-food.md, section 9.2),
   * kept on the newest [5] hikes only so saves stay small. Older hikes have
   * none, and their graph button hides.
   */
  history?: PhaseSnap[];
  /**
   * The hike's trail record, for TRAIL RECAP (80-trail-recap-icon-costs-and-
   * tier-v.md, section 1.6): on the newest [5] hikes only. Hikes from before
   * Dec 21's part 5 have none, and no button. (`trail` was already taken, by
   * the Nightmare Lands' mark.)
   */
  route?: TrailRecord;
  /** Kept on this device before Past Hikes: no party, peak or day. */
  older?: true;
  /**
   * The golden and prismatic caps it paid the pass (55, section 9.2), and how
   * they were worked out. Hikes from before the Trading Post have none.
   */
  earned?: Earned;
  /**
   * A Black Diamond try on the new trail, the Nightmare Lands
   * (56-custom-black-diamond-and-shop.md, section 17.2). Older tries have
   * none: they show an `OLD TRAIL` chip and don't count for the record.
   */
  trail?: 2;
  /**
   * A Custom hike (56-custom-black-diamond-and-shop.md, section 8): its
   * hardness as shown, and the preset's name if one was loaded. `level` stays
   * the base, Medium. Entries without it are Standard.
   */
  custom?: PastCustom;
  /**
   * Minigame challenges failed on it, one for each hiker who failed one
   * (58-hikers-unlocks-and-crafters.md, section 17: the Golden TrailMate
   * wants a summit with none). Counted from Dec 9: hikes that ended before
   * have none, and don't count for it.
   */
  minigameFails?: number;
  /**
   * Pass and play (72-pass-and-play.md, section 8): the other player's name
   * (`CO-OP WITH {name}` under the hike) and each player's column on the
   * board. Single-player hikes have neither.
   */
  coopWith?: string;
  coop?: CoopColumn[];
  /**
   * Each hiker's column, for the board's BY HIKER (92-co-op-shared-grade.md,
   * section 2). Co-op hikes from before Dec 25 have none.
   */
  coopHikers?: HikerColumn[];
  /** It was cashed out where it was (95-injuries-and-cash-out.md, section 3.2). */
  cashedOut?: true;
  /** An online hike this pass left before its end (87-online-co-op.md, section 5.3). */
  leftEarly?: true;
  /**
   * What it added to this pass's stamps (74-stamps-daily-and-pass-and-
   * play.md, section 3.6), so nothing has to be read from its rows again.
   * Hikes from before Dec 20 have none.
   */
  stamps?: StampAdds;
  /**
   * A Daily Challenge try (74-stamps-daily-and-pass-and-play.md, section 4):
   * its day and theme, and on a summit what the daily's bonus did. It's a
   * Custom hike underneath (`custom` stays, so the records skip it as they
   * skip Custom), shown as DAILY, not CUSTOM.
   */
  daily?: PastDaily;
}

/** A daily try's mark in Past Hikes. */
export interface PastDaily {
  dayKey: string;
  themeId: string;
  /**
   * A summit's bonus (4.7): what it paid, `paid` when the day's was paid
   * before, `old` when the try was from an earlier day.
   */
  bonus?: { gold: number; prism: number } | 'paid' | 'old';
}

/** A Custom hike's mark in Past Hikes. */
export interface PastCustom {
  hardness: number;
  preset?: string;
}

/** A Black Diamond hike on the new trail: the Nightmare Lands alone (56, section 25). */
export const newBlackDiamondTrail = (state: GameState): boolean =>
  state.difficulty === 'blackDiamond' &&
  runBiomes(state).length === 1 &&
  runBiomes(state)[0] === 'nightmareLands';

/** A Black Diamond hike's board, as Past Hikes keeps it. */
export interface PastBlackDiamond extends BlackDiamondScore {
  /** The whole trail in rows (24). */
  of: number;
  /** The pass's best rows climbed before this hike. */
  best?: number;
  /** It beat the pass's best (or was the first try). */
  newBest?: true;
  /** It kept going past the summit: the Endless loop it ended on (56, section 15.4). */
  loop?: number;
}

/** The summit's look by the run's Biome 3. */
export function summitLookFor(state: GameState): SummitLookId {
  const last = runBiomes(state).at(-1);
  // The Nightmare Lands' burned peak takes the Lava Lands' look (Claude's call).
  return last === 'lavaLands' || last === 'nightmareLands'
    ? 'lava'
    : last === 'glacierFields'
      ? 'glacier'
      : 'alpine';
}

/** The run's peak, by its Biome 3. */
export function peakOf(state: GameState): string {
  const last = runBiomes(state).at(-1);
  return (last && biome(last).summitName) ?? 'The Summit';
}

/**
 * A Black Diamond hike's board (54, section 7): its counters, the trail's
 * length, and how it stands against the pass's best before it. A first try
 * is a new best (Claude's call). Only a try on the new trail can be one: the
 * pass's best is the new trail's, and an older try doesn't count for it (56,
 * section 17.2).
 */
export function pastBlackDiamondOf(
  state: GameState,
  before: BlackDiamondScore | null,
): PastBlackDiamond {
  const bd = blackDiamondScore(state);
  const best = newBlackDiamondTrail(state) && (!before || compareBlackDiamond(bd, before) > 0);
  return {
    ...bd,
    of: trailLength(state),
    ...(state.endless ? { loop: state.endless.loop } : {}),
    ...(before ? { best: before.climbed } : {}),
    ...(best ? { newBest: true as const } : {}),
  };
}

/**
 * A finished hike's record: its score, where it went, and who hiked it. A
 * Black Diamond hike keeps its counters instead of letter rows, against
 * `before`, the pass's best try until now.
 */
export function pastHikeOf(
  state: GameState,
  ended: string,
  before: BlackDiamondScore | null = null,
): PastHike {
  const score = hikeScore(state);
  const blackDiamond =
    state.difficulty === 'blackDiamond' ? pastBlackDiamondOf(state, before) : null;
  const area = blackDiamond ? hikeAreaOf(state) : undefined;
  const custom = state.custom
    ? {
        hardness: shownHardness(customHardness(state.custom)),
        ...(state.customPreset ? { preset: state.customPreset } : {}),
      }
    : null;
  const columns = coopColumns(state);
  const byHiker = hikerColumns(state);
  return {
    seed: state.seed,
    ended,
    difficulty: state.daily
      ? DAILY_NAME
      : custom
        ? CUSTOM_NAME
        : DIFFICULTY[state.difficulty ?? DEFAULT_DIFFICULTY].name,
    level: state.difficulty ?? DEFAULT_DIFFICULTY,
    length: state.length,
    ...(fullLengthBonus(state) ? { fullLength: true as const } : {}),
    biomes: [...runBiomes(state)],
    reached: Math.min(runBiomes(state).length, state.sectionIndex + 1),
    ...(area !== undefined ? { area } : {}),
    day: state.day,
    // Endless went on past the summit: it was reached (56, section 15.1).
    summit: summitReached(state),
    ...(state.cashedOut ? { cashedOut: true as const } : {}),
    peak: peakOf(state),
    look: summitLookFor(state),
    card: {
      rows: (blackDiamond ? [] : score.rows).map((r) => ({
        id: r.id,
        name: r.name,
        shown: r.shown,
        letter: r.letter,
        ...(r.penalty ? { penalty: true as const } : {}),
      })),
      overall: score.overall,
      average: score.average,
      partial: score.partial,
      ...(score.bonus ? { bonus: score.bonus } : {}),
    },
    party: state.hikers.map((h) => pastHikerOf(h, area)),
    ...(blackDiamond ? { blackDiamond } : {}),
    ...(newBlackDiamondTrail(state) ? { trail: 2 as const } : {}),
    ...(state.history?.length ? { history: structuredClone(state.history) } : {}),
    ...(state.trail?.moves.length ? { route: structuredClone(state.trail) } : {}),
    ...(custom ? { custom } : {}),
    ...(state.daily ? { daily: { dayKey: state.daily.dayKey, themeId: state.daily.themeId } } : {}),
    // A hike that ended before the count began has none (58, section 23).
    ...(state.counters.minigameFails !== undefined
      ? { minigameFails: state.counters.minigameFails }
      : {}),
    // Pass and play: each player's column (the pass that records it adds `coopWith`).
    ...(columns ? { coop: columns } : {}),
    ...(byHiker ? { coopHikers: byHiker } : {}),
  };
}

/** The last area (The Blaze). */
const LAST_AREA = AREAS.length - 1;
const clampArea = (n: number): number => Math.max(0, Math.min(LAST_AREA, Math.round(n)));

/**
 * A Black Diamond hike's highest area (59, section 12): the area reached
 * (`state.stage`); a summit reached them all.
 */
export const hikeAreaOf = (state: GameState): number =>
  summitReached(state) ? LAST_AREA : clampArea(state.stage ?? 0);

/**
 * A hiker as Past Hikes keeps them: enough for the title's sprites and their
 * portrait. With the hike's `area` (Black Diamond), theirs: one who left
 * counts only to where they left (`leftAtStage`, 59 section 12).
 */
export function pastHikerOf(h: Hiker, area?: number): PastHiker {
  const own =
    area === undefined
      ? undefined
      : h.status === 'abandoned' && h.leftAtStage !== undefined
        ? Math.min(area, clampArea(h.leftAtStage))
        : area;
  return {
    id: h.id,
    name: h.name,
    family: h.family,
    color: hikerColor(h),
    ...(h.colorId ? { colorId: h.colorId } : {}),
    ...(h.characterId ? { characterId: h.characterId } : {}),
    ...(h.status === 'abandoned' ? { left: true as const } : {}),
    ...(own !== undefined ? { area: own } : {}),
    tier: tierReached(h),
  };
}

/**
 * Adds a hike, newest first, once per seed, keeping the newest [50]. Only
 * the newest [5] keep their graph's history. The same list if it's there.
 */
export function addPastHike(list: readonly PastHike[], hike: PastHike): PastHike[] {
  if (list.some((h) => h.seed === hike.seed)) {
    // Every try of a day's daily shares its seed (74, section 4.1): the latest takes its place.
    if (!hike.daily) return list as PastHike[];
    return keepHistories(
      [hike, ...list.filter((h) => h.seed !== hike.seed)].slice(0, BALANCE.ui.pastHikes.max),
    );
  }
  return keepHistories([hike, ...list].slice(0, BALANCE.ui.pastHikes.max));
}

/**
 * The list with `history` and `route` (the hike graph's rows and the trail
 * recap's record) only on its first [5] hikes each: the newest, when it's in order.
 */
export function keepHistories(list: readonly PastHike[]): PastHike[] {
  return list.map((h, i) => {
    const history = i < BALANCE.hikeGraph.keptHikes || !h.history;
    const route = i < BALANCE.ui.pastHikes.keepTrails || !h.route;
    if (history && route) return h;
    const rest = { ...h };
    if (!history) delete rest.history;
    if (!route) delete rest.route;
    return rest;
  });
}

// ------------------------------------------------------------- reading

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, or = ''): string => (typeof v === 'string' ? v : or);
const num = (v: unknown, or = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : or);
const ROW_IDS: readonly RowId[] = [
  'challenges',
  'caps',
  'crafted',
  'level',
  'days',
  'injuries',
  'abandoned',
];
const FAMILIES: readonly Family[] = ['human', 'dog', 'cat', 'plush'];
const LOOKS: readonly SummitLookId[] = ['alpine', 'lava', 'glacier'];
const isBiome = (v: unknown): v is BiomeId =>
  typeof v === 'string' && (BIOME_IDS as readonly string[]).includes(v);

function rowFrom(v: unknown, summit: boolean): PastHikeRow | null {
  if (!isRecord(v) || !ROW_IDS.includes(v.id as RowId)) return null;
  const id = v.id as RowId;
  return {
    id,
    name: str(v.name) || rowName(id, summit),
    shown: str(v.shown),
    letter: typeof v.letter === 'string' ? v.letter : null,
    ...(v.penalty === true ? { penalty: true as const } : {}),
  };
}

/** A kept area, read leniently: a whole 0 to 2, else none. */
const areaFrom = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) ? clampArea(v) : undefined;

/** A kept hiker; `area`: the hike's (Black Diamond), theirs when the record has none. */
function hikerFrom(v: unknown, area?: number): PastHiker | null {
  if (!isRecord(v) || typeof v.id !== 'string') return null;
  const own = area === undefined ? undefined : Math.min(area, areaFrom(v.area) ?? area);
  return {
    id: v.id,
    name: str(v.name, v.id),
    family: FAMILIES.includes(v.family as Family) ? (v.family as Family) : 'human',
    color: str(v.color, '#C9C2B2'),
    ...(isPlayerColorId(v.colorId) ? { colorId: v.colorId } : {}),
    ...(typeof v.characterId === 'string' ? { characterId: v.characterId } : {}),
    ...(v.left === true ? { left: true as const } : {}),
    ...(own !== undefined ? { area: own } : {}),
    ...(typeof v.tier === 'number' && Number.isFinite(v.tier)
      ? { tier: Math.max(1, Math.min(4, Math.round(v.tier))) }
      : {}),
  };
}

/** A kept payout, read leniently: none when it has no amounts. */
function earnedFrom(v: unknown): { earned?: Earned } {
  if (!isRecord(v)) return {};
  const how = readHow(v.how);
  return how ? { earned: { ...readCaps(v), how } } : {};
}

/** A kept Black Diamond board, read leniently. */
function blackDiamondFrom(v: unknown): PastBlackDiamond | null {
  if (!isRecord(v) || typeof v.climbed !== 'number') return null;
  const whole = (x: unknown) => Math.max(0, Math.round(num(x)));
  return {
    climbed: whole(v.climbed),
    beaten: whole(v.beaten),
    crafted: whole(v.crafted),
    of: Math.max(1, whole(v.of) || 24),
    ...(typeof v.best === 'number' ? { best: whole(v.best) } : {}),
    ...(v.newBest === true ? { newBest: true as const } : {}),
    ...(typeof v.loop === 'number' && v.loop >= 1 ? { loop: whole(v.loop) } : {}),
  };
}

function hikeFrom(v: unknown): PastHike | null {
  if (!isRecord(v) || typeof v.seed !== 'number') return null;
  const card = isRecord(v.card) ? v.card : {};
  const summit = v.summit === true;
  const biomes = Array.isArray(v.biomes) ? v.biomes.filter(isBiome) : [];
  const level = readDifficulty(v.level ?? levelNamed(str(v.difficulty)));
  const blackDiamond = level === 'blackDiamond' ? blackDiamondFrom(v.blackDiamond) : null;
  // Black Diamond's area (59, section 12): kept, or from rows climbed; a summit reached them all.
  const area =
    level !== 'blackDiamond'
      ? undefined
      : summit
        ? LAST_AREA
        : (areaFrom(v.area) ?? clampArea(areaFromRows(blackDiamond?.climbed ?? 0)));
  const custom = customFrom(v.custom);
  return {
    seed: v.seed,
    ended: str(v.ended, new Date(0).toISOString()),
    // 'Nightmare' reads as Black Diamond now.
    difficulty: custom ? CUSTOM_NAME : DIFFICULTY[level].name,
    level,
    length: v.length === 'normal' ? 'normal' : 'full',
    ...(v.fullLength === true ? { fullLength: true as const } : {}),
    biomes,
    reached: Math.max(0, Math.min(biomes.length, Math.round(num(v.reached, biomes.length)))),
    ...(area !== undefined ? { area } : {}),
    day: Math.max(0, Math.round(num(v.day))),
    summit,
    peak: str(v.peak, 'The Summit'),
    look: LOOKS.includes(v.look as SummitLookId) ? (v.look as SummitLookId) : 'alpine',
    card: {
      rows: Array.isArray(card.rows)
        ? card.rows.map((r) => rowFrom(r, summit)).filter((r): r is PastHikeRow => !!r)
        : [],
      overall: str(card.overall, 'F'),
      average: num(card.average),
      partial: card.partial === true,
      ...(num(card.bonus) > 0 ? { bonus: num(card.bonus) } : {}),
    },
    party: Array.isArray(v.party)
      ? v.party.map((p) => hikerFrom(p, area)).filter((h): h is PastHiker => !!h)
      : [],
    ...(blackDiamond ? { blackDiamond } : {}),
    ...historyField(v.history),
    ...routeField(v.route),
    ...(v.older === true ? { older: true as const } : {}),
    ...(v.trail === 2 ? { trail: 2 as const } : {}),
    ...earnedFrom(v.earned),
    ...(custom ? { custom } : {}),
    ...(typeof v.minigameFails === 'number' && Number.isFinite(v.minigameFails)
      ? { minigameFails: Math.max(0, Math.round(v.minigameFails)) }
      : {}),
    ...(v.cashedOut === true ? { cashedOut: true as const } : {}),
    ...coopFrom(v),
    ...stampsField(v.stamps),
    ...dailyField(v.daily),
  };
}

/** A daily try's mark, read leniently. */
function dailyField(v: unknown): Pick<PastHike, 'daily'> {
  if (typeof v !== 'object' || v === null) return {};
  const o = v as Record<string, unknown>;
  if (typeof o.dayKey !== 'string' || typeof o.themeId !== 'string') return {};
  const b = o.bonus;
  const bonus =
    b === 'paid' || b === 'old' ? b : typeof b === 'object' && b !== null ? readCaps(b) : undefined;
  return { daily: { dayKey: o.dayKey, themeId: o.themeId, ...(bonus ? { bonus } : {}) } };
}

/** Its stamps' counts, read leniently. */
function stampsField(v: unknown): Pick<PastHike, 'stamps'> {
  const stamps = readStampAdds(v);
  return stamps ? { stamps } : {};
}

/** A kept co-op mark and its columns (2, or up to 4 online), read leniently: none unless every column reads. */
function coopFrom(
  v: Record<string, unknown>,
): Pick<PastHike, 'coopWith' | 'coop' | 'coopHikers' | 'leftEarly'> {
  const coopWith = str(v.coopWith).trim().slice(0, COOP_NAME_MAX);
  const cols = Array.isArray(v.coop) ? v.coop.map(columnFrom) : [];
  const coop =
    cols.length >= 2 && cols.length <= BALANCE.online.players && cols.every((c) => !!c)
      ? (cols as CoopColumn[])
      : null;
  const hikers = Array.isArray(v.coopHikers) ? v.coopHikers.map(hikerColumnFrom) : [];
  const coopHikers =
    coop && hikers.length > 0 && hikers.length <= MAX_HIKERS && hikers.every((c) => !!c)
      ? (hikers as HikerColumn[])
      : null;
  return {
    ...(coopWith ? { coopWith } : {}),
    ...(coop ? { coop } : {}),
    ...(coopHikers ? { coopHikers } : {}),
    ...(v.leftEarly === true ? { leftEarly: true as const } : {}),
  };
}

/** A name kept with a co-op hike is at most this long (a pass's name is shorter). */
const COOP_NAME_MAX = 40;
/** A kept hike's hikers are at most this many (a party never has more). */
const MAX_HIKERS = 6;

function columnFrom(v: unknown, i: number): CoopColumn | null {
  if (!isRecord(v) || typeof v.name !== 'string' || !isPlayerColorId(v.colorId)) return null;
  const whole = (x: unknown) => Math.max(0, Math.round(num(x)));
  return {
    player: Math.min(i, 3) as PlayerIndex,
    name: v.name.slice(0, COOP_NAME_MAX),
    colorId: v.colorId,
    hikers: whole(v.hikers),
    passes: whole(v.passes),
    attempts: whole(v.attempts),
    caps: whole(v.caps),
    shared: whole(v.shared),
    crafted: whole(v.crafted),
    injuries: whole(v.injuries),
    abandoned: whole(v.abandoned),
    ...(typeof v.xp === 'number' ? { xp: whole(v.xp) } : {}),
    ...(typeof v.sharedXp === 'number' ? { sharedXp: whole(v.sharedXp) } : {}),
  };
}

/** A hiker's kept column: a player's, with whose it is. */
function hikerColumnFrom(v: unknown): HikerColumn | null {
  const col = columnFrom(v, 0);
  if (!col || !isRecord(v) || typeof v.hikerId !== 'string') return null;
  const player = Math.max(0, Math.min(3, Math.round(num(v.player)))) as PlayerIndex;
  return { ...col, player, hikerId: v.hikerId };
}

/** A kept Custom mark, read leniently: none when it has no hardness. */
function customFrom(v: unknown): PastCustom | null {
  if (!isRecord(v) || typeof v.hardness !== 'number' || !Number.isFinite(v.hardness)) return null;
  const preset = str(v.preset).trim().slice(0, BALANCE.custom.presetNameMax);
  const hardness = Math.max(
    BALANCE.custom.hardness.min,
    Math.min(BALANCE.custom.hardness.max, v.hardness),
  );
  return { hardness, ...(preset ? { preset } : {}) };
}

/** A level from its name ("Medium", "Nightmare"), for a record from before levels were kept. */
function levelNamed(name: string): string | undefined {
  if (name.toLowerCase() === 'nightmare') return 'nightmare';
  return DIFFICULTY_IDS.find((id) => DIFFICULTY[id].name.toLowerCase() === name.toLowerCase());
}

const STATUSES: readonly PhaseSnapHiker['status'][] = [
  'active',
  'passedOut',
  'checkedIn',
  'abandoned',
];

function snapHikerFrom(v: unknown): PhaseSnapHiker | null {
  if (!isRecord(v)) return null;
  return {
    energy: num(v.energy),
    appetite: num(v.appetite),
    morale: num(v.morale),
    injuries: num(v.injuries),
    resources: num(v.resources),
    passed: num(v.passed),
    crafted: num(v.crafted),
    status: STATUSES.includes(v.status as PhaseSnapHiker['status'])
      ? (v.status as PhaseSnapHiker['status'])
      : 'active',
    notes: Array.isArray(v.notes) ? v.notes.filter((n): n is string => typeof n === 'string') : [],
    ...(isRecord(v.totals) ? { totals: totalsFrom(v.totals) } : {}),
  };
}

/** A snapshot's results-table totals (55, section 7.3), each a count. */
function totalsFrom(v: Record<string, unknown>): HikerTotals {
  const t = freshTotals();
  for (const k of Object.keys(t) as (keyof HikerTotals)[]) t[k] = Math.max(0, num(v[k]));
  return t;
}

function snapFrom(v: unknown): PhaseSnap | null {
  if (!isRecord(v) || !PHASES.includes(v.phase as PhaseSnap['phase']) || !isRecord(v.hikers)) {
    return null;
  }
  const hikers: PhaseSnap['hikers'] = {};
  for (const [id, h] of Object.entries(v.hikers)) {
    const row = snapHikerFrom(h);
    if (row) hikers[id] = row;
  }
  return {
    day: Math.max(1, Math.round(num(v.day, 1))),
    phase: v.phase as PhaseSnap['phase'],
    section: Math.max(0, Math.round(num(v.section))),
    caps: num(v.caps),
    hikers,
  };
}

/** A stored hike's history, read leniently: none when it has no rows. */
function historyField(v: unknown): { history?: PhaseSnap[] } {
  if (!Array.isArray(v)) return {};
  const rows = v.map(snapFrom).filter((r): r is PhaseSnap => !!r);
  return rows.length ? { history: rows } : {};
}

/** A stored trail record: one that doesn't read is dropped, never its hike (80, section 1.6). */
function routeField(v: unknown): { route?: TrailRecord } {
  const route = readTrail(v);
  return route?.moves.length ? { route } : {};
}

/** A stored list, read leniently: a pass from before Past Hikes has none. */
export function readPastHikes(v: unknown): PastHike[] {
  if (!Array.isArray(v)) return [];
  const out: PastHike[] = [];
  for (const h of v.map(hikeFrom)) {
    if (h && !out.some((o) => o.seed === h.seed)) out.push(h);
  }
  return keepHistories(out.slice(0, BALANCE.ui.pastHikes.max));
}

// ------------------------------------------------------------- the device's older list

/** `recordHike`'s list on this device (43-phase-12f.md, section 11, "Kept"): the last 50 hikes. */
export const HISTORY_KEY = 'hike-in-the-woods/hike-history';

export interface HikeRecord {
  seed: number;
  date: string;
  difficulty: string;
  biomes: string[];
  rows: { id: string; shown: string; letter: string | null }[];
  overall: string;
  summit: boolean;
}

/**
 * The device's records whose seed no pass has (section 1.2): "On this
 * device, from before Past Hikes", newest first. Without their party, peak
 * or day, they show the board only.
 */
export function olderHikes(history: unknown, onPasses: ReadonlySet<number>): PastHike[] {
  if (!Array.isArray(history)) return [];
  const out: PastHike[] = [];
  for (const v of history) {
    if (!isRecord(v) || typeof v.seed !== 'number' || onPasses.has(v.seed)) continue;
    if (out.some((o) => o.seed === v.seed)) continue;
    const summit = v.summit === true;
    const biomes = Array.isArray(v.biomes) ? v.biomes.filter(isBiome) : [];
    const date = str(v.date);
    const level = readDifficulty(levelNamed(str(v.difficulty, 'Medium')));
    out.push({
      seed: v.seed,
      ended: /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date}T12:00:00.000Z` : new Date(0).toISOString(),
      difficulty: DIFFICULTY[level].name,
      level,
      length: 'full',
      biomes,
      reached: biomes.length,
      day: 0,
      summit,
      peak: '',
      look: 'alpine',
      card: {
        rows: Array.isArray(v.rows)
          ? v.rows.map((r) => rowFrom(r, summit)).filter((r): r is PastHikeRow => !!r)
          : [],
        overall: str(v.overall, 'F'),
        average: 0,
        partial: false,
      },
      party: [],
      older: true,
    });
  }
  return out.reverse();
}
