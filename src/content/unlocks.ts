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
 *
 * Pure: the pass store builds the record (`store/unlocks.ts`). Their words
 * are in `ui/shop/unlockWords.ts`; their prices in `BALANCE`.
 */
import { BALANCE } from '../config/balance';
import type { DifficultyId } from '../config/difficulty';

/** A hiker's card: Golden, Prismatic, or Nightmare (section 14). */
export type CardFoil = 'gold' | 'prism' | 'nightmare';
export const CARD_FOILS: readonly CardFoil[] = ['gold', 'prism', 'nightmare'];

/** The flags and TrailMates a pass earns (sections 16 and 17). */
export type ShopUnlockId =
  | 'goldenFlag'
  | 'diamondFlag'
  | 'blackDiamondFlag'
  | 'prismaticFlag'
  | 'prismaticDevice'
  | 'goldenDevice'
  | 'nightmareDevice';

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
}

/**
 * What earned it, for the notice ("You earned it: a P on Medium"): the
 * level that did, where a level did.
 */
export interface Earned {
  level?: DifficultyId;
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

/** A Black Diamond summit (with this hiker in the party). */
const blackDiamondSummit = (h: UnlockHike, hikerId?: string): boolean =>
  !h.custom && h.summit && h.level === 'blackDiamond' && (!hikerId || h.party.includes(hikerId));

const done = (p: Progress): boolean => p.of > 0 && p.n >= p.of;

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
    id: 'blackDiamondFlag',
    earned: (r) => (r.hikes.some((h) => blackDiamondSummit(h)) ? { level: 'blackDiamond' } : null),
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

/** The Nightmare card's fallback (14): this many rows of Black Diamond with them, when it's set. */
const climbedWith = (r: UnlockRecord, hikerId: string): boolean => {
  const rows = BALANCE.unlocks.nightmareCard.rows;
  return (
    rows !== null &&
    r.hikes.some(
      (h) =>
        !h.custom &&
        h.level === 'blackDiamond' &&
        (h.climbed ?? 0) >= rows &&
        h.party.includes(hikerId),
    )
  );
};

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
    // Summiting Black Diamond with them in the party (or the rows fallback).
    foil: 'nightmare',
    earned: (r, id) =>
      r.hikes.some((h) => blackDiamondSummit(h, id)) || climbedWith(r, id)
        ? { level: 'blackDiamond' }
        : null,
    candidates: (r) => partiesOf(r.hikes.filter((h) => !h.custom && h.level === 'blackDiamond')),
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
