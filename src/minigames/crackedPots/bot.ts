/**
 * Cracked Pots' demo bot (24-challenges-reset.md, section 7): every so often
 * it picks up the shard that fits the most open edge (next to shards
 * already in, or on the pot's rim) and drops it in its spot. Now and then
 * it tries the wrong spot first, and the shard goes back to the blanket.
 *
 * Online it plays for one player (`crackedPotsSeatBot`): it holds the shard
 * a moment on the way, and leaves alone what's in anyone else's hand.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { heldByOther } from '../hands';
import { handOf, type CrackedPotsAct, type CrackedPotsState, type Point } from './logic';

const HOLD_SEC = BALANCE.online.minigames.botHoldSec;
const C = BALANCE.minigames.crackedPots;

export interface CrackedDrop {
  id: number;
  at: Point;
}

export function crackedPotsBot(
  s: CrackedPotsState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): CrackedDrop | null {
  if (s.over || s.phase !== 'play') return null;
  if (time < ((mem.next as number | undefined) ?? C.bot.everySec)) return null;
  mem.next = time + C.bot.everySec * (0.8 + nextFloat(rng) * 0.4);
  const placed = new Set(s.shards.filter((x) => x.placed).map((x) => x.id));
  const loose = s.shards.filter((x) => !x.placed);
  if (!loose.length) return null;
  const score = (id: number) => {
    const x = s.shards.find((y) => y.id === id)!;
    return x.touches.filter((t) => placed.has(t)).length * 2 + (x.rim ? 1 : 0);
  };
  const best = [...loose].sort((a, b) => score(b.id) - score(a.id) || a.id - b.id)[0]!;
  // Sometimes the wrong spot first (once per shard).
  const tried = (mem.tried as number[] | undefined) ?? [];
  if (!tried.includes(best.id) && nextFloat(rng) < C.bot.wrongChance) {
    mem.tried = [...tried, best.id];
    return { id: best.id, at: { x: best.home.x + C.bot.wrongBy, y: best.home.y - C.bot.wrongBy } };
  }
  return { id: best.id, at: best.home };
}

/** The bot for a player who's gone, in an online hike (88-minigames-online.md, section 1). */
export function crackedPotsSeatBot(
  s: CrackedPotsState,
  seat: number,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): CrackedPotsAct | null {
  if (!s.online) return null;
  const hand = handOf(s, seat);
  const to = mem.to as (CrackedDrop & { due: number }) | undefined;
  if (hand) {
    // What its player was holding when they left goes back.
    if (to?.id !== hand.id) return { k: 'drop', id: hand.id, at: hand.at };
    return time < to.due ? null : { k: 'drop', id: to.id, at: to.at };
  }
  const free = s.shards.filter((x) => !heldByOther(s.online!.hands, x.id, seat));
  const next = crackedPotsBot({ ...s, shards: free }, mem, rng, time);
  if (!next) return null;
  mem.to = { ...next, due: time + HOLD_SEC };
  return { k: 'grab', id: next.id, at: s.shards.find((x) => x.id === next.id)!.at };
}
