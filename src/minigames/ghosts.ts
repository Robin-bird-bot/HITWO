/**
 * One map, the others see-through (96-online-movement-games.md, section 1).
 * In Falling Rocks, Rope Swing, Trails, Pile Dive, Coastal Cliff and Firefly
 * Catch every player has the same map on their own device, and sees where the
 * others' hikers are. Nothing touches: a ghost is only drawn.
 *
 * Each game's `ghost.ts` says where its hiker is (`ghostOf`), or null between
 * turns and once it's over. This is what goes between the devices. Pure.
 */
import { hashText, seedRng } from '../engine/rng';
import type { RngState } from '../engine/types';

/** Another player's hiker, in the game's own units, and how they're drawn. */
export interface Ghost {
  /** The hiker who's up. */
  id: string;
  x: number;
  y: number;
  /** Walking. */
  moving?: true;
  /** Facing left. */
  left?: true;
  /** An arm (or both) up. */
  up?: true;
  /** Turned this far (degrees). */
  tilt?: number;
  /** On this rope, this far along it (0 at the branch, 1 at the knot). */
  rope?: number;
  along?: number;
}

/** As it's sent: counted up, or nobody's playing now. */
export type GhostMsg = (Ghost & { seq: number }) | { off: true; seq: number };

const num = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e5;

/** A ghost as another device sent it, or null if it isn't one. */
export function parseGhost(v: unknown): GhostMsg | null {
  if (typeof v !== 'object' || v === null) return null;
  const { seq, off, id, x, y, moving, left, up, tilt, rope, along } = v as Record<string, unknown>;
  if (typeof seq !== 'number' || !Number.isFinite(seq)) return null;
  if (off === true) return { off: true, seq };
  if (typeof id !== 'string' || !num(x) || !num(y)) return null;
  return {
    seq,
    id,
    x,
    y,
    ...(moving === true ? { moving: true as const } : {}),
    ...(left === true ? { left: true as const } : {}),
    ...(up === true ? { up: true as const } : {}),
    ...(num(tilt) ? { tilt } : {}),
    ...(num(rope) && num(along) ? { rope, along } : {}),
  };
}

/**
 * One map (`oneMap`: its seed): a turn's own dice, so each player's first
 * hiker gets the same as everyone's first, however the turns before it went.
 */
export const turnRng = (oneMap: number, turn: number, what = ''): RngState =>
  seedRng(hashText(`${oneMap}|turn|${turn}|${what}`));
