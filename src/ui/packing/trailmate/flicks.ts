/**
 * Simple reels' timing (67-simple-reels.md, section 3): while a reel spins,
 * one cell on the payline flicks through the spin's symbols. Each flick lasts
 * [60] ms at first, slowing to [160] ms at the end: 60 + 100 × t², t being the
 * share of the spin gone. The director still decides the spin's length, so
 * the reel lands (and its sounds play) at the same moment as the strip.
 */
import { BALANCE } from '../../../config/balance';

const F = BALANCE.packing.simpleReels.flickMs;

/** How long a flick that starts `at` ms into a spin of `ms` lasts. */
export function flickMs(at: number, ms: number): number {
  const t = ms > 0 ? Math.min(1, Math.max(0, at / ms)) : 1;
  return F.start + (F.end - F.start) * t * t;
}

/** When each flick of a spin of `ms` starts (ms from the spin's start); the first at 0. */
export function flickTimes(ms: number): number[] {
  const times = [0];
  for (let at = flickMs(0, ms); at < ms; at += flickMs(at, ms)) times.push(at);
  return times;
}

/**
 * Which of the spin's symbols flick `k` of `count` shows. The strip passes
 * its list from the end to the start (the result is first, `list[0]`), so the
 * flicks go the same way and end on the one just before the result, which
 * shows when the reel lands. A list too short for every flick goes round again.
 */
export function flickIndex(k: number, count: number, length: number): number {
  if (length <= 1) return 0;
  const loop = length - 1;
  return 1 + ((((count - 1 - k) % loop) + loop) % loop);
}

/**
 * Runs a spin's flicks on timers: `show(k)` at each flick after the first
 * (flick 0 shows from the start). Each step is timed from the spin's start,
 * so a late timer doesn't push the rest back. Returns a stop.
 */
export function runFlicks(ms: number, show: (k: number) => void): () => void {
  const times = flickTimes(ms);
  const start = Date.now();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let shown = 0;
  const next = () => {
    const now = Date.now() - start;
    let k = shown;
    while (k + 1 < times.length && (times[k + 1] ?? Infinity) <= now) k++;
    if (k !== shown) {
      shown = k;
      show(k);
    }
    const after = times[k + 1];
    if (after !== undefined) timer = setTimeout(next, Math.max(0, after - now));
  };
  if (times.length > 1) timer = setTimeout(next, times[1]);
  return () => clearTimeout(timer);
}
