/**
 * Abandoned Ranger Station's demo bot: it searches the nearest piece it
 * hasn't searched; when a bear chases it, it hides in the nearest locker or
 * barrel if there's one close, and comes out once the bears have gone
 * back. With every key found, it heads for the back door.
 */
import { BALANCE } from '../../config/balance';
import { playing } from '../quick/turns';
import { cellOf, distTo } from '../station/plan';
import { exitCell, exitOpen, type CreepyState } from './logic';

const ST = BALANCE.minigames.station;
export type CreepyAction =
  | { walk: { x: number; y: number }; run?: boolean }
  | { search: number }
  | { hide: number }
  | 'unhide';

export function creepyBot(s: CreepyState, mem: Record<string, unknown>): CreepyAction | null {
  if (s.over || !playing(s.turns) || s.stage !== 'search' || s.searching) return null;
  const chased = s.bears.some((b) => b.mode === 'chase');
  if (s.hidden !== null)
    return !chased && s.bears.every((b) => b.mode === 'patrol') ? 'unhide' : null;
  const spots = s.plan.furniture.filter((f) => f.kind === 'locker' || f.kind === 'barrel');
  if (chased) {
    const spot = spots.sort((a, b) => distTo(a, s.pos) - distTo(b, s.pos))[0];
    if (spot && distTo(spot, s.pos) <= ST.reachCells) return { hide: spot.id };
    if (spot && distTo(spot, s.pos) < 6 && mem.fleeing !== spot.id) {
      mem.fleeing = spot.id;
      return { walk: { x: spot.x, y: spot.y }, run: true };
    }
    return null;
  }
  mem.fleeing = undefined;
  // Every key found: out the back door.
  const exit = exitCell(s);
  if (exit && exitOpen(s)) {
    const end = s.path.at(-1);
    const here = cellOf(s.pos);
    if (end && end.x === exit.x && end.y === exit.y) return null;
    if (here.x === exit.x && here.y === exit.y) return null;
    return { walk: { x: exit.x, y: exit.y } };
  }
  const left = s.plan.furniture.filter(
    (f) => !s.searched.includes(f.id) && f.kind !== 'locker' && f.kind !== 'barrel',
  );
  const near = left.sort((a, b) => distTo(a, s.pos) - distTo(b, s.pos))[0];
  if (!near) return null;
  if (distTo(near, s.pos) <= ST.reachCells) return { search: near.id };
  return s.path.length ? null : { walk: { x: near.x, y: near.y } };
}
