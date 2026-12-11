/**
 * Unlocks (58-hikers-unlocks-and-crafters.md, sections 13 to 17): things in
 * the Trading Post a pass earns before it can buy them, and what earns each.
 *
 * - **Earned once, kept:** a pass checks these when a hike ends, when it
 *   loads, and as it changes (a repeat collected, a hiker unlocked), and
 *   keeps what it earned (`pass.unlocks`), even if the reason stops being
 *   true later (a new hiker doesn't take the Prismatic flag away).
 * - **Never from Custom or the Gallery:** Custom hikes don't count (the
 *   Gallery's plays never become hikes). The Prismatic TrailMate reads the
 *   Gallery's own grid, which opens as the pass meets the games.
 * - **"A P":** a hike graded P or P+ overall on that level or harder (Easy,
 *   Medium, Hard). Black Diamond is scored in rows, not letters, so it never
 *   gives a P (Claude's call); a summit counts it as the hardest level.
 * - **In the party:** started the hike in it (a hiker who left counts).
 * - **The new counts** (minigame failures, Tier V wins) start with this
 *   update: an older hike has none, so it can't earn the Golden TrailMate.
 * - **Black Diamond by area** (59-injuries-slots-and-black-diamond.md,
 *   sections 12 and 13): the flags come from a hike reaching The Embers, The
 *   Blaze and the summit; a hiker's Nightmare card from the furthest of those
 *   they reached with the hike (one who left counts only to where they left,
 *   and never shares the summit). The best step any hike earned is kept.
 * - **The covers you earn** (62-posters-covers-and-colors.md, section 4.3):
 *   Golden from summits, Prismatic from every biome on the pass's BIOMES
 *   VISITED list, Nightmare from Black Diamond summits, all from Past Hikes
 *   that aren't Custom. The biomes' count is the record's (`biomes`), built
 *   by the pass store from each hike's biomes, like `hikers` and `minigames`.
 *
 * Pure: the pass store builds the record (`store/unlocks.ts`). Their words
 * are in `ui/shop/unlockWords.ts`; their prices in `BALANCE`.
 */
import { BALANCE } from '../config/balance';
import type { DifficultyId } from '../config/difficulty';

/** A hiker's card: Golden, Prismatic, or Nightmare (section 14). */
export type CardFoil = 'gold' | 'prism' | 'nightmare';
export const CARD_FOILS: readonly CardFoil[] = ['gold', 'prism', 'nightmare'];

/** The flags, TrailMates and covers a pass earns (sections 16 and 17; 59, section 13; 62, 4.3). */
export type ShopUnlockId =
  | 'goldenFlag'
  | 'diamondFlag'
  | 'blackDiamondFlag'
  | 'doubleBlackDiamondFlag'
  | 'nightmareConquerorFlag'
  | 'prismaticFlag'
  | 'prismaticDevice'
  | 'goldenDevice'
  | 'nightmareDevice'
  | 'goldenCover'
  | 'prismaticCover'
  | 'nightmareCover';

/** A hiker's card (section 14): `card:{foil}:{hiker id}`. */
export type CardUnlockId = `card:${CardFoil}:${string}`;

export type UnlockId = ShopUnlockId | CardUnlockId;

export const cardUnlockId = (foil: CardFoil, hikerId: string): CardUnlockId =>
  `card:${foil}:${hikerId}`;

/** A card unlock's foil and hiker; null for any other id. */
export function cardOfUnlock(id: string): { foil: CardFoil; hikerId: string } | null {
  const m = /^card:(gold|prism|nightmare):(.+)$/.exec(id);
  return m ? { foil: m[1] as CardFoil, hikerId: m[2]! } : null;
}

/**
 * How far a hike with a hiker went toward their Nightmare card (59, section
 * 12): reaching The Embers, The Blaze, or the summit. Later is better.
 */
export type NightmareStep = 'embers' | 'blaze' | 'summit';
export const NIGHTMARE_STEPS: readonly NightmareStep[] = ['embers', 'blaze', 'summit'];

export const isNightmareStep = (v: unknown): v is NightmareStep =>
  typeof v === 'string' && (NIGHTMARE_STEPS as readonly string[]).includes(v);

/** The better (later) of two steps. */
export const betterStep = (
  a: NightmareStep | null | undefined,
  b: NightmareStep | null | undefined,
): NightmareStep | null =>
  !a ? (b ?? null) : !b ? a : NIGHTMARE_STEPS.indexOf(a) >= NIGHTMARE_STEPS.indexOf(b) ? a : b;

/** Black Diamond's areas (`content/areas.ts`): The Ashes 0, The Embers 1, The Blaze 2. */
export const EMBERS = 1;
export const BLAZE = 2;

/**
 * An older Black Diamond record's area, from its rows climbed (59, section
 * 12): The Embers from `BALANCE.unlocks.areaRows[0]`, The Blaze from `[1]`.
 */
export const areaFromRows = (climbed: number): number =>
  BALANCE.unlocks.areaRows.filter((row) => climbed >= row).length;

/** A finished hike as unlocks read it (from Past Hikes). */
export interface UnlockHike {
  level: DifficultyId;
  /** The overall grade (`card.overall`). */
  overall: string;
  summit: boolean;
  /** A Custom hike: it never counts. */
  custom: boolean;
  /** Everyone who started it, by roster id (those who left too). */
  party: readonly string[];
  /** Minigame failures, counted from Dec 9 on; an older hike has none. */
  minigameFails?: number | undefined;
  /** Black Diamond's rows climbed. */
  climbed?: number | undefined;
  /**
   * Black Diamond's highest area reached, 0 to 2 (59, section 12): from
   * `PastHike.area`, or for an older record, from `climbed`.
   */
  area?: number | undefined;
  /**
   * Each hiker's own area by roster id (`PastHiker.area`): for one who left,
   * the area when they left. Missing: the hike's.
   */
  areas?: Readonly<Record<string, number>> | undefined;
  /** Who left before the end, by roster id: they don't share the summit. */
  left?: readonly string[] | undefined;
  /** When it ended (ISO): a Nightmare card given at a summit is dated by it. */
  ended?: string | undefined;
  /**
   * The biomes the party reached (62, section 4.3): `PastHike.biomes` up to
   * `reached`, as the pass's BIOMES VISITED counts them.
   */
  biomes?: readonly string[] | undefined;
}

/** A count and its goal: the shop's progress (`TIER V WINS 12 OF 20`). */
export interface Progress {
  n: number;
  of: number;
}

/** What a pass's unlocks look at. */
export interface UnlockRecord {
  hikes: readonly UnlockHike[];
  /** Each hiker's repeats from packs, 0 to 3. */
  repeats: Readonly<Record<string, number>>;
  /** Tier V minigame challenges beaten, across hikes (section 17). */
  tierVWins: number;
  /** Hikers the pass can pick, of every hiker who isn't WIP. */
  hikers: Progress;
  /** The Gallery's minigame tiles open, of all of them. */
  minigames: Progress;
  /**
   * Biomes reached on hikes that aren't Custom, of every biome on the pass's
   * BIOMES VISITED list (62, section 4.3).
   */
  biomes: Progress;
}

/**
 * What earned it, for the notice ("You earned it: a P on Medium"): the
 * level that did, where a level did, and a Nightmare card's step.
 */
export interface Earned {
  level?: DifficultyId;
  step?: NightmareStep;
}

const LEVELS: readonly DifficultyId[] = ['easy', 'medium', 'hard', 'blackDiamond'];
/** The levels graded in letters: a P is one of these. */
const LETTER_LEVELS: readonly DifficultyId[] = ['easy', 'medium', 'hard'];
const rank = (level: DifficultyId): number => LEVELS.indexOf(level);

/** A P (or P+) on a Standard hike graded in letters. */
export const isP = (h: UnlockHike): boolean =>
  !h.custom && LETTER_LEVELS.includes(h.level) && (h.overall === 'P' || h.overall === 'P+');

/** The hardest level among these hikes (null for none). */
function hardest(hikes: readonly UnlockHike[]): Earned | null {
  if (!hikes.length) return null;
  const level = hikes.reduce((m, h) => (rank(h.level) > rank(m) ? h.level : m), hikes[0]!.level);
  return { level };
}

/** A P on this level or harder (with this hiker in the party). */
const pOn = (r: UnlockRecord, min: DifficultyId, hikerId?: string): Earned | null =>
  hardest(
    r.hikes.filter(
      (h) => isP(h) && rank(h.level) >= rank(min) && (!hikerId || h.party.includes(hikerId)),
    ),
  );

/** A Black Diamond hike that counts (not Custom). */
const blackDiamond = (h: UnlockHike): boolean => !h.custom && h.level === 'blackDiamond';

/** A Black Diamond summit. */
const blackDiamondSummit = (h: UnlockHike): boolean => blackDiamond(h) && h.summit;

/** The hike's highest area: kept, or worked out from rows climbed (59, section 12). */
const areaOf = (h: UnlockHike): number =>
  h.summit ? BLAZE : (h.area ?? areaFromRows(h.climbed ?? 0));

/** A Black Diamond hike that reached this area (59, section 13); a summit reached them all. */
const reachedArea = (h: UnlockHike, area: number): boolean => blackDiamond(h) && areaOf(h) >= area;

/**
 * The step a hike earned toward a hiker's Nightmare card (59, section 12):
 * the summit with them still in the party, else the area they reached with
 * it (one who left: where they left). Null for none.
 */
export function nightmareStepOn(h: UnlockHike, hikerId: string): NightmareStep | null {
  if (!blackDiamond(h) || !h.party.includes(hikerId)) return null;
  const left = !!h.left?.includes(hikerId);
  if (h.summit && !left) return 'summit';
  const area = Math.min(areaOf(h), h.areas?.[hikerId] ?? areaOf(h));
  return area >= BLAZE ? 'blaze' : area >= EMBERS ? 'embers' : null;
}

/** The best step any of these hikes earned toward a hiker's Nightmare card; null for none. */
export const nightmareStepOf = (r: UnlockRecord, hikerId: string): NightmareStep | null =>
  r.hikes.reduce<NightmareStep | null>(
    (best, h) => betterStep(best, nightmareStepOn(h, hikerId)),
    null,
  );

/** The first summit that gave a hiker their Nightmare card: when it ended (ISO), if it says. */
export const nightmareGivenOn = (r: UnlockRecord, hikerId: string): string | undefined =>
  r.hikes
    .filter((h) => nightmareStepOn(h, hikerId) === 'summit' && h.ended)
    .map((h) => h.ended!)
    .sort()[0];

const done = (p: Progress): boolean => p.of > 0 && p.n >= p.of;

/** A count toward a goal, held at the goal: the shop's progress. */
const toward = (n: number, goal: number): Progress => ({ n: Math.min(n, goal), of: goal });

/** Summits that count (not Custom), of any level (62, section 4.3). */
const summits = (r: UnlockRecord): number => r.hikes.filter((h) => !h.custom && h.summit).length;

/** Black Diamond summits that count (not Custom). */
const blackDiamondSummits = (r: UnlockRecord): number => r.hikes.filter(blackDiamondSummit).length;

const COVERS = BALANCE.unlocks.covers;

export interface ShopUnlock {
  id: ShopUnlockId;
  /** Earned, and how (a level where one did); null when not yet. */
  earned(r: UnlockRecord): Earned | null;
  /** The count the shop shows while it's locked, where there is one. */
  progress?(r: UnlockRecord): Progress;
}

/** The flags (section 16) and TrailMates (section 17) a pass earns. */
export const SHOP_UNLOCKS: readonly ShopUnlock[] = [
  {
    id: 'goldenFlag',
    earned: (r) => pOn(r, 'medium'),
  },
  {
    id: 'diamondFlag',
    earned: (r) => pOn(r, 'hard'),
  },
  {
    // From a hike reaching The Embers (59, section 13), not the summit.
    id: 'blackDiamondFlag',
    earned: (r) => (r.hikes.some((h) => reachedArea(h, EMBERS)) ? { level: 'blackDiamond' } : null),
  },
  {
    id: 'doubleBlackDiamondFlag',
    earned: (r) => (r.hikes.some((h) => reachedArea(h, BLAZE)) ? { level: 'blackDiamond' } : null),
  },
  {
    id: 'nightmareConquerorFlag',
    earned: (r) => (r.hikes.some(blackDiamondSummit) ? { level: 'blackDiamond' } : null),
  },
  {
    // Every hiker who isn't WIP, at the time.
    id: 'prismaticFlag',
    earned: (r) => (done(r.hikers) ? {} : null),
    progress: (r) => r.hikers,
  },
  {
    // Every minigame tile in the Gallery open.
    id: 'prismaticDevice',
    earned: (r) => (done(r.minigames) ? {} : null),
    progress: (r) => r.minigames,
  },
  {
    // A summit on Medium or harder with no minigame failed: only hikes that counted failures.
    id: 'goldenDevice',
    earned: (r) =>
      hardest(
        r.hikes.filter(
          (h) => !h.custom && h.summit && rank(h.level) >= rank('medium') && h.minigameFails === 0,
        ),
      ),
  },
  {
    id: 'nightmareDevice',
    earned: (r) => (r.tierVWins >= BALANCE.unlocks.tierVWins.goal ? {} : null),
    progress: (r) => ({
      n: Math.min(r.tierVWins, BALANCE.unlocks.tierVWins.goal),
      of: BALANCE.unlocks.tierVWins.goal,
    }),
  },
  // The covers (62, section 4.3).
  {
    id: 'goldenCover',
    earned: (r) => (summits(r) >= COVERS.summits ? {} : null),
    progress: (r) => toward(summits(r), COVERS.summits),
  },
  {
    id: 'prismaticCover',
    earned: (r) => (done(r.biomes) ? {} : null),
    progress: (r) => r.biomes,
  },
  {
    id: 'nightmareCover',
    earned: (r) =>
      blackDiamondSummits(r) >= COVERS.blackDiamondSummits ? { level: 'blackDiamond' } : null,
    progress: (r) => toward(blackDiamondSummits(r), COVERS.blackDiamondSummits),
  },
];

export const SHOP_UNLOCK_BY_ID: Readonly<Record<ShopUnlockId, ShopUnlock>> = Object.fromEntries(
  SHOP_UNLOCKS.map((u) => [u.id, u]),
) as Record<ShopUnlockId, ShopUnlock>;

export const isShopUnlockId = (id: string): id is ShopUnlockId => id in SHOP_UNLOCK_BY_ID;

export interface CardUnlock {
  foil: CardFoil;
  /** Earned for this hiker, and how; null when not yet. */
  earned(r: UnlockRecord, hikerId: string): Earned | null;
  progress?(r: UnlockRecord, hikerId: string): Progress;
  /** The hikers it may have been earned for (the rest can't have). */
  candidates(r: UnlockRecord): string[];
}

const partiesOf = (hikes: readonly UnlockHike[]): string[] => [
  ...new Set(hikes.flatMap((h) => h.party)),
];

/** A hiker's three cards (section 14). */
export const CARD_UNLOCKS: readonly CardUnlock[] = [
  {
    // A P on any level with them in the party.
    foil: 'gold',
    earned: (r, id) => pOn(r, 'easy', id),
    candidates: (r) => partiesOf(r.hikes.filter(isP)),
  },
  {
    // All 3 of their repeats: they've left the packs.
    foil: 'prism',
    earned: (r, id) => ((r.repeats[id] ?? 0) >= BALANCE.packs.repeats ? {} : null),
    progress: (r, id) => ({
      n: Math.min(BALANCE.packs.repeats, r.repeats[id] ?? 0),
      of: BALANCE.packs.repeats,
    }),
    candidates: (r) => Object.keys(r.repeats),
  },
  {
    // Reaching The Embers with them in the party; The Blaze and the summit lower the price (59, 12).
    foil: 'nightmare',
    earned: (r, id) => {
      const step = nightmareStepOf(r, id);
      return step ? { level: 'blackDiamond', step } : null;
    },
    candidates: (r) => partiesOf(r.hikes.filter(blackDiamond)),
  },
];

export const CARD_UNLOCK_BY_FOIL: Readonly<Record<CardFoil, CardUnlock>> = Object.fromEntries(
  CARD_UNLOCKS.map((u) => [u.foil, u]),
) as Record<CardFoil, CardUnlock>;

/** Everything this record has earned, with how: the shop's things, then each hiker's cards. */
export function earnedUnlocks(r: UnlockRecord): { id: UnlockId; how: Earned }[] {
  const out: { id: UnlockId; how: Earned }[] = [];
  for (const u of SHOP_UNLOCKS) {
    const how = u.earned(r);
    if (how) out.push({ id: u.id, how });
  }
  for (const c of CARD_UNLOCKS) {
    for (const hikerId of c.candidates(r)) {
      const how = c.earned(r, hikerId);
      if (how) out.push({ id: cardUnlockId(c.foil, hikerId), how });
    }
  }
  return out;
}

/** Is this a known unlock id (a stored one, read leniently)? */
export const isUnlockId = (id: unknown): id is UnlockId =>
  typeof id === 'string' && (isShopUnlockId(id) || !!cardOfUnlock(id));
