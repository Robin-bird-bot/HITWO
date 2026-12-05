/** Campfire Sing-Along's demo bot: strums each note a little early or late, missing now and then. */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import type { SingAlongState } from './logic';

export function singAlongBot(
  s: SingAlongState,
  mem: Record<string, unknown>,
  rng: RngState,
): number | null {
  if (s.over || !playing(s.turns) || s.done) return null;
  const plan = (mem.plan as Record<number, number> | undefined) ?? {};
  mem.plan = plan;
  for (let k = 0; k < s.notes.length; k++) {
    const n = s.notes[k]!;
    if (n.judged) continue;
    const key = s.turns.at * 1000 + k;
    if (!(key in plan)) plan[key] = nextFloat(rng) < 0.08 ? 99 : (nextFloat(rng) - 0.5) * 0.12;
    if (s.verse >= n.t + plan[key]!) {
      plan[key] = 99;
      return n.lane;
    }
  }
  return null;
}
