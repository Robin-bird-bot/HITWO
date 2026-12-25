/** Falling Rocks: where this player's walker is on the trail (96, section 1). */
import type { Ghost } from '../ghosts';
import { playing } from '../quick/turns';
import { walker, type FallingRocksState } from './logic';

export function ghostOf(s: FallingRocksState): Ghost | null {
  const id = walker(s);
  if (!id || s.over || !playing(s.turns)) return null;
  return {
    id,
    x: s.x,
    y: 0,
    ...(s.dir !== 0 ? { moving: true as const } : {}),
    ...(s.dir < 0 ? { left: true as const } : {}),
  };
}
