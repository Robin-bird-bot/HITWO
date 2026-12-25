/**
 * The way back into an online hike (87-online-co-op.md, section 7): a joiner
 * keeps no save of it, only the room's code, for [24] hours. By pass, so
 * JOIN fills in the code of the hike that pass was in (the host knows them
 * by their pass, and gives them their own hikers back).
 */
import { BALANCE } from '../config/balance';
import { readRoomCode, type RoomCode } from '../net/roomCode';
import type { StorageLike } from './autosave';

export const REJOIN_KEY = 'hitwo.rejoin';
const KEEP_MS = BALANCE.online.rejoinHours * 3_600_000;

type Kept = Record<string, { code: string; at: number }>;

function read(storage: StorageLike | undefined, now: number): Kept {
  const kept: Kept = {};
  try {
    const raw: unknown = JSON.parse(storage?.getItem(REJOIN_KEY) ?? 'null');
    if (typeof raw !== 'object' || raw === null) return kept;
    for (const [pass, v] of Object.entries(raw as Record<string, unknown>)) {
      const { code, at } = (v ?? {}) as { code?: unknown; at?: unknown };
      if (typeof code !== 'string' || typeof at !== 'number') continue;
      if (at <= now && now - at < KEEP_MS) kept[pass] = { code, at };
    }
  } catch {
    // Not ours, or blocked: no way back kept.
  }
  return kept;
}

function write(storage: StorageLike | undefined, kept: Kept): void {
  try {
    if (Object.keys(kept).length) storage?.setItem(REJOIN_KEY, JSON.stringify(kept));
    else storage?.removeItem(REJOIN_KEY);
  } catch {
    // Storage full or blocked: they can still type the code.
  }
}

/** The room this pass was in, or null. */
export function keptRoom(
  storage: StorageLike | undefined,
  passId: string,
  now: number,
): RoomCode | null {
  const kept = read(storage, now)[passId];
  return kept ? readRoomCode(kept.code) : null;
}

/** This pass is in this room now. */
export function keepRoom(
  storage: StorageLike | undefined,
  passId: string,
  code: string,
  now: number,
): void {
  write(storage, { ...read(storage, now), [passId]: { code, at: now } });
}

/** The hike ended, or they left it for good. */
export function forgetRoom(storage: StorageLike | undefined, passId: string, now: number): void {
  const kept = read(storage, now);
  delete kept[passId];
  write(storage, kept);
}
