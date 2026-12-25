/**
 * Minigames on several devices (88-minigames-online.md). Each game plays one
 * of six ways (`MinigameInfo.online`):
 *
 * - **live:** every player's hikers are in the game at once. The world comes
 *   from the seed and the moment it starts, so it's the same on every device.
 *   The others are drawn see-through. (In Dodge each device sends where its
 *   own hiker is; the rest are one shared game, `shared.ts`.)
 * - **hostWorld:** the same, and the world reacts to the players: one shared
 *   game, with the host's copy the one that counts.
 * - **side:** each player plays their own hikers' turns at the same time, on
 *   their own device. A corner strip shows how the others are doing.
 * - **ghost:** as `side`, on one map: every device has the same one, and the
 *   others' hikers are drawn on it, faintly (96-online-movement-games.md,
 *   section 1).
 * - **watch:** one hiker at a time, since each turn changes the next. Their
 *   player plays, and everyone else sees it live.
 * - **puzzle:** one board on every screen, and anyone can act.
 *
 * Pure: no React, no DOM.
 */
import { BALANCE } from '../config/balance';
import { hashText, int, seedRng } from '../engine/rng';
import type { DidAct, SaidAct, SharedCheck, SharedWorld } from './shared';
import type { MinigameInfo } from './types';

export type OnlineWay = 'live' | 'hostWorld' | 'side' | 'ghost' | 'watch' | 'puzzle';

/** A game's way (one without it is watched). */
export const wayOf = (info: Pick<MinigameInfo, 'online'>): OnlineWay => info.online ?? 'watch';

/**
 * How the host keeps the game's result:
 *
 * - **each:** every player plays at once and sends their own hikers' result
 *   (`side`, `ghost`, and Dodge).
 * - **one:** everyone's in one game, and the host's copy gives its result
 *   (`watch`, `puzzle`, `hostWorld`, and the other `live` games; see
 *   `shared.ts`).
 * - **queue:** a game nobody knows (an older device's, say): one player at a
 *   time plays their own hikers.
 */
export type OnlineMode = 'each' | 'one' | 'queue';

export const modeOf = (info: Pick<MinigameInfo, 'id' | 'online'>): OnlineMode =>
  wayOf(info) === 'side' || wayOf(info) === 'ghost' || info.id === 'dodge' ? 'each' : 'one';

/** Live games with a pointer: the others' show, as they do in every shared puzzle (88, section 6). */
const POINTED: ReadonlySet<string> = new Set(['whackoon']);
export const showsPointers = (info: Pick<MinigameInfo, 'id' | 'online' | 'players'>): boolean =>
  // A co-op game's screens differ, and it has its own ways to point (89-co-op-games.md).
  !info.players && (wayOf(info) === 'puzzle' || POINTED.has(info.id));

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

/**
 * Turns that go round the players (88, section 6): each player's first hiker,
 * in seat order, then their second ones. A player's own hikers keep their
 * order in the line.
 */
export function roundOrder(
  order: readonly string[],
  seats: Readonly<Record<string, number>>,
): string[] {
  const lines = seatsIn(seats).map((seat) => order.filter((id) => seats[id] === seat));
  const most = Math.max(0, ...lines.map((l) => l.length));
  return Array.from({ length: most }, (_, k) => lines.flatMap((l) => l[k] ?? [])).flat();
}

/** The seats of the players in a game, in order. */
export const seatsIn = (seats: Readonly<Record<string, number>>): number[] =>
  [...new Set(Object.values(seats))].sort((a, b) => a - b);

/** The most hikers any one player has in a game. */
export const longestLine = (
  order: readonly string[],
  seats: Readonly<Record<string, number>>,
): number =>
  Math.max(0, ...seatsIn(seats).map((seat) => order.filter((id) => seats[id] === seat).length));

/** How many players have hikers in a game (`seats`: each hiker's player's seat). */
export const playersIn = (seats: Readonly<Record<string, number>>): number =>
  Math.max(1, new Set(Object.values(seats)).size);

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

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;

/** What a player did in a shared game (`shared.ts`), as received. What it does is the game's to judge. */
export function parseSaid(v: unknown): SaidAct<unknown> | null {
  if (!isObj(v) || !isCount(v.seat) || !isCount(v.id) || !isCount(v.at)) return null;
  return v.a === undefined ? null : { seat: v.seat, id: v.id, at: v.at, a: v.a };
}
/** The host's word on it, as received. */
export function parseDid(v: unknown): DidAct<unknown> | null {
  const said = parseSaid(v);
  if (!said || !isObj(v) || !isCount(v.n) || !isCount(v.by)) return null;
  return { ...said, n: v.n, by: v.by };
}

/** What the host's game comes to, as received. */
export const parseCheck = (v: unknown): SharedCheck | null =>
  isObj(v) && isCount(v.at) && isCount(v.sum) ? { at: v.at, sum: v.sum } : null;

/** The host's whole game, in parts a link can carry. */
export interface WorldPart {
  /** The step it's from: parts of one game share it. */
  at: number;
  i: number;
  of: number;
  part: string;
}
export function splitWorld(world: SharedWorld<unknown>): WorldPart[] {
  const text = JSON.stringify(world);
  const size = BALANCE.online.partChars;
  const of = Math.max(1, Math.ceil(text.length / size));
  return Array.from({ length: of }, (_, i) => ({
    at: world.at,
    i,
    of,
    part: text.slice(i * size, (i + 1) * size),
  }));
}
/** One more part: the parts so far, and the whole once it's in. (A newer game starts over.) */
export function joinWorld(
  had: readonly WorldPart[],
  v: unknown,
): { parts: WorldPart[]; world: SharedWorld<unknown> | null } {
  const none = { parts: [...had], world: null };
  if (!isObj(v) || !isCount(v.at) || !isCount(v.i) || !isCount(v.of) || typeof v.part !== 'string')
    return none;
  const part: WorldPart = { at: v.at, i: v.i, of: v.of, part: v.part };
  const parts = [
    ...had.filter((p) => p.at === part.at && p.of === part.of && p.i !== part.i),
    part,
  ];
  if (parts.length < part.of) return { parts, world: null };
  const text = [...parts].sort((a, b) => a.i - b.i).map((p) => p.part);
  try {
    const world = JSON.parse(text.join('')) as unknown;
    if (!isObj(world) || !isCount(world.at) || typeof world.game !== 'string') throw new Error();
    if (!Array.isArray(world.acts)) throw new Error();
    const acts = world.acts.flatMap((a) => parseDid(a) ?? []);
    return { parts: [], world: { at: world.at, game: world.game, acts } };
  } catch {
    return { parts: [], world: null };
  }
}
