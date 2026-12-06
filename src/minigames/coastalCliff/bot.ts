/**
 * Coastal Cliff's demo bot: picks where on the zone to land and how late to
 * jump, presses left and right in turn at a steady pace (about 9 a second,
 * never the same side twice) to hold the speed that lands there, then jumps
 * just before the rock. A little off now and then, like a person.
 */
import { BALANCE } from '../../config/balance';
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { takeoffQuality, zoneAt, type CoastalCliffState, type RunSide } from './logic';

const CC = BALANCE.minigames.coastalCliff;

export type CoastalCliffMove = RunSide | 'jump';

export function coastalCliffBot(
  s: CoastalCliffState,
  mem: Record<string, unknown>,
  rng: RngState,
): CoastalCliffMove | null {
  if (s.over || !playing(s.turns)) return null;
  const key = `${s.turns.at}`;
  if (mem.key !== key) {
    mem.key = key;
    mem.off = (nextFloat(rng) - 0.5) * 0.5;
    mem.late = 2 + nextFloat(rng) * 8;
    mem.next = 0;
  }
  const late = mem.late as number;
  if (s.stage === 'prompt') return s.x >= CC.rockX - late ? 'jump' : null;
  if (s.stage !== 'ready' && s.stage !== 'run') return null;
  // The speed that lands on the aim, jumping `late` before the rock.
  const z = zoneAt(s, s.time + 2);
  const aim = (z.from + z.to) / 2 + (mem.off as number) * (z.to - z.from) - s.wind;
  const takeoff = CC.rockX - late;
  const need = (aim - takeoff - CC.jump[0]) / ((CC.jump[1] - CC.jump[0]) * takeoffQuality(takeoff));
  if (s.time < (mem.next as number) || s.speed + CC.alternateGain / 2 >= need) return null;
  mem.next = s.time + 1 / 9;
  return s.lastSide === 'left' ? 'right' : 'left';
}
