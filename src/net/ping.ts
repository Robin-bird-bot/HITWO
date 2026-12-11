/**
 * Round trips (61-play-together-test.md, section 4): each side pings every
 * second; the chip shows the average of the last few in ms and signal bars.
 * Pure.
 */
import { BALANCE } from '../config/balance';

const T = BALANCE.together;

/** The round trips kept, with a new one (ms): the last `keep`. */
export const addRoundTrip = (
  trips: readonly number[],
  ms: number,
  keep: number = T.pingKeep,
): number[] => [...trips, ms].slice(-keep);

/** Their average (ms, whole), or null with none yet. */
export function averagePing(trips: readonly number[]): number | null {
  if (!trips.length) return null;
  return Math.round(trips.reduce((a, b) => a + b, 0) / trips.length);
}

/** Signal bars for a round trip: 4 under the first threshold, 3, 2, else 1; none (0) with no ping yet. */
export function signalBars(ms: number | null): 0 | 1 | 2 | 3 | 4 {
  if (ms === null) return 0;
  const [four, three, two] = T.barsUnderMs;
  if (ms < four) return 4;
  if (ms < three) return 3;
  if (ms < two) return 2;
  return 1;
}
