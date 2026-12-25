/**
 * Several hikers in one station at once (88-minigames-online.md, section 3):
 * the patrols of `patrol.ts`, which each mind one hiker, with more to choose
 * from. Each patrol keeps after the one it's busy with, minds the nearest one
 * it sees, or else the nearest one there is.
 *
 * Pure and seeded.
 */
import type { RngState } from '../../engine/types';
import {
  sees,
  stepPatroller,
  type Patroller,
  type PatrolNumbers,
  type WanderNumbers,
  type Watch,
} from './patrol';
import { solidSet, type Plan } from './plan';

/** A hiker in the station, as the patrols mind them. */
export interface Minded extends Watch {
  id: string;
}

const kept = new WeakMap<Plan, Set<number>>();
/** What can't be walked on, worked out once a plan. (A shared game holds only plain data, so not this.) */
export function solidOf(plan: Plan): Set<number> {
  let solid = kept.get(plan);
  if (!solid) {
    solid = solidSet(plan);
    kept.set(plan, solid);
  }
  return solid;
}

const far = (b: Patroller, w: Watch) => Math.hypot(w.pos.x - b.pos.x, w.pos.y - b.pos.y);
const busy = (b: Patroller) =>
  b.mode === 'chase' || b.mode === 'look' || b.mode === 'search' || b.mode === 'sniff';

/** Which hiker a patrol minds now (`prey`: the one it minded last), or null with nobody there. */
export function minds(
  b: Patroller,
  prey: string | null,
  there: readonly Minded[],
  n: PatrolNumbers,
): Minded | null {
  const near = [...there].sort((x, y) => far(b, x) - far(b, y));
  const seen = near.filter((w) => sees(w, b, n));
  const last = there.find((w) => w.id === prey);
  if (last && busy(b) && (seen.includes(last) || !seen.length)) return last;
  return seen[0] ?? near[0] ?? null;
}

/**
 * Every patrol's step, as `stepPatrol`, each minding its own hiker. `nobody`
 * is the station with no one in it. `skip`: patrols that do something else.
 */
export function stepTeamPatrol(
  there: readonly Minded[],
  nobody: Watch,
  all: readonly Patroller[],
  prey: readonly (string | null)[],
  dt: number,
  rng: RngState,
  n: PatrolNumbers,
  turnAround: boolean,
  wn: WanderNumbers,
  skip: (k: number) => boolean = () => false,
): { all: Patroller[]; prey: (string | null)[] } {
  const out = [...all];
  const minded = [...prey];
  for (let k = 0; k < out.length; k++) {
    if (skip(k)) continue;
    const w = minds(out[k]!, minded[k] ?? null, there, n);
    minded[k] = w?.id ?? null;
    out[k] = stepPatroller(
      w ?? nobody,
      out[k]!,
      dt,
      rng,
      n,
      turnAround,
      wn,
      out.filter((_, i) => i !== k),
    );
  }
  return { all: out, prey: minded };
}

/** Too far away for any patrol to see: where "nobody" is. */
export const NOWHERE = { x: -999, y: -999 } as const;
