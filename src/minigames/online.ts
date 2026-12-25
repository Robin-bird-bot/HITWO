/**
 * Minigames on several devices (88-minigames-online.md). Each game plays one
 * of five ways (`MinigameInfo.online`):
 *
 * - **live:** every player's hikers are in the game at once. Each device runs
 *   its own, and draws the others see-through from the places they send. The
 *   world comes from the seed and the moment it starts, so it's the same on
 *   every device.
 * - **hostWorld:** the same, but the world reacts to the players, so the host
 *   runs it and sends it.
 * - **side:** each player plays their own hikers' turns at the same time, on
 *   their own device. A corner strip shows how the others are doing.
 * - **watch:** one hiker at a time, since each turn changes the next. Their
 *   player plays, and everyone else sees it live.
 * - **puzzle:** one board on every screen, and anyone can act.
 *
 * Pure: no React, no DOM.
 */
import { hashText, int, seedRng } from '../engine/rng';
import type { MinigameInfo } from './types';

export type OnlineWay = 'live' | 'hostWorld' | 'side' | 'watch' | 'puzzle';

/** A game's way (one without it is watched). */
export const wayOf = (info: Pick<MinigameInfo, 'online'>): OnlineWay => info.online ?? 'watch';

/**
 * How the host keeps the game's result:
 *
 * - **each:** every player plays at once and sends their own hikers' result
 *   (`live` and `side`).
 * - **one:** everyone's in one game, and the host's copy gives its result
 *   (`watch`).
 * - **queue:** a game whose way isn't built yet: one player at a time plays
 *   their own hikers.
 */
export type OnlineMode = 'each' | 'one' | 'queue';

/** The live games that play their own way. The rest wait for the next step (88, section 2). */
const LIVE_NOW: ReadonlySet<string> = new Set(['dodge']);

export function modeOf(info: Pick<MinigameInfo, 'id' | 'online'>): OnlineMode {
  const way = wayOf(info);
  if (way === 'side') return 'each';
  if (way === 'watch') return 'one';
  return way === 'live' && LIVE_NOW.has(info.id) ? 'each' : 'queue';
}

/**
 * Games whose pop-up demo has no bot: nothing can play them for a player
 * who's gone, so the host plays their hikers by hand.
 */
const NO_BOT: ReadonlySet<string> = new Set([
  'crossing',
  'crossroads',
  'fakeSigns',
  'findObject',
  'findPath',
  'memory',
  'minefield',
  'picturePuzzle',
  'rememberPath',
  'safari',
  'sizeUp',
  'traildle',
  'trailBlocks',
  'trailMap',
]);

/** Whether the game has a bot to play it. */
export const hasBot = (id: string): boolean => !NO_BOT.has(id);

/** One of `n` players, picked from the seed: the same on every device. */
export const pickSeat = (seed: number, what: number | string, n: number): number =>
  n > 1 ? int(seedRng(hashText(`${seed}|seat|${what}`)), 0, n - 1) : 0;

/** How a hiker is doing, for the corner strip (88, section 4). */
export interface HikerMark {
  /** How their turn ended, or null while it hasn't. */
  mark: 'passed' | 'failed' | null;
  /** Playing now. */
  now?: true;
  /** Their score, in games that count one. */
  score?: number;
}
export type HikerMarks = Readonly<Record<string, HikerMark>>;

/** Marks as another device sent them, or null if they aren't. */
export function parseMarks(v: unknown): HikerMarks | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const out: Record<string, HikerMark> = {};
  for (const [id, x] of Object.entries(v)) {
    if (typeof x !== 'object' || x === null) return null;
    const { mark, now, score } = x as Record<string, unknown>;
    if (mark !== null && mark !== 'passed' && mark !== 'failed') return null;
    out[id] = {
      mark,
      ...(now === true ? { now: true as const } : {}),
      ...(typeof score === 'number' && Number.isFinite(score) ? { score } : {}),
    };
  }
  return out;
}

/** A game's whole state, as its player's device sends it to the ones watching (88, section 5). */
export interface WatchMsg<S> {
  /** Counts up through the game, whoever plays: an older one is dropped. */
  n: number;
  game: S;
}

export function parseWatch(v: unknown): WatchMsg<unknown> | null {
  if (typeof v !== 'object' || v === null) return null;
  const { n, game } = v as Record<string, unknown>;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 0) return null;
  return typeof game === 'object' && game !== null ? { n, game } : null;
}
