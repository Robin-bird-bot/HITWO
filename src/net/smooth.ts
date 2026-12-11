/**
 * The other player's hiker, smoothed (61-play-together-test.md, section 8):
 * keep their last few places with the time each arrived on this computer's
 * clock (so no clock sync is needed), and draw them a little behind,
 * sliding between the two around that time. With nothing new, hold the last
 * place; a place older than one already kept (a lower `seq`) is dropped.
 * Pure: times are given.
 */
import { BALANCE } from '../config/balance';

const T = BALANCE.together;

export interface Place {
  x: number;
  y: number;
  moving: boolean;
}

interface Sample extends Place {
  seq: number;
  /** When it arrived (ms, this computer's clock). */
  at: number;
}

export interface Smooth {
  samples: readonly Sample[];
}

export const emptySmooth = (): Smooth => ({ samples: [] });

/** A place that arrived at `at` (ms). One older than the newest kept is dropped. */
export function addPlace(
  s: Smooth,
  msg: Place & { seq: number },
  at: number,
  keep: number = T.smoothKeep,
): Smooth {
  const last = s.samples.at(-1);
  if (last && msg.seq <= last.seq) return s;
  const sample: Sample = { seq: msg.seq, x: msg.x, y: msg.y, moving: msg.moving, at };
  return { samples: [...s.samples, sample].slice(-keep) };
}

/** Where to draw them at `now` (ms): `behind` ms back, between the two places around then. */
export function placeAt(s: Smooth, now: number, behind: number = T.smoothBehindMs): Place | null {
  const list = s.samples;
  const first = list[0];
  const last = list.at(-1);
  if (!first || !last) return null;
  const when = now - behind;
  const still = ({ x, y, moving }: Sample): Place => ({ x, y, moving });
  if (when >= last.at) return still(last);
  if (when <= first.at) return still(first);
  for (let i = 1; i < list.length; i++) {
    const b = list[i]!;
    if (b.at < when) continue;
    const a = list[i - 1]!;
    const span = b.at - a.at;
    const k = span > 0 ? (when - a.at) / span : 1;
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, moving: b.moving };
  }
  return still(last);
}
