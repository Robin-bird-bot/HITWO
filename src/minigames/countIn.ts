/**
 * The count-in (59-injuries-slots-and-black-diamond.md, section 4): before
 * the timed games (`countIn` on their `MinigameInfo`), after Line up, the
 * game comes up and sits still while 3, 2, 1 and GO! show over it. Each step
 * plays its sound as it shows (`mg.count` for the numbers, `mg.go` for GO!),
 * so the sounds match the numbers. Games without it play only `mg.go` as
 * they start.
 *
 * Under the number: `{NAME} GOES FIRST` for games played one after another,
 * `EVERYONE AT ONCE` for the others (`atOnce`).
 */
import { BALANCE } from '../config/balance';
import type { MinigameInfo } from './types';

const C = BALANCE.minigames.countIn;

export interface CountStep {
  /** What shows: 3, 2, 1 or GO!. */
  word: string;
  /** When it shows (seconds from the start of the count-in). */
  at: number;
  /** How long it's up. */
  sec: number;
  /** The sound it plays as it shows. */
  sound: 'mg.count' | 'mg.go';
}

/** The steps in order: 3, 2 and 1 a number's time each, then GO!. */
export const COUNT_STEPS: readonly CountStep[] = [
  { word: '3', at: 0, sec: C.numberSec, sound: 'mg.count' },
  { word: '2', at: C.numberSec, sec: C.numberSec, sound: 'mg.count' },
  { word: '1', at: 2 * C.numberSec, sec: C.numberSec, sound: 'mg.count' },
  { word: 'GO!', at: 3 * C.numberSec, sec: C.goSec, sound: 'mg.go' },
];

/** How long the whole count-in takes (seconds): the game runs after it. */
export const COUNT_IN_SEC = 3 * C.numberSec + C.goSec;

/** Whether this game counts in before it starts. */
export const countsIn = (info: Pick<MinigameInfo, 'countIn'>): boolean => !!info.countIn;

/** The step showing `sec` seconds in (0 to 3), or null once the count-in is over. */
export function countStepAt(sec: number): number | null {
  if (sec >= COUNT_IN_SEC) return null;
  for (let k = COUNT_STEPS.length - 1; k >= 0; k--) {
    if (sec >= COUNT_STEPS[k]!.at) return k;
  }
  return 0;
}

/**
 * The line under the number: who plays first, or that everyone plays at
 * once. None for a hiker alone (Claude's call: "goes first" needs someone
 * to go after).
 */
export function countInLine(
  info: Pick<MinigameInfo, 'atOnce'>,
  players: readonly { name: string }[],
): string | null {
  const first = players[0];
  if (!first || players.length < 2) return null;
  return info.atOnce ? 'EVERYONE AT ONCE' : `${first.name.toUpperCase()} GOES FIRST`;
}
