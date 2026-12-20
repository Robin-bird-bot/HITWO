import { noteSleep } from '../challenges/trials';
import {
  computeGain,
  dayNapEnergy,
  fireHook,
  sleepsByDay,
  fireAction,
  fireTileSleep,
} from '../effects';
import { pushEvent } from '../log';
import { changeStat } from '../stats';
import type { Action, GameState, Hiker } from '../types';
import { sleepEnergyFor } from '../items/shelters';
import { findHiker, mustFindHiker, phaseActionReason, spendAction } from './common';
import { isUp } from '../coop';

type SleepAction = Extract<Action, { type: 'sleep' }>;

export { isSheltered } from '../map';

export function validateSleep(state: GameState, action: SleepAction): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  const reason = phaseActionReason(state, hiker, action);
  if (reason) return reason;
  // Day Napper: any phase.
  if (state.phase !== 'night' && !(hiker && sleepsByDay(state, hiker))) {
    return 'Hikers sleep at night.';
  }
  return undefined;
}

/**
 * Sleep All (42-phase-12e.md, section 6): the hikers who haven't acted and
 * can sleep, in party order. Hikers who can't are skipped. In pass and play,
 * only the hikers who are up (72, section 3.3).
 */
export function sleepAllHikers(state: GameState): Hiker[] {
  if (state.phase !== 'night') return [];
  return state.hikers.filter(
    (h) =>
      h.status === 'active' &&
      !h.acted &&
      isUp(state, h.id) &&
      !validateSleep(state, { type: 'sleep', hikerId: h.id }),
  );
}

export function validateSleepAll(state: GameState): string | undefined {
  if (state.phase !== 'night') return 'Hikers sleep at night.';
  return sleepAllHikers(state).length ? undefined : 'Nobody here can sleep now.';
}

/** Each of them gets their own sleep (their shelter, Day Napper and so on). */
export function applySleepAll(state: GameState): void {
  for (const h of sleepAllHikers(state)) {
    if (!validateSleep(state, { type: 'sleep', hikerId: h.id })) {
      applySleep(state, { type: 'sleep', hikerId: h.id });
    }
  }
}

export function applySleep(state: GameState, action: SleepAction): void {
  const hiker = mustFindHiker(state, action.hikerId);
  // The shelter's own Energy, by its Quality (37-item-tiers.md, section 6). A nap in
  // the day gives Day Napper's set amount, shelter or not (Claude's reading).
  const nap = state.phase !== 'night' ? dayNapEnergy(state, hiker) : undefined;
  const base = nap ?? sleepEnergyFor(state, hiker);
  const gain = computeGain(
    state,
    [hiker],
    {
      key: 'sleep.energy',
      actorId: hiker.id,
      subjectId: hiker.id,
      role: 'actor',
      phase: state.phase,
    },
    base,
  );
  spendAction(state, hiker);
  // A nap in the day doesn't count as the night's sleep.
  if (state.phase === 'night') hiker.slept = true;
  pushEvent(state, { kind: 'sleep', hikerId: hiker.id });
  changeStat(state, hiker, 'energy', gain, 'Sleep');
  fireHook(state, hiker, 'onSleep');
  fireAction(state, hiker, { kind: 'sleep', role: 'actor', tileId: hiker.tileId });
  fireTileSleep(state, hiker);
  noteSleep(state, hiker);
}
