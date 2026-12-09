/**
 * Abandoned Ranger Station's areas (55-medium-fixes-caps-and-the-shop.md,
 * section 2.1): each one screen across, side by side in one plan, joined by
 * doors and stairs. Pure.
 */
import { BALANCE } from '../../config/balance';
import type { AreaDoor, CreepyState } from './logic';

const ST = BALANCE.minigames.station;

type Pt = { x: number; y: number };

/** The area a column is in (each area is one screen across). */
export const areaAtX = (x: number) => Math.floor(x / ST.cols);

/** The area a position is in. */
export const areaOf = (s: Pick<CreepyState, 'areas'>, pos: Pt): number =>
  Math.min(s.areas - 1, Math.max(0, areaAtX(pos.x)));

/** The door out of an area that leads toward another area. */
export function doorToward(
  s: Pick<CreepyState, 'doors'>,
  from: number,
  to: number,
): AreaDoor | null {
  if (from === to) return null;
  const next = from + Math.sign(to - from);
  return s.doors.find((d) => d.area === from && s.doors[d.to]!.area === next) ?? null;
}
