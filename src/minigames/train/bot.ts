/**
 * Train!'s demo bot (docs/design/20-challenge-popup.md, section 7; 53,
 * section 12): off a track with a train warned or passing first; otherwise
 * it runs for the nearest gear on a safe track, hopping toward its track
 * when the next one over is safe. Now and then it waits a moment too long.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { fromSprite, spriteTrack, type TrainState } from './logic';

const T = BALANCE.minigames.train;

export type TrainAction = { hop: -1 | 1 } | { run: -1 | 0 | 1 };

export function trainBot(
  s: TrainState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): TrainAction | null {
  if (s.over) return null;
  const busy = (track: number) =>
    s.trains.some((t) => t.track === track && s.time >= t.warnAt - 0.2 && s.time < t.leaveAt + 0.1);
  const here = spriteTrack(s);
  const next = (mem.next as number | undefined) ?? 0;
  const thinking = time < next;

  // Off a busy track first.
  if (busy(here)) {
    if (s.hop || thinking) return null;
    mem.next = time + 0.15 + (nextFloat(rng) < 0.15 ? 0.5 : 0);
    for (let k = 1; k < s.tracks; k++) {
      for (const dir of [-1, 1] as const) {
        const t = here + dir * k;
        if (t >= 0 && t < s.tracks && !busy(t)) return { hop: dir };
      }
    }
    return null;
  }

  // The nearest gear on a safe track.
  const target = s.gear
    .filter((g) => !busy(g.track))
    .sort((a, b) => fromSprite(s, a.track, a.x) - fromSprite(s, b.track, b.x))[0];
  if (!target) return s.run ? { run: 0 } : null;
  if (target.track !== here && !s.hop && !thinking) {
    const dir = target.track < here ? -1 : 1;
    if (!busy(here + dir)) {
      mem.next = time + 0.15;
      return { hop: dir };
    }
  }
  const dx = target.x - s.x;
  const want = Math.abs(dx) < T.grabReach / 2 ? 0 : dx < 0 ? -1 : 1;
  return want === s.run ? null : { run: want };
}
