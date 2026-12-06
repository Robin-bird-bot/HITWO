/**
 * The day loop: Morning → Afternoon → Night → camp step → the next Morning.
 * Each hiker gets one action per phase; ending a phase clears that.
 *
 * Camp step: first the night event (05-nights-and-weather.md), then a night
 * without sleep costs Energy and the end of the day costs Appetite, then
 * conditions tick. Clothing durability and passed-out countdowns join in
 * Phases 7 and 9.
 */
import { popupMorning } from './station/popup';
import { openWaiting } from './actions/move';
import { countSleep } from './counters';
import { countdownAtCamp } from './health';
import { drainMana, wearAtCamp } from './items/wear';
import { tickBoosts } from './items/boosts';
import { openNext } from './challenges/reveal';
import { runNightEvent } from './night/nightEvents';
import { checkTrials } from './challenges/trials';
import { BALANCE } from '../config/balance';
import { recoverOvernight } from './abundance';
import { tickConditions } from './conditions';
import {
  computeCost,
  fireHook,
  firePhaseEnd,
  firePhaseStart,
  noSleepStat,
  waivesNoSleep,
} from './effects';
import { pushEvent } from './log';
import { advanceWeather } from './weather';
import { changeStat } from './stats';
import type { GameState, Hiker } from './types';
import { rollDailyTraits } from './traits/daily';
import { checkMoraleTypes } from './morale';

/** Active hikers who still have their action this phase. The UI warns before ending the phase. */
export function hikersWhoHaventActed(state: GameState): Hiker[] {
  return state.hikers.filter((h) => h.status === 'active' && !h.acted);
}

export function endPhase(state: GameState): void {
  // A card that waited for a Traveller who stayed opens now (44-phase-12g.md, section 13).
  openWaiting(state);
  // Trials are judged first: Jogger needs to know who acted this phase.
  checkTrials(state);
  // Morale types (Phase 10.7), while this phase's moves still count.
  checkMoraleTypes(state);
  for (const h of state.hikers) {
    h.acted = false;
    // The fire goes out at the end of the phase.
    delete h.byFire;
    delete h.fireMorale;
  }
  // Conditions that act each phase (Soaked, Allergies, Burning cooling off), then the tick.
  for (const h of state.hikers) if (h.status === 'active') firePhaseEnd(state, h, state.phase);
  tickConditions(state, 'phases');
  // Items used "this phase" stop working.
  tickBoosts(state, 'phases');

  if (state.phase === 'morning') {
    state.phase = 'afternoon';
    pushEvent(state, { kind: 'phase', day: state.day, phase: state.phase });
    firePhaseStart(state);
  } else if (state.phase === 'afternoon') {
    state.phase = 'night';
    pushEvent(state, { kind: 'phase', day: state.day, phase: state.phase });
    firePhaseStart(state);
  } else {
    campStep(state);
    startNewDay(state);
  }
}

function takesCampDrains(h: Hiker): boolean {
  return (
    h.status === 'active' || (h.status === 'passedOut' && BALANCE.rules.passedOutHikersDrainAtCamp)
  );
}

function noSleepDrain(state: GameState, h: Hiker): void {
  if (h.slept || !takesCampDrains(h)) return;
  // Nocturnal II: a chance it costs nothing tonight.
  const waived = h.status === 'active' ? waivesNoSleep(state, h) : undefined;
  if (waived) {
    pushEvent(state, {
      kind: 'trait',
      hikerId: h.id,
      trait: waived,
      text: `${h.name} missed sleep and lost no Energy.`,
    });
    return;
  }
  const cost = computeCost(
    state,
    [h],
    { key: 'night.noSleepEnergy', actorId: h.id, subjectId: h.id, role: 'actor', phase: 'night' },
    BALANCE.night.noSleepEnergy,
  );
  // Nocturnal: a night without sleep costs Appetite instead.
  changeStat(state, h, noSleepStat(state, h), -cost, 'No sleep');
}

function campStep(state: GameState): void {
  runNightEvent(state);
  // Bear Spray counts the night it guarded; Camping Lamps go out.
  tickBoosts(state, 'nights');
  for (const t of Object.values(state.section.tiles)) delete t.lampTonight;
  // No Appetite is lost overnight (Nov 14 update): only actions cost it.
  for (const h of state.hikers) noSleepDrain(state, h);
  for (const h of state.hikers) if (h.status === 'active') fireHook(state, h, 'onEndOfDay');
  countSleep(state);
  recoverOvernight(state);
  tickConditions(state, 'days');
  // Worn clothes lose a day of durability. (Shelters no longer count nights: Phase 10.6.)
  wearAtCamp(state);
  // Carried trinkets lose a day of Mana (Phase 12c).
  drainMana(state);
  // Passed-out hikers left alone count down, last.
  countdownAtCamp(state);
}

/** Morning of a new day (after camp, or the station's free night). */
export function startNewDay(state: GameState): void {
  state.day += 1;
  state.phase = 'morning';
  for (const h of state.hikers) {
    h.slept = false;
    delete h.watching;
  }
  state.scavengedToday = [];
  pushEvent(state, { kind: 'phase', day: state.day, phase: state.phase });
  // The Merchant's pop-up packs up, or pops up somewhere else (51, section 2.3).
  popupMorning(state);
  advanceWeather(state);
  // Quirky, Zany, Nosework and Moody change for the day, before the morning's traits.
  rollDailyTraits(state);
  for (const h of state.hikers) if (h.status === 'active') fireHook(state, h, 'onStartOfDay');
  firePhaseStart(state);
  // A hiker chased onto a new tile in the night: its challenge opens now.
  openNext(state);
}
