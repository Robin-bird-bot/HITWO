/** Coastal Cliff's demo bot: presses when the meter gives a landing near the zone's middle, a little off now and then. */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { meterAt, reach, zoneAt, type CoastalCliffState } from './logic';

export function coastalCliffBot(
  s: CoastalCliffState,
  mem: Record<string, unknown>,
  rng: RngState,
): true | null {
  if (s.over || !playing(s.turns) || s.stage !== 'meter') return null;
  const key = `${s.turns.at}`;
  if (mem.key !== key) {
    mem.key = key;
    mem.off = (nextFloat(rng) - 0.5) * 0.7;
  }
  const z = zoneAt(s, s.time + 1.6);
  const aim = (z.from + z.to) / 2 + (mem.off as number) * (z.to - z.from);
  return Math.abs(reach(meterAt(s)) + s.wind - aim) < 6 ? true : null;
}
