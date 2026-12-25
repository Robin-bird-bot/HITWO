/** Trails: how far along the trail this player's runner is (`y`), and where across it (96, section 1). */
import type { Ghost } from '../ghosts';
import type { TrailsState } from './logic';

export const ghostOf = (s: TrailsState): Ghost | null =>
  s.over || s.phase !== 'run' || !s.runner ? null : { id: s.runner, x: s.x, y: s.d };
