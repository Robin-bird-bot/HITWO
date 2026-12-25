/**
 * Continuing a saved online hike from the Trailhead (93-co-op-continue-and-
 * resume.md, sections 2.2 and 2.3): what a save shows on the settings board,
 * and who in the room plays which of its places. Pure.
 *
 * A **place** is a player's number in the save (`coop.players`), the host's 0;
 * a **seat** is their number in the room. Once the hike goes on, the seats are
 * put in place order, so the two are the same from then on.
 */
import { BIOMES } from '../content/biomes';
import { isPlayerColorId, PLAYER_COLORS } from '../content/playerColors';
import type { HikeLength } from '../config/difficulty';
import { AREAS } from '../content/areas';
import { biomeStage, hasAreaLooks } from '../engine/areas';
import { isOnline } from '../engine/coop';
import { isHikeOver } from '../engine/health';
import { runBiomes } from '../engine/run';
import type { BiomeId, GameState, Phase } from '../engine/types';
import { BALANCE } from '../config/balance';
import { isLevel, type BoardLevel } from './boardLevel';

/** A pass has 3 slots, so a host has at most this many. */
export const MOST_SAVES = 3;

export interface SavedPlayer {
  name: string;
  colorId: string;
  /** Their pass's id: how they get their place back. */
  pass: string;
  /** They left the hike for good: the host has their hikers, and nobody takes the place. */
  left?: true;
}

export interface SavedHiker {
  id: string;
  name: string;
  /**
   * Who plays them: their player's place, though the host was playing for
   * someone away. One whose player left for good is the host's.
   */
  place: number;
  /** Knocked out. */
  out?: true;
}

/** One of the host's online hikes that can go on. */
export interface SavedHike {
  slot: number;
  level: BoardLevel;
  /** A Custom hike's preset, if it was one. */
  preset: string | null;
  day: number;
  phase: Phase;
  biome: BiomeId;
  /** Biome 2 of 3, or in Black Diamond area 2 of 3; null past the summit (Endless). */
  at: { n: number; of: number; area?: true } | null;
  length: HikeLength;
  /** How many biomes the trail has. */
  biomes: number;
  /** When it was last played (ISO), if the slot knows. */
  played: string | null;
  caps: number;
  players: SavedPlayer[];
  /** In party order; one left behind isn't here. */
  hikers: SavedHiker[];
}

/** Whose seat plays each place; null for one whose player isn't here. */
export type Places = (number | null)[];

/** What a save shows, or null for one that can't go on in a room: finished, or not an online hike. */
export function savedHikeOf(
  state: GameState,
  slot: number,
  played: string | null = null,
): SavedHike | null {
  const { coop } = state;
  if (!coop || !isOnline(state) || isHikeOver(state)) return null;
  const area = hasAreaLooks(state);
  const biomes = runBiomes(state).length;
  const leftIt = (place: number): boolean => !!coop.left?.some((x) => x === place);
  const placeOf = (id: string): number => {
    const own = coop.lent?.[id] ?? coop.owner[id] ?? 0;
    return leftIt(own) ? 0 : own;
  };
  return {
    slot,
    level: state.custom ? 'custom' : (state.difficulty ?? 'medium'),
    preset: (state.custom && state.customPreset) || null,
    day: state.day,
    phase: state.phase,
    biome: state.section.biome,
    at: state.endless
      ? null
      : area
        ? { n: Math.min(AREAS.length, biomeStage(state) + 1), of: AREAS.length, area: true }
        : { n: state.sectionIndex + 1, of: biomes },
    length: state.length,
    biomes,
    played,
    caps: state.caps,
    players: coop.players.map((p, i) => ({
      name: p.name,
      colorId: p.colorId,
      pass: p.passId,
      ...(leftIt(i) ? { left: true as const } : {}),
    })),
    hikers: state.hikers
      .filter((h) => h.status !== 'abandoned')
      .map((h) => ({
        id: h.id,
        name: h.name,
        place: placeOf(h.id),
        ...(h.status === 'passedOut' ? { out: true as const } : {}),
      })),
  };
}

/** How many players a save is for: everyone who hasn't left it for good. */
export const placesIn = (save: Pick<SavedHike, 'players'>): number =>
  save.players.filter((p) => !p.left).length;

/**
 * Who plays which place (section 2.3), by the passes in the room in seat
 * order: the host has the first, a saved player here gets their own, and
 * anyone else takes one nobody here has. Null: more are here than it's for.
 */
export function placesFor(
  save: Pick<SavedHike, 'players'>,
  passes: readonly string[],
): Places | null {
  const { players } = save;
  const by: Places = players.map(() => null);
  by[0] = 0;
  const openTo = (fits: (p: SavedPlayer) => boolean): number =>
    players.findIndex((p, place) => by[place] === null && !p.left && fits(p));
  const others: number[] = [];
  passes.forEach((pass, seat) => {
    if (!seat) return;
    const own = pass ? openTo((p) => p.pass === pass) : -1;
    if (own < 0) others.push(seat);
    else by[own] = seat;
  });
  for (const seat of others) {
    const place = openTo(() => true);
    if (place < 0) return null;
    by[place] = seat;
  }
  return by;
}

/**
 * Every place's name and color as the hike goes on with them: the room's own
 * for a player who's here, the saved ones for one who isn't. Someone here
 * wearing an away player's color keeps it: the away one gets the first color
 * nobody has.
 */
export function placeLooks(
  save: Pick<SavedHike, 'players'>,
  by: Places,
  here: readonly { name: string; colorId: string }[],
): { name: string; colorId: string }[] {
  const looks = save.players.map((p, place) => {
    const seat = by[place];
    const { name, colorId } = (typeof seat === 'number' ? here[seat] : undefined) ?? p;
    return { name, colorId };
  });
  const worn = new Set(here.map((x) => x.colorId));
  // The ones with no clash keep theirs, before the others look for a free one.
  const clash = looks.filter((_, place) => {
    if (by[place] !== null) return false;
    const { colorId } = looks[place]!;
    if (worn.has(colorId)) return true;
    worn.add(colorId);
    return false;
  });
  for (const look of clash) {
    look.colorId = PLAYER_COLORS.find((c) => !worn.has(c.id))?.id ?? look.colorId;
    worn.add(look.colorId);
  }
  return looks;
}

/** How many hikers each place plays. */
export const hikersAt = (save: Pick<SavedHike, 'hikers'>, place: number): number =>
  save.hikers.filter((h) => h.place === place).length;

/**
 * CONTINUE picks this one first: the last played of those that can be picked
 * (Claude's call). Null: none can be.
 */
export function firstPick(
  saves: readonly (Pick<SavedHike, 'slot' | 'played'> & { by: Places | null })[],
): number | null {
  const [first] = saves
    .filter((s) => s.by)
    .sort((a, b) => (b.played ?? '').localeCompare(a.played ?? ''));
  return first?.slot ?? null;
}

// ---------------------------------------------------------------- off the wire

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const PHASES: readonly unknown[] = ['morning', 'afternoon', 'night'] satisfies Phase[];

function parsePlayer(v: unknown): SavedPlayer | null {
  if (!isObj(v) || typeof v.name !== 'string' || !isPlayerColorId(v.colorId)) return null;
  return {
    name: v.name,
    colorId: v.colorId,
    pass: typeof v.pass === 'string' ? v.pass : '',
    ...(v.left === true ? { left: true as const } : {}),
  };
}

function parseHiker(v: unknown, places: number): SavedHiker | null {
  if (!isObj(v) || typeof v.id !== 'string' || typeof v.name !== 'string') return null;
  if (!isCount(v.place) || v.place >= places) return null;
  return { id: v.id, name: v.name, place: v.place, ...(v.out === true ? { out: true } : {}) };
}

function parseAt(v: unknown): SavedHike['at'] {
  if (!isObj(v) || !isCount(v.n) || !isCount(v.of) || !v.n || v.n > v.of) return null;
  return { n: v.n, of: v.of, ...(v.area === true ? { area: true } : {}) };
}

/** A save and who plays its places, as a joiner reads it, or null when it isn't one. */
export function parseSave(v: unknown): (SavedHike & { by: Places | null }) | null {
  if (!isObj(v) || !isCount(v.slot) || !isLevel(v.level)) return null;
  if (!isCount(v.day) || !PHASES.includes(v.phase) || !isCount(v.caps)) return null;
  if (typeof v.biome !== 'string' || !(v.biome in BIOMES) || !isCount(v.biomes)) return null;
  if (v.length !== 'normal' && v.length !== 'full') return null;
  if (!Array.isArray(v.players) || !Array.isArray(v.hikers)) return null;
  const most = BALANCE.online.players;
  const players = v.players.slice(0, most).map(parsePlayer);
  const hikers = v.hikers.slice(0, most).map((h) => parseHiker(h, players.length));
  if (players.length < 2 || players.includes(null) || hikers.includes(null)) return null;
  const by = Array.isArray(v.by) ? (v.by as unknown[]) : null;
  const fits =
    by?.length === players.length && by.every((x) => x === null || (isCount(x) && x < most));
  return {
    slot: v.slot,
    level: v.level,
    preset: typeof v.preset === 'string' ? v.preset : null,
    day: v.day,
    phase: v.phase as Phase,
    biome: v.biome as BiomeId,
    at: parseAt(v.at),
    length: v.length,
    biomes: v.biomes,
    played: typeof v.played === 'string' ? v.played : null,
    caps: v.caps,
    players: players as SavedPlayer[],
    hikers: hikers as SavedHiker[],
    by: fits ? (by as Places) : null,
  };
}
