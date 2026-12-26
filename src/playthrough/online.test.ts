/**
 * Online hikes that play themselves (91-final-clean-up.md, section 7.2): 2
 * and 4 devices, somebody dropping out and coming back, and every copy of the
 * hike the same after every phase.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { closeDevices } from '../net/testing';
import { onlineLine, playOnline } from './online';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  closeDevices();
  vi.useRealTimers();
});

// The first hike from here on where somebody drops out and comes back (a new card changes them all).
for (const [players, from] of [
  [2, 186],
  [4, 185],
] as const) {
  it(`${players} players, all the way`, async () => {
    let drops = 0;
    for (let seed = from; !drops && seed < from + 8; seed++) {
      const r = await playOnline(seed, players);
      expect(r.problem && `${onlineLine(r)}\n${r.problem}\n${r.last?.join('\n')}`).toBeUndefined();
      ({ drops } = r);
      closeDevices();
    }
    expect(drops).toBeGreaterThan(0);
  }, 60_000);
}
