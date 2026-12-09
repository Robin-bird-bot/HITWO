/**
 * Hearing the bears (57-minigame-changes.md, section 1.1): how loud a bear's
 * step is, and from which side.
 *
 * - **Louder the closer it is,** along the shortest way through the station
 *   (`pathTo`), never through a wall: full at `fullCells` or nearer, fading
 *   by the square to nothing at `silentCells`. So a bear behind a wall but
 *   far around sounds far.
 * - **From its side:** panned by where it is across from the hiker.
 * - **A bear in another area** (Tiers IV–V) is heard through the door that
 *   leads toward it (from that door's side), at `otherArea` of the loudness
 *   and a lower pitch (muffled). The way to it goes through the doors.
 * - **The wanderer following** the hiker through a door is heard on the
 *   other side of the door it'll come in by, coming closer at its walk,
 *   for the seconds it takes to come in.
 *
 * Pure.
 */
import { BALANCE } from '../../config/balance';
import { cellOf, pathTo } from '../station/plan';
import { areaOf, doorToward } from './areas';
import type { CreepyState } from './logic';

const CS = BALANCE.minigames.creepyStation;
const S = CS.steps;

type Pt = { x: number; y: number };

/** What a hearing needs to know. */
export type Earshot = Pick<
  CreepyState,
  'plan' | 'solid' | 'areas' | 'doors' | 'pos' | 'bears' | 'follow' | 'turnTime' | 'tier'
>;

/** A step as the hiker hears it: its loudness (0–1), pan (−1 to 1), pitch, and where it comes from. */
export interface Heard {
  volume: number;
  pan: number;
  rate: number;
  /** Where it seems to come from (cells): the bear, or the door it's heard through. */
  from: Pt;
  muffled: boolean;
}

/** Loudness by the cells along the way: full up to `fullCells`, by the square to none at `silentCells`. */
export function loudness(cells: number): number {
  if (cells <= S.fullCells) return 1;
  if (cells >= S.silentCells) return 0;
  const k = (S.silentCells - cells) / (S.silentCells - S.fullCells);
  return k * k;
}

/** Left (−1) to right (1): by how far across from the hiker it is. */
export const panFor = (from: Pt, hiker: Pt): number =>
  Math.max(-1, Math.min(1, (from.x - hiker.x) / S.panCells)) * S.panMost;

/**
 * The shortest way (cells) from one spot to another through the station,
 * through the doors between areas when they're in different areas. Null when
 * there's no way.
 */
export function wayLength(s: Earshot, from: Pt, to: Pt): number | null {
  const goal = areaOf(s, to);
  let here = cellOf(from);
  let area = areaOf(s, from);
  let cells = 0;
  for (let k = 0; k < s.areas && area !== goal; k++) {
    const door = doorToward(s, area, goal);
    if (!door) return null;
    const p = pathTo(s.plan, s.solid, here, door.inside);
    if (!p) return null;
    const other = s.doors[door.to]!;
    // In the doorway and out the other side.
    cells += p.length + 2;
    here = other.inside;
    area = other.area;
  }
  if (area !== goal) return null;
  const p = pathTo(s.plan, s.solid, here, cellOf(to));
  return p ? cells + p.length : null;
}

const doorMiddle = (d: { x: number; y: number }): Pt => ({ x: d.x + 0.5, y: d.y + 0.5 });

/** How the hiker hears a step of this bear (its index), or null when it's too far to hear. */
export function hearStep(s: Earshot, bear: number): Heard | null {
  const b = s.bears[bear];
  if (!b) return null;
  const here = areaOf(s, s.pos);
  let cells: number | null;
  let from: Pt;
  let muffled: boolean;
  if (s.follow && b.wanders) {
    // Coming through the door behind the hiker: on its other side, a little closer each step.
    const door = s.doors[s.follow.door];
    if (!door) return null;
    const p = pathTo(s.plan, s.solid, cellOf(s.pos), door.inside);
    if (!p) return null;
    const left = Math.max(0, s.follow.at - s.turnTime);
    cells = p.length + 1 + left * CS.tiers[s.tier].walk;
    from = doorMiddle(door);
    muffled = true;
  } else {
    cells = wayLength(s, s.pos, b.pos);
    const there = areaOf(s, b.pos);
    muffled = there !== here;
    const door = muffled ? doorToward(s, here, there) : null;
    from = door ? doorMiddle(door) : b.pos;
  }
  if (cells === null) return null;
  const volume = loudness(cells) * (muffled ? S.otherArea : 1);
  if (volume <= 0) return null;
  return {
    volume,
    pan: panFor(from, s.pos),
    rate: S.rate * (muffled ? S.otherRate : 1),
    from,
    muffled,
  };
}
