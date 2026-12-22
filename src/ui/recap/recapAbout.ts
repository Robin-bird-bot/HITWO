/**
 * What the trail recap needs of a hike (80, sections 1.2 and 1.6): one that
 * just ended, or one kept in Past Hikes. Null when it has no record or nobody
 * moved: straight to the score, and no TRAIL RECAP button.
 */
import type { GameState } from '../../engine';
import { runBiomes } from '../../engine/run';
import { pastHikerOf, type PastHike } from '../../store/pastHikes';
import { hasRecap } from './recapPlan';
import type { TrailRecapProps } from './TrailRecap';

export type RecapAbout = Omit<TrailRecapProps, 'again' | 'guarded' | 'onDone'>;

export function recapOfHike(state: GameState): RecapAbout | null {
  if (!hasRecap(state.trail)) return null;
  const biomes = runBiomes(state).length;
  return {
    trail: state.trail,
    seed: state.seed,
    party: state.hikers.map((h) => pastHikerOf(h)),
    biomes,
    reached: Math.min(biomes, state.sectionIndex + 1),
    day: state.day,
  };
}

export function recapOfPast(hike: PastHike): RecapAbout | null {
  if (!hasRecap(hike.route)) return null;
  return {
    trail: hike.route,
    seed: hike.seed,
    party: hike.party,
    biomes: Math.max(1, hike.biomes.length),
    reached: hike.reached,
    day: hike.day,
  };
}
