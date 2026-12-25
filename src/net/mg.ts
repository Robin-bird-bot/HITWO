/**
 * A minigame in an online hike (88-minigames-online.md, section 1), as the
 * host keeps it: what everyone has put in Prepare, who's READY, whose turn it
 * is, each player's results, and who has pressed CONTINUE. Players send what
 * they do (`MgOp`); the host answers everyone with the whole of it, which is
 * small (`MgFrame`), and again to a player who comes back.
 *
 * Pure: the room sends the messages (hikeRoom.ts), and the screens show it.
 * Until a game has its own way of playing online, it's one player at a time
 * (section 5): each plays their own hikers, in the lobby's order.
 */
import { challengeHikers } from '../engine/challenges/resolve';
import { ownerOf } from '../engine/coop';
import { playersHere } from '../engine/online';
import type { GameState } from '../engine/types';
import type { Fill, Fills } from '../minigames/prepare';
import type { MinigameResult } from '../minigames/types';

/** A player's go: their own hikers, together. */
export interface MgTurn {
  seat: number;
  hikers: string[];
}

export interface MgFrame {
  /** Which opened challenge it is (`mgIdOf`). */
  id: string;
  fills: Fills;
  /** Who has pressed READY in the pop-up. */
  ready: number[];
  /** Set as it starts: who plays, in order. */
  turns: MgTurn[] | null;
  /** Each turn's result, once it's in. */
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
  /** A turn's result. `late`: the host's bot played it. */
  | { k: 'result'; turn: number; result: MinigameResult; late?: true }
  | { k: 'seen' };

/** What the hike says of the open challenge: who's in it, and who's here. */
export interface MgHike {
  id: string;
  /** Who plays, with their hikers in the challenge's order. */
  turns: MgTurn[];
  /** Everyone whose CONTINUE it waits for. */
  here: number[];
}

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
  return {
    id: `${open.tileId}:${open.cardId}:${opened?.id ?? 0}`,
    turns,
    here: playersHere(state),
  };
}

export const newFrame = (id: string): MgFrame => ({
  id,
  fills: {},
  ready: [],
  turns: null,
  results: [],
  late: [],
  seen: [],
});

/** Whose turn it is now, or -1 before it starts and once every result is in. */
export const turnNow = (f: MgFrame): number =>
  f.turns ? f.results.findIndex((r) => r === null) : -1;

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
    case 'result': {
      const turn = f.turns?.[op.turn];
      if (!turn || f.results[op.turn] || (turn.seat !== by && by !== 0)) return f;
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
  return { ...f, turns: hike.turns, results: hike.turns.map(() => null) };
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const seats = (v: unknown): v is number[] =>
  Array.isArray(v) && v.every((x) => Number.isInteger(x) && x >= 0);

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
  return v as unknown as MgFrame;
}
