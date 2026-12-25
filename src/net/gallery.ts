/**
 * The Gallery with friends (88-minigames-online.md, section 8): with a Play
 * Together link up, a minigame of the Gallery's starts on every device in the
 * room, in its online way. It's practice: there's no hike, and nothing's saved.
 *
 * The host keeps the game that's on (`GalGame`) and tells everyone; from there
 * it's a minigame like an online hike's, on the same frame (`mg.ts`). Each
 * player's hikers are the ones they picked on Who's Playing?, as many as they'd
 * have on a hike.
 *
 * Pure: the room sends the messages (hikeRoom.ts).
 */
import { BALANCE } from '../config/balance';
import { DEFAULT_PARTY, ROSTER, ROSTER_BY_ID } from '../content/roster';
import { TILE_BY_KEY } from '../minigames/galleryTiles';
import { modeOf } from '../minigames/online';
import type { MinigameSettings } from '../minigames/types';
import type { MgHike, MgTurn } from './mg';

/** A game someone starts: the Gallery's tile, and its page's settings. */
export interface GalPick {
  tile: string;
  settings: MinigameSettings;
}

export interface GalGame extends GalPick {
  /** New for each game: its frame goes by it. */
  id: string;
  seed: number;
  /** Everyone in the room, by seat. */
  players: { name: string; colorId: string }[];
  turns: MgTurn[];
}

/**
 * Everyone's hikers: each player's own picks, in order, as many as they'd have
 * on a hike ([2] each for two players). One that's taken, or too few picked:
 * the next of theirs, then anyone who's free.
 */
export function dealHikers(picks: readonly (readonly string[])[]): MgTurn[] {
  const n = Math.min(4, Math.max(2, picks.length)) as 2 | 3 | 4;
  const owners = BALANCE.online.spots[n];
  const taken = new Set<string>();
  const anyone = [...DEFAULT_PARTY, ...ROSTER.filter((h) => !h.wip)].map((h) => h.id);
  const turns: MgTurn[] = picks.map((_, seat) => ({ seat, hikers: [] }));
  // First picks first, so nobody's favorite goes to fill someone else's spots.
  const rounds = Math.max(...picks.map((_, seat) => owners.filter((o) => o === seat).length));
  for (let round = 0; round < rounds; round++) {
    turns.forEach((t, seat) => {
      if (owners.filter((o) => o === seat).length <= round) return;
      const id = (picks[seat] ?? []).find((x) => !taken.has(x));
      if (id === undefined) return;
      taken.add(id);
      t.hikers.push(id);
    });
  }
  turns.forEach((t, seat) => {
    while (t.hikers.length < owners.filter((o) => o === seat).length) {
      const id = anyone.find((x) => !taken.has(x))!;
      taken.add(id);
      t.hikers.push(id);
    }
  });
  return turns;
}

/** The Gallery's game as a minigame's frame sees it: who's in it, and who's here. */
export function galHike(game: GalGame): MgHike {
  const info = TILE_BY_KEY.get(game.tile)?.info;
  return {
    id: game.id,
    mode: info ? modeOf(info) : 'queue',
    turns: game.turns,
    here: game.players.map((_, seat) => seat),
  };
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function parseSettings(v: unknown): MinigameSettings | null {
  if (!isObj(v)) return null;
  const ok = Object.values(v).every(
    (x) =>
      typeof x === 'string' ||
      (typeof x === 'number' && Number.isFinite(x)) ||
      (Array.isArray(x) && x.every((y) => typeof y === 'string')),
  );
  return ok ? (v as MinigameSettings) : null;
}

/** A game asked for, as received: only one this device's Gallery has. */
export function parseGalPick(v: unknown): GalPick | null {
  if (!isObj(v) || typeof v.tile !== 'string' || !TILE_BY_KEY.has(v.tile)) return null;
  const settings = parseSettings(v.settings);
  return settings && { tile: v.tile, settings };
}

/** A player's picks, as received: only hikers there are. */
export const parsePicks = (v: unknown): string[] | null =>
  Array.isArray(v)
    ? [...new Set(v.filter((x): x is string => typeof x === 'string' && ROSTER_BY_ID.has(x)))]
    : null;

/** The host's game, as received. */
export function parseGalGame(v: unknown): GalGame | null {
  const pick = parseGalPick(v);
  if (!pick || !isObj(v) || typeof v.id !== 'string' || !Number.isInteger(v.seed)) return null;
  const { players, turns } = v;
  if (!Array.isArray(players) || !Array.isArray(turns)) return null;
  const known =
    players.every((p) => isObj(p) && typeof p.name === 'string' && typeof p.colorId === 'string') &&
    turns.every(
      (t) =>
        isObj(t) &&
        Number.isInteger(t.seat) &&
        !!players[t.seat as number] &&
        Array.isArray(t.hikers) &&
        t.hikers.every((h) => typeof h === 'string' && ROSTER_BY_ID.has(h)),
    );
  if (!known) return null;
  return {
    ...pick,
    id: v.id,
    seed: v.seed as number,
    players: players as GalGame['players'],
    turns: turns as MgTurn[],
  };
}
