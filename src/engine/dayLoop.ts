/**
 * The day loop: Morning → Afternoon → Night → camp step → the next Morning.
 * Each hiker gets one action per phase; ending a phase clears that.
 *
 * Camp step: first the night event (05-nights-and-weather.md), then a night
 * without sleep costs Energy and the end of the day costs Appetite, then
 * conditions tick. Clothing durability and passed-out countdowns join in
 * Phases 7 and 9.
 */
import { isUp } from './coop';
import { popupMorning, popupUnderStorm } from './station/popup';
import { smogNoteReveals, smogNow, smogPhaseStart, smogWatch } from './smog';
import { stormCatch, stormMorning } from './storm';
import { openWaiting } from './actions/move';
import { countSleep } from './counters';
import { countdownAtCamp } from './health';
import { drainMana, wearAtCamp } from './items/wear';
import { tickBoosts } from './items/boosts';
import { openNext } from './challenges/reveal';
import { runNightEvent } from './night/nightEvents';
import { checkTrials } from './challenges/trials';
import { BALANCE } from '../config/balance';
import { difficultyOf } from '../config/difficulty';
import { customTwist, speedHikeDays } from './custom';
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
import { snapPhase } from './history';
import { advanceWeather } from './weather';
import { changeStat } from './stats';
import type { GameState, Hiker } from './types';
import { loopMorning, startLoop } from './endless';
import { rollDailyTraits } from './traits/daily';
import { checkMoraleTypes } from './morale';

/**
 * Active hikers who still have their action this phase. The UI warns before
 * ending the phase. In pass and play, only this turn's (72, section 3.1).
 */
export function hikersWhoHaventActed(state: GameState): Hiker[] {
  return state.hikers.filter((h) => h.status === 'active' && !h.acted && isUp(state, h.id));
}

export function endPhase(state: GameState): void {
  // Smog in the phase that's ending (56, section 14): what it covered is forgotten after.
  const wasSmog = smogNow(state);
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
  levelAppetite(state);
  tickConditions(state, 'phases');
  // Items used "this phase" stop working.
  tickBoosts(state, 'phases');

  // The hike graph's row for the phase that's ending (54, section 9.1). The
  // night's waits for the camp step, so the night event's hits are in its notes.
  if (state.phase !== 'night') snapPhase(state);
  if (state.phase === 'morning') {
    state.phase = 'afternoon';
    pushEvent(state, { kind: 'phase', day: state.day, phase: state.phase });
    phaseStartUnderSmog(state, wasSmog);
    stormCatch(state);
  } else if (state.phase === 'afternoon') {
    state.phase = 'night';
    pushEvent(state, { kind: 'phase', day: state.day, phase: state.phase });
    phaseStartUnderSmog(state, wasSmog);
    stormCatch(state);
  } else {
    campStep(state);
    snapPhase(state);
    if (outOfTimeTonight(state)) return;
    // Endless (56, section 15.2): after a night at the summit or a loop's end, a new loop.
    const loop = startLoop(state);
    // A new loop had no smog yet: what it showed at its start (Prepared) stays.
    startNewDay(state, wasSmog && !loop);
    if (loop) loopMorning(state);
  }
}

/**
 * An afternoon or a night starts: the smog rolls in or stays (forgetting what
 * it covers), then the phase's traits. A tile they reveal under the smog
 * shows until the phase ends (56, section 14.3: Game Sight, Nose for Trouble).
 */
function phaseStartUnderSmog(state: GameState, wasSmog: boolean): void {
  smogPhaseStart(state, wasSmog);
  const counts = smogWatch(state);
  firePhaseStart(state);
  smogNoteReveals(state, counts);
}

/**
 * Custom's Speed Hike (56, section 9.7): the night of the last day ends the
 * hike, out of time. Every way a night passes asks this: the camp's night
 * and a station's Rest & Go. True when the hike ended.
 */
export function outOfTimeTonight(state: GameState): boolean {
  const limit = speedHikeDays(state);
  if (limit === null || state.day < limit || state.summit) return false;
  state.outOfTime = state.day;
  pushEvent(state, { kind: 'outOfTime', day: state.day });
  return true;
}

/**
 * A level's Appetite each phase (54-difficulty-storm-and-food.md, section 2;
 * Black Diamond's is once a day since 59, section 18: `dawnAppetite`): every
 * hiker loses it at the end of every phase, through the usual stat change (0
 * gives an injury; a Plush hiker loses Stuffing). Passed-out hikers follow
 * the camp-drain rule. Custom's dial can still pick 1 or 2 a phase.
 */
function levelAppetite(state: GameState): void {
  const d = difficultyOf(state);
  // Custom's Energy Drain (56-custom-black-diamond-and-shop.md, section 9.7):
  // Energy too, the same way (a Plush hiker loses Stuffing).
  const step = customTwist(state, 'energyDrain');
  const energy = step ? (BALANCE.custom.effects.energyDrain[step - 1] ?? 0) : 0;
  if (d.appetitePerPhase <= 0 && energy <= 0) return;
  for (const h of state.hikers) {
    if (!takesCampDrains(h)) continue;
    // The cause is the level's name: the log reads "Black Diamond: −1 Appetite."
    if (d.appetitePerPhase > 0) changeStat(state, h, 'appetite', -d.appetitePerPhase, d.name);
    if (energy > 0) changeStat(state, h, 'energy', -energy, ENERGY_DRAIN_CAUSE);
  }
}

/**
 * Black Diamond's Appetite (59-injuries-slots-and-black-diamond.md, section
 * 18): every hiker loses the level's daily Appetite once a day, at dawn after
 * the night (Claude's call), through the usual stat change. Passed-out hikers
 * follow the camp-drain rule, as the per-phase drain does.
 */
function dawnAppetite(state: GameState): void {
  const d = difficultyOf(state);
  if (d.appetitePerDay <= 0) return;
  for (const h of state.hikers) {
    // The log reads "Black Diamond: −1 Appetite.", as the per-phase drain's does.
    if (takesCampDrains(h)) changeStat(state, h, 'appetite', -d.appetitePerDay, d.name);
  }
}

/** The cause on Energy Drain's loss: the log reads "Energy Drain: −1 Energy." */
export const ENERGY_DRAIN_CAUSE = 'Energy Drain';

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

/**
 * Morning of a new day (after camp, or the station's free night). `wasSmog`:
 * the night had smog, so what it covered stays forgotten (56, section 14.3).
 */
export function startNewDay(state: GameState, wasSmog = false): void {
  state.day += 1;
  state.phase = 'morning';
  for (const h of state.hikers) {
    h.slept = false;
    delete h.watching;
  }
  state.scavengedToday = [];
  pushEvent(state, { kind: 'phase', day: state.day, phase: state.phase });
  // Dawn: Black Diamond's Appetite for the day (59, section 18).
  dawnAppetite(state);
  smogPhaseStart(state, wasSmog);
  // What the morning's traits reveal is known again (56, section 14.3).
  const counts = smogWatch(state);
  // The storm moves up (not on a biome's first morning; 54, section 6.2).
  // It goes before the Merchant, so the Merchant never pops up on a tile the
  // storm covers this morning; if it's under the storm now, it packs up.
  stormMorning(state);
  // The Merchant's pop-up packs up, or pops up somewhere else (51, section 2.3).
  popupMorning(state);
  popupUnderStorm(state);
  // Hikers in the storm as the morning starts get Lost.
  stormCatch(state);
  advanceWeather(state);
  // Quirky, Zany, Nosework and Moody change for the day, before the morning's traits.
  rollDailyTraits(state);
  for (const h of state.hikers) if (h.status === 'active') fireHook(state, h, 'onStartOfDay');
  firePhaseStart(state);
  // A hiker chased onto a new tile in the night: its challenge opens now.
  openNext(state);
  smogNoteReveals(state, counts);
}
