/** Bountiful Ranger Station's demo bot: walks to the nearest piece it hasn't searched and searches it (it pays rangers and ghosts no mind). */
import { playing } from '../quick/turns';
import { distTo } from '../station/plan';
import type { AbandonedState } from './logic';
import { BALANCE } from '../../config/balance';

const ST = BALANCE.minigames.station;
export type StationAction = { walk: { x: number; y: number } } | { search: number };

export function abandonedBot(s: AbandonedState): StationAction | null {
  if (s.over || !playing(s.turns) || s.searching) return null;
  const left = s.plan.furniture.filter((f) => !s.searched.includes(f.id));
  if (!left.length) return null;
  const near = left.sort((a, b) => distTo(a, s.pos) - distTo(b, s.pos))[0]!;
  if (distTo(near, s.pos) <= ST.reachCells) return { search: near.id };
  return s.path.length ? null : { walk: { x: near.x, y: near.y } };
}
