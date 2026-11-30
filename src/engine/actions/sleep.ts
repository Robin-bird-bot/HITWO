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
import type { Action, GameState } from '../types';
import { sleepEnergyFor } from '../items/shelters';
import { findHiker, mustFindHiker, phaseActionReason, spendAction } from './common';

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
