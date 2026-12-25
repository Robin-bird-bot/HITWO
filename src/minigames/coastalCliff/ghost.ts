/**
 * Coastal Cliff: where the jumper is on the cliff (or off it), and how: for
 * the game's own hiker, and for the others' screens (96, section 1).
 */
import { BALANCE } from '../../config/balance';
import type { Ghost } from '../ghosts';
import { current, playing } from '../quick/turns';
import type { CoastalCliffState } from './logic';

const CC = BALANCE.minigames.coastalCliff;
export const SEA_Y = 178;

/** The jumper: standing, running, flying, tripped or landed (over the edge: falling to the sea). */
export function jumperAt(s: CoastalCliffState): {
  x: number;
  y: number;
  armUp: boolean;
  tilt: number;
} {
  const st = s.stageTime;
  const y = CC.groundY;
  switch (s.stage) {
    case 'run':
    case 'prompt':
      return { x: s.x, y, armUp: Math.floor(s.x / 9) % 2 === 1, tilt: 0 };
    case 'flight': {
      const k = st / CC.flightSec;
      const span = s.landX - s.takeoffX;
      return {
        x: s.takeoffX + span * k,
        y: y - Math.sin(Math.PI * k) * Math.max(30, span * 0.14),
        armUp: true,
        tilt: 0,
      };
    }
    case 'landed':
      if (s.landing === 'trip')
        return {
          x: CC.rockX + Math.min(1, st * 3) * 14,
          y,
          armUp: false,
          tilt: Math.min(1, st * 4) * 80,
        };
      if (s.landing === 'over')
        return { x: s.landX, y: Math.min(SEA_Y, y + st * st * 160), armUp: true, tilt: 0 };
      return { x: s.landX, y, armUp: s.landing === 'made', tilt: 0 };
    default:
      return { x: CC.startX, y, armUp: false, tilt: 0 };
  }
}

export function ghostOf(s: CoastalCliffState): Ghost | null {
  const id = current(s.turns);
  if (!id || s.over || s.stage === 'intro' || !playing(s.turns)) return null;
  const j = jumperAt(s);
  return {
    id,
    x: j.x,
    y: j.y,
    ...(j.armUp ? { up: true as const } : {}),
    ...(j.tilt ? { tilt: j.tilt } : {}),
  };
}
