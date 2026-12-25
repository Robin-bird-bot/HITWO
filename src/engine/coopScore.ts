/**
 * The score split by player and by hiker (72-pass-and-play.md, section 8;
 * 92-co-op-shared-grade.md). The board, its letters and its grade are the
 * party's; a column only counts what its hikers added (`state.score.byHiker`).
 *
 * - **Challenges passed:** their hikers' passes and tries, retries included.
 * - **Caps collected:** their hikers' caps; caps no hiker earned are
 *   `shared`, shown in the first column.
 * - **Items crafted, injuries, hikers abandoned:** their hikers'.
 * - **Party level:** the XP their hikers earned; XP no hiker earned is
 *   `sharedXp`. None on a hike that began before XP was counted.
 * - **Days** are the team's (no number of their own).
 *
 * Over the columns (with what's shared) they add up to the party's.
 */
import type { PlayerColorId } from '../content/playerColors';
import type { PlayerIndex } from './coop';
import { countedXp, freshHikerScore, type RowId } from './score';
import type { GameState, Hiker, HikerId } from './types';

/** One player's column on the board. Counts only: the letters are the party's. */
export interface CoopColumn {
  player: PlayerIndex;
  name: string;
  colorId: PlayerColorId;
  /** How many hikers they played. */
  hikers: number;
  passes: number;
  attempts: number;
  caps: number;
  /** Caps no hiker earned (the first column's only; 0 in the others). */
  shared: number;
  crafted: number;
  injuries: number;
  abandoned: number;
  /** XP their hikers earned. None on a hike from before it was counted. */
  xp?: number;
  /** XP no hiker earned (the first column's only). */
  sharedXp?: number;
}

/** One hiker's column (BY HIKER): the same counts, their name, and their player's color. */
export interface HikerColumn extends CoopColumn {
  hikerId: HikerId;
}

/** What some hikers added up to. `first` holds what no hiker earned. */
function countsOf(state: GameState, hikers: readonly Hiker[], first: boolean) {
  const t = state.score;
  const by = hikers.map((h) => t?.byHiker?.[h.id] ?? freshHikerScore());
  const sum = (f: (s: (typeof by)[number]) => number) => by.reduce((n, s) => n + f(s), 0);
  const counted = countedXp(t) === (state.party?.xp ?? 0);
  return {
    hikers: hikers.length,
    passes: sum((s) => s.passes),
    attempts: sum((s) => s.attempts),
    caps: sum((s) => s.capsGained),
    shared: first ? (t?.sharedCaps ?? 0) : 0,
    crafted: sum((s) => s.crafted),
    injuries: sum((s) => s.injuries),
    abandoned: hikers.filter((h) => h.status === 'abandoned').length,
    ...(counted
      ? {
          xp: sum((s) => s.xp ?? 0),
          ...(first && t?.sharedXp ? { sharedXp: t.sharedXp } : {}),
        }
      : {}),
  };
}

/** Each player's column, or null for a single-player hike. */
export function coopColumns(state: GameState): CoopColumn[] | null {
  const coop = state.coop;
  if (!coop) return null;
  return coop.players.map((p, i): CoopColumn => {
    const player = i as PlayerIndex;
    const mine = state.hikers.filter((h) => (coop.owner[h.id] ?? 0) === player);
    return { player, name: p.name, colorId: p.colorId, ...countsOf(state, mine, i === 0) };
  });
}

/** Each hiker's column, in party order, or null for a single-player hike. */
export function hikerColumns(state: GameState): HikerColumn[] | null {
  const coop = state.coop;
  if (!coop) return null;
  return state.hikers.map((h, i): HikerColumn => {
    const player = coop.owner[h.id] ?? 0;
    return {
      hikerId: h.id,
      player,
      name: h.name,
      colorId: coop.players[player]?.colorId ?? coop.players[0]!.colorId,
      ...countsOf(state, [h], i === 0),
    };
  });
}

/** What a column added to a row, and what nobody did. Null: the row has no shares. */
function addedTo(row: RowId, c: CoopColumn): { mine: number; shared: number } | null {
  switch (row) {
    case 'challenges':
      return { mine: c.passes, shared: 0 };
    case 'caps':
      return { mine: c.caps, shared: c.shared };
    case 'crafted':
      return { mine: c.crafted, shared: 0 };
    case 'level':
      return c.xp === undefined ? null : { mine: c.xp, shared: c.sharedXp ?? 0 };
    // Days are the team's, and a penalty isn't something they added.
    case 'days':
    case 'injuries':
    case 'abandoned':
      return null;
  }
}

/** Each column's share of a row (0 to 1), and the piece nobody earned. */
export interface RowShares {
  shares: number[];
  shared: number;
}

/**
 * Who added what to a row (92, section 2): each column's part of what the
 * party has, with what no hiker earned counted in. Null for a row nobody
 * adds to, and for Party level on a hike from before XP was counted.
 */
export function rowShares(cols: readonly CoopColumn[], row: RowId): RowShares | null {
  const added = cols.map((c) => addedTo(row, c));
  if (added.some((a) => !a)) return null;
  const parts = added as { mine: number; shared: number }[];
  const shared = parts.reduce((n, a) => n + a.shared, 0);
  const all = parts.reduce((n, a) => n + a.mine, shared);
  const of = (n: number) => (all > 0 ? n / all : 0);
  return { shares: parts.map((a) => of(a.mine)), shared: of(shared) };
}

/** A share as its percent, rounded. */
export const sharePercent = (share: number): number => Math.round(share * 100);
