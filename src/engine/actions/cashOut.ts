/**
 * Cashing out (95-injuries-and-cash-out.md, section 3): the hike ends where
 * it is, as an abandoned one, and pays for how far it got. It's allowed with
 * anything open (a challenge, a craft, the station): that window goes with
 * the hike. Online it's the host's, from the slots window with no room open
 * (the game store refuses it while there is one).
 */
import type { GameState } from '../types';

/** Why this hike can't be cashed out, or undefined. (A finished one is refused before this.) */
export function validateCashOut(state: GameState): string | undefined {
  // At Black Diamond's summit and past it, END THE HIKE pays the summit.
  if (state.summitChoice || state.endless) return 'It reached the summit: end the hike instead.';
  return undefined;
}

/** What was open, which nobody will finish now. */
const OPEN = [
  'scavenge',
  'crafting',
  'challenge',
  'challengeQueue',
  'traitPick',
  'tacticalPicks',
  'crates',
  'geoCache',
] as const satisfies readonly (keyof GameState)[];

export function applyCashOut(state: GameState): void {
  state.cashedOut = true;
  for (const key of OPEN) delete (state as Partial<GameState>)[key];
  // Online: the others' windows, and a vote they were in.
  if (state.coop) {
    delete state.coop.windows;
    delete state.coop.vote;
  }
}
