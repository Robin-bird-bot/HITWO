/**
 * Bountiful Ranger Station's demo bot: walks to the nearest piece it hasn't
 * searched and searches it (it pays rangers and ghosts no mind). Next to a
 * piece, it gives it a moment in the light first, and leaves alone any
 * haunted piece it has seen shake (53, section 10).
 */
import { BALANCE } from '../../config/balance';
import { playing } from '../quick/turns';
import { distTo } from '../station/plan';
import type { AbandonedState } from './logic';

const ST = BALANCE.minigames.station;
const AS = BALANCE.minigames.abandonedStation;
export type StationAction = { walk: { x: number; y: number } } | { search: number };

/** How much longer than a haunted piece needs to shake the bot waits next to a piece (seconds). */
const WAIT_MORE = 0.1;

export function abandonedBot(
  s: AbandonedState,
  mem: Record<string, unknown> = {},
): StationAction | null {
  if (s.over || !playing(s.turns) || s.searching) return null;
  const left = s.plan.furniture.filter(
    (f) => !s.searched.includes(f.id) && !s.spotted.includes(f.id),
  );
  if (!left.length) return null;
  const near = left.sort((a, b) => distTo(a, s.pos) - distTo(b, s.pos))[0]!;
  if (distTo(near, s.pos) <= ST.reachCells) {
    // Next to it: wait long enough to see whether it shakes.
    const key = `${s.turns.at}:${near.id}`;
    if (mem.near !== key) {
      mem.near = key;
      mem.since = s.turnTime;
    }
    return s.turnTime - (mem.since as number) >= AS.haunt.revealSec + WAIT_MORE
      ? { search: near.id }
      : null;
  }
  return s.path.length ? null : { walk: { x: near.x, y: near.y } };
}
