/** Trail Gauntlet's demo bot: does each little game right, a beat late, and fumbles one now and then. */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import { needle, pickKey, swatKey, type GauntletState, type Key } from './logic';

export type GauntletAction = Key | { hat: number };

export function gauntletBot(
  s: GauntletState,
  mem: Record<string, unknown>,
  rng: RngState,
): GauntletAction | null {
  if (s.over || !playing(s.turns) || s.stage !== 'play') return null;
  const key = `${s.turns.at}-${s.index}`;
  if (mem.game !== key) {
    mem.game = key;
    mem.fumble = nextFloat(rng) < 0.1;
    mem.last = 0;
  }
  if (mem.fumble) return null;
  const m = s.micro;
  const t = s.stageTime;
  if (t < 0.35) return null;
  switch (m.kind) {
    case 'swat':
      return swatKey(m.spot);
    case 'pick':
      return pickKey(m.spot);
    case 'catch':
      return Math.abs(m.hat - m.x) > 4 ? { hat: m.x } : null;
    case 'jump':
      return t >= m.arrive - 0.2 && t >= m.airUntil ? 'action' : null;
    case 'duck':
      return t >= m.arrive - 0.2 && t >= m.airUntil ? 'down' : null;
    case 'stop': {
      const a = needle(m, t);
      return Math.min(a, 360 - a) < 12 ? 'action' : null;
    }
    case 'mash':
      if (t - (mem.last as number) < 0.08) return null;
      mem.last = t;
      return 'action';
    case 'dodge':
      return m.lane === m.spot ? (m.spot === 0 ? 'down' : 'up') : null;
  }
}
