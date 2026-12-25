/**
 * Whose game the host's bot finishes (88-minigames-online.md, section 1):
 * a player who's gone, or, in a game with one clock for everyone, one whose
 * result still hasn't come [10] s after the first did. Pure.
 */
import { BALANCE } from '../../../config/balance';
import type { MgFrame } from '../../../net/mg';

const WAIT_MS = BALANCE.online.minigames.lateSec * 1000;

export interface LateClock {
  /** When each seat that's gone went (ms). */
  goneAt: Readonly<Record<number, number>>;
  /** When the first result was in, in a game with one clock (else null). */
  firstAt: number | null;
}

/** The seats gone long enough that nobody waits for them. */
export const goneSeats = (clock: LateClock, now: number): number[] =>
  Object.entries(clock.goneAt).flatMap(([seat, at]) => (now - at >= WAIT_MS ? [Number(seat)] : []));

/** `each`: the turn (its index) the bot plays now, or -1. */
export function lateTurn(f: MgFrame, clock: LateClock, now: number): number {
  if (!f.turns) return -1;
  const all = clock.firstAt !== null && now - clock.firstAt >= WAIT_MS;
  const gone = goneSeats(clock, now);
  // The host's own is never the bot's.
  return f.turns.findIndex(
    (t, i) => t.seat !== 0 && f.results[i] === null && (all || gone.includes(t.seat)),
  );
}
