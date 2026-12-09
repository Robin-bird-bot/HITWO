/**
 * Smog (56-custom-black-diamond-and-shop.md, section 14). It isn't a weather:
 * the day's weather goes on under it. In The Blaze (Black Diamond's last
 * area) it comes every afternoon and night; mornings are clear.
 */
import { AREAS } from '../content/areas';
import { biomeStage, hasAreaLooks } from './areas';
import type { GameState, Phase } from './types';

/** The phases smog comes in, where it comes (Custom's Perma Smog adds the morning). */
export const SMOG_PHASES: readonly Phase[] = ['afternoon', 'night'];

/** Whether this part of the trail has smog at all: Black Diamond's last area. */
export function smogHere(state: GameState): boolean {
  return hasAreaLooks(state) && biomeStage(state) >= AREAS.length - 1;
}

/** Whether a phase of a day here has smog (the forecast's `SMOG` badge). */
export const smogIn = (state: GameState, phase: Phase): boolean =>
  smogHere(state) && SMOG_PHASES.includes(phase);

/** Whether it's smog this phase. */
export const smogNow = (state: GameState): boolean => smogIn(state, state.phase);
