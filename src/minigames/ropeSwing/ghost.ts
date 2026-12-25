/**
 * Rope Swing: where this player's swinger is (96, section 1), and the rope
 * they're on, so they stay in its hands on a device whose clock is a moment off.
 */
import type { Ghost } from '../ghosts';
import { current, playing } from '../quick/turns';
import { ropePoint, type RopeSwingState } from './logic';

export function ghostOf(s: RopeSwingState): Ghost | null {
  const id = current(s.turns);
  if (!id || s.over || !playing(s.turns)) return null;
  const on = s.stage === 'hang' || s.stage === 'slide' || s.stage === 'slip';
  return {
    id,
    x: s.x,
    y: s.y,
    ...(s.stage !== 'ledge' && s.stage !== 'landed' ? { up: true as const } : {}),
    ...(on ? { rope: s.rope, along: s.stage === 'hang' ? 1 : s.grabT } : {}),
  };
}

/** Where a ghost's hands are here: on this device's rope, or where they were. */
export function ghostHands(
  s: Pick<RopeSwingState, 'ropes' | 'time'>,
  g: Ghost,
): { x: number; y: number } {
  const r = g.rope === undefined ? undefined : s.ropes[g.rope];
  return r ? ropePoint(r, s.time, g.along ?? 1) : { x: g.x, y: g.y };
}
