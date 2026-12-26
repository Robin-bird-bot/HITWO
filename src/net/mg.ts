/**
 * A minigame in an online hike (88-minigames-online.md, section 1), as the
 * host keeps it: what everyone has put in Prepare, who's READY, Line up, when
 * it starts, the results, and who has pressed CONTINUE. Players send what
 * they do (`MgOp`); the host answers everyone with the whole of it, which is
 * small (`MgFrame`), and again to a player who comes back.
 *
 * Pure: the room sends the messages (hikeRoom.ts), and the screens show it.
 * How the results come follows the game's way (`minigames/online.ts`,
 * `OnlineMode`): everyone's at once, one for all from the host's copy, or one
 * player at a time for a game whose way isn't built yet.
 *
 * What goes many times a second (places, a watched game) doesn't touch the
 * frame: see `LiveKind`.
 */
import { openMinigameCard } from '../engine/challenges/minigame';
import { challengeHikers } from '../engine/challenges/resolve';
import { ownerOf } from '../engine/coop';
import { playersHere } from '../engine/online';
import type { GameState } from '../engine/types';
import { MINIGAME_BY_ID } from '../minigames/catalog';
import { swapJobs } from '../minigames/coopGames/frame';
import { moveTo } from '../minigames/lineup';
import { modeOf, type OnlineMode } from '../minigames/online';
import type { Fill, Fills } from '../minigames/prepare';
import type { MinigameResult } from '../minigames/types';

/** A player's go: their own hikers, together. */
export interface MgTurn {
  seat: number;
  hikers: string[];
}

/** In the station, or on its cameras (at most one player: 96-online-movement-games.md, section 3.1). */
export type MgRole = 'station' | 'cameras';

export interface MgFrame {
  /** Which opened challenge it is (`mgIdOf`). */
  id: string;
  mode: OnlineMode;
  fills: Fills;
  /** Who has pressed READY in the pop-up. */
  ready: number[];
  /** Set as it starts: who plays, in order. */
  turns: MgTurn[] | null;
  /** The shared Line up's order, front first, in a game everyone's in (`one`). */
  line: string[];
  /**
   * A game that asks who does what at Line up (`MinigameInfo.roles`: Abandoned
   * Ranger Station, 96, section 3.1): each player's pick, by seat. One who
   * hasn't picked is in the station.
   */
  roles: Readonly<Record<number, MgRole>>;
  /** Whose game is up, with their Line up done: it starts once that's everyone. */
  set: number[];
  /**
   * When it starts, on this device's own clock (ms): the count-in begins on
   * every device at once. It goes over the network as "in this many ms"
   * (`goIn`), so the clocks needn't agree.
   */
  goAt: number | null;
  /** Each turn's result, once it's in; in a game everyone's in, just the one. */
  results: (MinigameResult | null)[];
  /** Turns the game's bot finished: their results came in late, or their player was gone. */
  late: number[];
  /** Who has pressed CONTINUE on the end screen. */
  seen: number[];
}

export type MgOp =
  /** A Prepare slot filled, or emptied. */
  | { k: 'fill'; slot: string; fill: Fill | null }
  | { k: 'ready'; on: boolean }
  /** A hiker of theirs, moved in the shared Line up. */
  | { k: 'place'; hiker: string; to: number }
  /** A co-op game's jobs (89, section 2): they take this place, and whoever has it takes theirs. */
  | { k: 'job'; to: number }
  /** Into the station, or on its cameras. */
  | { k: 'role'; role: MgRole }
  /** Their game is up, and their Line up is done. */
  | { k: 'set' }
  /** A turn's result. `late`: the host's bot played it. */
  | { k: 'result'; turn: number; result: MinigameResult; late?: true }
  | { k: 'seen' };

/** What the hike says of the open challenge: who's in it, and who's here. */
export interface MgHike {
  id: string;
  mode: OnlineMode;
  /** Who plays, with their hikers in the challenge's order. */
  turns: MgTurn[];
  /** Everyone whose CONTINUE it waits for. */
  here: number[];
  /** Whose link is lost right now (the host's to know): nothing waits for them to start. */
  away?: readonly number[];
}

/**
 * What goes past the frame, as often as it likes: a hiker's place (88,
 * section 2), or a pointer's on a shared puzzle (section 6), how a player's
 * hikers are doing (section 4), a watched game's state (section 5), what a
 * player did in a game everyone's in (`act`, to the host only), the host's
 * word on it (`did`), what its game comes to now and then (`check`), its whole
 * game (`world`), a device that's off or just back asking for it (`hello`),
 * and whether a player is practicing in the pop-up (`practice`; 94, section
 * 2.5). A player who watches one says so (`watchPractice`), and what's on the
 * practicing player's screen goes to them (`practiceFeed`; 97, section 4.2).
 */
export const LIVE_KINDS = [
  'pos',
  'marks',
  'watch',
  'act',
  'did',
  'check',
  'world',
  'hello',
  'practice',
  'watchPractice',
  'practiceFeed',
] as const;
export type LiveKind = (typeof LIVE_KINDS)[number];

/** The open challenge's own id: the same on every device, and new each time one opens. */
export function mgHikeOf(state: GameState | null): MgHike | null {
  const open = state?.challenge;
  if (!state?.coop || !open) return null;
  const opened = state.log.findLast(
    (e) => e.kind === 'challengeOpened' && e.tileId === open.tileId,
  );
  const turns: MgTurn[] = [];
  for (const h of challengeHikers(state, open)) {
    const seat = ownerOf(state, h.id);
    const had = turns.find((t) => t.seat === seat);
    if (had) had.hikers.push(h.id);
    else turns.push({ seat, hikers: [h.id] });
  }
  turns.sort((a, b) => a.seat - b.seat);
  const info = MINIGAME_BY_ID.get(openMinigameCard(open)?.minigame?.game ?? '');
  return {
    id: `${open.tileId}:${open.cardId}:${opened?.id ?? 0}`,
    mode: info ? modeOf(info) : 'queue',
    turns,
    here: playersHere(state),
  };
}

export const newFrame = (id: string, mode: OnlineMode = 'queue'): MgFrame => ({
  id,
  mode,
  fills: {},
  ready: [],
  turns: null,
  line: [],
  roles: {},
  set: [],
  goAt: null,
  results: [],
  late: [],
  seen: [],
});

/**
 * One player at a time (`queue`): whose turn it is now, or -1 before it
 * starts and once every result is in. When everyone plays at once, the first
 * result still to come.
 */
export const turnNow = (f: MgFrame): number =>
  f.turns ? f.results.findIndex((r) => r === null) : -1;

/** This player's turn (an index), or -1 when none of their hikers play. */
export const turnOf = (f: MgFrame, seat: number): number =>
  f.turns?.findIndex((t) => t.seat === seat) ?? -1;

/** What a player picked at Line up: the station, until they say so. */
export const roleOf = (roles: MgFrame['roles'], seat: number): MgRole => roles[seat] ?? 'station';

/** Who's on the cameras, or null with everyone in the station. */
export function camerasSeat(roles: MgFrame['roles']): number | null {
  const on = Object.entries(roles).find(([, role]) => role === 'cameras');
  return on ? Number(on[0]) : null;
}

/** Who the start still waits for: their game isn't up, or their Line up isn't done. */
export const notSet = (f: MgFrame, hike: MgHike): number[] =>
  (f.turns ?? []).map((t) => t.seat).filter((s) => !f.set.includes(s) && !hike.away?.includes(s));

/** Everyone's set, and it hasn't been told to start: the host says when. */
export const goDue = (f: MgFrame, hike: MgHike): boolean =>
  !!f.turns && f.mode !== 'queue' && f.goAt === null && !allIn(f) && notSet(f, hike).length === 0;

/** Every player's result is in: the end screen shows. */
export const allIn = (f: MgFrame): boolean => !!f.turns && f.results.every((r) => r !== null);

/** Everyone here has pressed CONTINUE. */
export const allSeen = (f: MgFrame, hike: MgHike): boolean =>
  allIn(f) && hike.here.every((p) => f.seen.includes(p));

/** What a player did, or the same frame when it doesn't count. */
export function mgStep(f: MgFrame, op: MgOp, by: number, hike: MgHike): MgFrame {
  const playing = hike.turns.some((t) => t.seat === by);
  switch (op.k) {
    case 'fill': {
      if (f.turns || !playing) return f;
      const had = f.fills[op.slot];
      const theirs = (id: string) => hike.turns.some((t) => t.seat === by && t.hikers.includes(id));
      // Each player prepares with their own hikers' things.
      if (
        op.fill ? !theirs(op.fill.hiker) || (had && !theirs(had.hiker)) : !had || !theirs(had.hiker)
      )
        return f;
      const fills: Record<string, Fill> = { ...f.fills };
      delete fills[op.slot];
      if (op.fill) fills[op.slot] = op.fill;
      // What everyone was ready for has changed.
      return { ...f, fills, ready: [] };
    }
    case 'ready': {
      if (f.turns || !playing) return f;
      const ready = f.ready.filter((p) => p !== by);
      if (op.on) ready.push(by);
      return started({ ...f, ready }, hike);
    }
    case 'place': {
      if (!f.turns || f.mode !== 'one' || f.goAt !== null) return f;
      const from = f.line.indexOf(op.hiker);
      const theirs = f.turns.some((t) => t.seat === by && t.hikers.includes(op.hiker));
      if (from < 0 || !theirs) return f;
      const line = moveTo(f.line, from, op.to);
      if (line.every((id, i) => id === f.line[i])) return f;
      // The line everyone was set for has changed.
      return { ...f, line, set: [] };
    }
    case 'job': {
      if (!f.turns || f.mode !== 'one' || f.goAt !== null) return f;
      const line = swapJobs(f.line, f.turns, by, op.to);
      if (line.every((id, i) => id === f.line[i])) return f;
      return { ...f, line, set: [] };
    }
    case 'role': {
      if (!f.turns || f.mode !== 'one' || f.goAt !== null || turnOf(f, by) < 0) return f;
      if (roleOf(f.roles, by) === op.role) return f;
      // One on the cameras at most, and someone has to go in.
      if (op.role === 'cameras' && (f.turns.length < 2 || camerasSeat(f.roles) !== null)) return f;
      return { ...f, roles: { ...f.roles, [by]: op.role }, set: [] };
    }
    case 'set':
      return f.turns && f.mode !== 'queue' && turnOf(f, by) >= 0 && !f.set.includes(by)
        ? { ...f, set: [...f.set, by] }
        : f;
    case 'result': {
      if (!f.turns || f.results[op.turn] !== null) return f;
      // A game everyone's in has one result, from the host's copy of it.
      if (by !== 0 && (f.mode === 'one' || f.turns[op.turn]?.seat !== by)) return f;
      const results = f.results.map((r, i) => (i === op.turn ? op.result : r));
      return { ...f, results, ...(op.late ? { late: [...f.late, op.turn] } : {}) };
    }
    case 'seen':
      return allIn(f) && !f.seen.includes(by) ? { ...f, seen: [...f.seen, by] } : f;
  }
}

/** Everyone who plays is READY: it starts. Also when the last one it waited for has gone. */
export function started(f: MgFrame, hike: MgHike): MgFrame {
  if (f.turns || !hike.turns.length) return f;
  if (!hike.turns.every((t) => f.ready.includes(t.seat))) return f;
  return {
    ...f,
    turns: hike.turns,
    line: hike.turns.flatMap((t) => t.hikers),
    results: f.mode === 'one' ? [null] : hike.turns.map(() => null),
  };
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const seats = (v: unknown): v is number[] =>
  Array.isArray(v) && v.every((x) => Number.isInteger(x) && x >= 0);

const isRole = (v: unknown): v is MgRole => v === 'station' || v === 'cameras';

/** An op as received, by its look only: `mgStep` says whether it counts. */
export function parseMgOp(v: unknown): MgOp | null {
  if (!isObj(v)) return null;
  switch (v.k) {
    case 'fill': {
      if (typeof v.slot !== 'string') return null;
      if (v.fill === null) return { k: 'fill', slot: v.slot, fill: null };
      if (!isObj(v.fill) || typeof v.fill.hiker !== 'string' || !isObj(v.fill.thing)) return null;
      return typeof v.fill.effect === 'string'
        ? { k: 'fill', slot: v.slot, fill: v.fill as unknown as Fill }
        : null;
    }
    case 'ready':
      return typeof v.on === 'boolean' ? { k: 'ready', on: v.on } : null;
    case 'place':
      return typeof v.hiker === 'string' && Number.isInteger(v.to)
        ? { k: 'place', hiker: v.hiker, to: v.to as number }
        : null;
    case 'job':
      return Number.isInteger(v.to) ? { k: 'job', to: v.to as number } : null;
    case 'role':
      return isRole(v.role) ? { k: 'role', role: v.role } : null;
    case 'set':
      return { k: 'set' };
    case 'result': {
      const r = v.result;
      if (!Number.isInteger(v.turn) || !isObj(r)) return null;
      if (!Array.isArray(r.safe) || !Array.isArray(r.hit)) return null;
      return {
        k: 'result',
        turn: v.turn as number,
        result: r as unknown as MinigameResult,
        ...(v.late === true ? { late: true as const } : {}),
      };
    }
    case 'seen':
      return { k: 'seen' };
    default:
      return null;
  }
}

/** The host's frame as received. */
export function parseMgFrame(v: unknown): MgFrame | null {
  if (!isObj(v) || typeof v.id !== 'string' || !isObj(v.fills)) return null;
  if (!seats(v.ready) || !seats(v.late) || !seats(v.seen) || !Array.isArray(v.results)) return null;
  if (v.turns !== null && !Array.isArray(v.turns)) return null;
  if (v.mode !== 'each' && v.mode !== 'one' && v.mode !== 'queue') return null;
  if (!seats(v.set) || !Array.isArray(v.line) || !v.line.every((x) => typeof x === 'string'))
    return null;
  if (!isObj(v.roles) || !Object.values(v.roles).every(isRole)) return null;
  return { ...(v as unknown as MgFrame), goAt: null };
}
