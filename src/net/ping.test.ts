/**
 * Round trips (61-play-together-test.md, sections 4 and 10): the average of
 * the last 5, and the signal bars at each threshold.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../config/balance';
import { addRoundTrip, averagePing, signalBars } from './ping';

const T = BALANCE.together;

describe('the average', () => {
  it('is of the last 5 round trips', () => {
    let trips: number[] = [];
    for (const ms of [500, 10, 20, 30, 40, 50]) trips = addRoundTrip(trips, ms);
    expect(trips).toEqual([10, 20, 30, 40, 50]);
    expect(trips).toHaveLength(T.pingKeep);
    expect(averagePing(trips)).toBe(30);
  });

  it('is whole ms, and none with no round trips', () => {
    expect(averagePing([9, 10])).toBe(10);
    expect(averagePing([])).toBeNull();
  });
});

describe('the bars', () => {
  it('are 4 under 40 ms, 3 under 80, 2 under 150, else 1', () => {
    expect(T.barsUnderMs).toEqual([40, 80, 150]);
    const cases: [number, number][] = [
      [0, 4],
      [9, 4],
      [39, 4],
      [40, 3],
      [79, 3],
      [80, 2],
      [149, 2],
      [150, 1],
      [2000, 1],
    ];
    for (const [ms, bars] of cases) expect(signalBars(ms), `${ms} ms`).toBe(bars);
  });

  it('are none before the first round trip', () => {
    expect(signalBars(null)).toBe(0);
  });
});
