/**
 * Dodge with several players, each on their own device
 * (88-minigames-online.md, section 2). Everyone's sprite is in the box at
 * once; each device runs its own, with its own hearts and hits, and draws the
 * others where they say they are.
 *
 * - **The same world everywhere:** each device also runs a copy of the game
 *   with nobody in it (`world`): the same steps from the same seed, so it
 *   picks the same attacks at the same moments on every device. The game
 *   takes the box, the weather and the attacks from it, and gives each
 *   attack its own randomness from the seed.
 * - **An attack that aims** goes for one player, picked from the seed (the
 *   next one if they're out), where this device has them.
 * - **Out:** a player with no hikers left has no sprite, and watches until
 *   the clock runs out or everyone is out.
 *
 * Pure: the steps are in logic.ts.
 */
import { pickSeat } from '../online';
import type { DodgeState, OtherSprite } from './types';
import type { Point } from './shapes';

/** The hiker in the copy with nobody in it. */
const NOBODY = 'nobody';

/** A new game with several players in it: `seats` is everyone's, `me` this device's. */
export function playTogether(
  s: DodgeState,
  { seed, me, seats }: { seed: number; me: number; seats: readonly number[] },
): DodgeState {
  const { coop: _coop, fireWalls: _walls, hot: _hot, ...rest } = s;
  void _coop;
  void _walls;
  void _hot;
  const world: DodgeState = {
    ...rest,
    order: [NOBODY],
    active: NOBODY,
    lives: { [NOBODY]: 1 },
    startLives: { [NOBODY]: 1 },
    hits: { [NOBODY]: 0 },
    // Nothing hits it.
    safeFor: Infinity,
    over: false,
    roundSeed: seed,
  };
  const { coop, ...own } = s;
  void coop;
  return {
    ...own,
    roundSeed: seed,
    together: {
      seed,
      me,
      seats: [...seats],
      others: seats
        .filter((seat) => seat !== me)
        .map((seat) => ({ seat, pos: { ...s.pos }, out: false })),
      world,
      sunTaken: [],
      ...(s.order.length === 0 ? { out: true as const } : {}),
    },
  };
}

/** Where the others are now. */
export const withOthers = (s: DodgeState, others: readonly OtherSprite[]): DodgeState =>
  s.together ? { ...s, together: { ...s.together, others } } : s;

/** Where an attack (round `no`) aims: the sprite of the player it's after. */
export function aimAt(s: DodgeState, no: number): Point {
  const t = s.together;
  if (!t) return s.pos;
  const n = t.seats.length;
  const from = pickSeat(t.seed, no, n);
  for (let k = 0; k < n; k++) {
    const seat = t.seats[(from + k) % n]!;
    if (seat === t.me) {
      if (!t.out) return s.pos;
      continue;
    }
    const other = t.others.find((o) => o.seat === seat);
    if (other && !other.out) return other.pos;
  }
  return s.pos;
}

/** Whether nobody in the box has a hiker left. */
export const allOut = (s: DodgeState): boolean =>
  !!s.together?.out && s.together.others.every((o) => o.out);

/** A player's sprite, as their device sends it (88, section 2). */
export interface DodgePlace {
  /** The hiker playing now. */
  h: string;
  x: number;
  y: number;
  moving: boolean;
  /** Counts up; an older one is dropped. */
  seq: number;
  /** Safe for a moment after a hit. */
  safe?: true;
  /** Nobody of theirs is left. */
  out?: true;
}

/** What this device says about its sprite. */
export const placeOf = (s: DodgeState, seq: number): DodgePlace => ({
  h: s.active,
  x: Math.round(s.pos.x * 10) / 10,
  y: Math.round(s.pos.y * 10) / 10,
  moving: Math.hypot(s.vel.x, s.vel.y) > 1,
  seq,
  ...(s.safeFor > 0 ? { safe: true as const } : {}),
  ...(s.together?.out ? { out: true as const } : {}),
});

/** A place as another device sent it, or null if it isn't one. */
export function parseDodgePlace(v: unknown): DodgePlace | null {
  if (typeof v !== 'object' || v === null) return null;
  const { h, x, y, moving, seq, safe, out } = v as Record<string, unknown>;
  if (typeof h !== 'string' || typeof moving !== 'boolean') return null;
  if (typeof x !== 'number' || typeof y !== 'number' || typeof seq !== 'number') return null;
  if (![x, y, seq].every(Number.isFinite)) return null;
  return {
    h,
    x,
    y,
    moving,
    seq,
    ...(safe === true ? { safe: true as const } : {}),
    ...(out === true ? { out: true as const } : {}),
  };
}
