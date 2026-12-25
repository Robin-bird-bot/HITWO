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

// Seeds whose players drop out and come back.
for (const [players, seed] of [
  [2, 186],
  [4, 185],
] as const) {
  it(`${players} players, all the way`, async () => {
    const r = await playOnline(seed, players);
    expect(r.problem && `${onlineLine(r)}\n${r.problem}\n${r.last?.join('\n')}`).toBeUndefined();
    expect(r.drops).toBeGreaterThan(0);
  });
}
