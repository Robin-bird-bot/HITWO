/** Pile Dive and Cliff Dive: where this player's jumper is in the shaft, and how (96, section 1). */
import type { Ghost } from '../ghosts';
import { current, playing } from '../quick/turns';
import type { PileJumpState } from './logic';

/** Units a jumper sinks into the pile (or the water) as they land in it. */
export const SINK = 10;
/** Under the water this long after a dive (s). */
export const UNDER_SEC = 0.25;

/** How the jumper lies once landed (degrees): on their side, or 0. */
export const lieOf = (s: Pick<PileJumpState, 'stage' | 'outcome'>): number =>
  s.stage !== 'landed' || s.outcome === 'made' ? 0 : s.outcome === 'out' ? -90 : 90;

export function ghostOf(s: PileJumpState): Ghost | null {
  const id = current(s.turns);
  if (!id || s.over || !playing(s.turns)) return null;
  const made = s.stage === 'landed' && s.outcome === 'made';
  if (made && s.skin === 'cliffDive' && s.stageTime > UNDER_SEC) return null;
  const tilt = lieOf(s);
  return {
    id,
    x: s.x,
    y: s.y + (made ? SINK : 0),
    ...(s.stage !== 'ready' ? { up: true as const } : {}),
    ...(tilt ? { tilt } : {}),
  };
}
