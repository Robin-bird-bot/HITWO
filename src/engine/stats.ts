/**
 * Stat changes, injuries and passing out.
 *
 * - Stats run 0–10. A gain stops at 10, or the hiker's raised maximum
 *   (positive conditions can push past it in Phase 6; a stat already above
 *   it isn't pulled back down by a gain).
 * - Energy or Appetite reaching 0 gives an injury. Morale just stops at 0
 *   (Wyatt, Nov 5). Gaining an injury clears every bad condition and raises
 *   every stat below the level's number back up to it (95, sections 1 and 2).
 * - The level's injury (`injuryLimit`) makes the hiker pass out (src/engine/health.ts). Injuries
 *   stop there. Curing one below 3 wakes them.
 * - Changes resolve one at a time: each finishes, injury included, before the
 *   next starts (Wyatt, Nov 3).
 */
import { scoreInjury } from './score';
import { BALANCE } from '../config/balance';
import { injuryLimit, injuryRaiseTo } from '../config/difficulty';
import {
  adjustStatChange,
  blocksInjury,
  fireMoraleChange,
  fireStatChange,
  gainRedirect,
  statMaxModifiers,
} from './effects';
import { negativeConditions, removeCondition } from './conditions';
import { passOut, wakeUp } from './health';
import { fillPartySlot, partyInjuriesFull } from './injuries';
import { pushEvent } from './log';
import { noteMorale } from './stampCounts';
import { STAT_NAMES, type GameState, type Hiker, type InjurySource, type StatName } from './types';

/**
 * A stat's maximum for this hiker right now: 10, plus any permanent raise
 * (Sleeping Giant), less what conditions take (Burning), and no higher than
 * any cap (Dejected: Morale 5).
 */
export function statMax(state: GameState, hiker: Hiker, stat: StatName): number {
  let max = BALANCE.stats.max + (hiker.maxBonus?.[stat] ?? 0);
  const mods = statMaxModifiers(state, hiker, stat);
  for (const m of mods) max += m.delta ?? 0;
  for (const m of mods) if (m.cap !== undefined) max = Math.min(max, m.cap);
  return Math.max(BALANCE.stats.min, max);
}

/** Is something holding this stat below its usual maximum (a cap, Burning)? */
function capped(state: GameState, hiker: Hiker, stat: StatName): boolean {
  return statMaxModifiers(state, hiker, stat).some(
    (m) => m.cap !== undefined || (m.delta ?? 0) < 0,
  );
}

/**
 * Lowers any stat above a cap to the cap (a new Dejected, more Burning, or
 * Hangry as Appetite drops). A stat above 10 from a positive condition is left
 * alone unless a cap holds it.
 */
export function clampToCaps(state: GameState, hiker: Hiker): void {
  for (const stat of STAT_NAMES) {
    if (!capped(state, hiker, stat)) continue;
    const max = statMax(state, hiker, stat);
    const from = hiker.stats[stat];
    if (from <= max) continue;
    hiker.stats[stat] = max;
    if (stat === 'morale') noteMorale(state, hiker);
    pushEvent(state, {
      kind: 'stat',
      hikerId: hiker.id,
      stat,
      from,
      to: max,
      cause: 'its maximum',
    });
  }
}

export interface StatChangeOptions {
  /** A positive condition can push a stat above its maximum (Energized). */
  pastMax?: boolean;
  /** Why, in a few words, for the log (a Morale trait's reason: "alone right now"). */
  why?: string;
}

/**
 * Changes a stat. Sources change it first (Strained loses 1 more, Refreshed
 * loses none, Inspired gains 1 more). Energy or Appetite reaching 0 gives an injury.
 * A gain a source sends to another stat goes there instead, 1 for 1, up to
 * that stat's maximum (Catsumer: Appetite as Energy), even from a condition
 * that could push past it. Returns the stat the change went to.
 */
export function changeStat(
  state: GameState,
  hiker: Hiker,
  asked: StatName,
  delta: number,
  cause: string,
  { pastMax = false, why: given }: StatChangeOptions = {},
): StatName {
  if (delta === 0 || hiker.status === 'abandoned') return asked;
  const change = adjustStatChange(state, hiker, { stat: asked, delta, cause });
  if (change === 0) return asked;
  const redirect = change > 0 ? gainRedirect(state, hiker, asked) : undefined;
  const stat = redirect?.stat ?? asked;
  const why = given ?? redirect?.source;
  const from = hiker.stats[stat];
  const ceiling = pastMax && !redirect ? Infinity : Math.max(statMax(state, hiker, stat), from);
  const to = Math.max(BALANCE.stats.min, Math.min(from + change, ceiling));
  if (to === from) return stat;

  hiker.stats[stat] = to;
  mirrorStuffing(hiker, stat);
  // The stamps' lowest Morale (74, section 3.4).
  if (stat === 'morale') noteMorale(state, hiker);
  pushEvent(state, {
    kind: 'stat',
    hikerId: hiker.id,
    stat,
    from,
    to,
    cause,
    ...(why ? { why } : {}),
  });

  if (stat === 'morale') fireMoraleChange(state, hiker, to - from, cause);
  fireStatChange(state, hiker, { stat, from, to, cause });
  const injures = BALANCE.injuries.fromStats.includes(stat);
  if (injures && to === BALANCE.stats.min && change < 0) {
    addInjury(state, hiker, `${stat} hit 0`, { source: { kind: 'stat', id: stat } });
  }
  // Hangry's Morale cap moves with Appetite.
  clampToCaps(state, hiker);
  return stat;
}

/** A Plush hiker's Energy and Appetite are one bar, Stuffing: a change to either is a change to both. */
export const isStuffing = (hiker: Hiker, stat: StatName): boolean =>
  hiker.family === 'plush' && (stat === 'energy' || stat === 'appetite');

/** After a change to a Plush hiker's Energy or Appetite, the other one matches it. */
function mirrorStuffing(hiker: Hiker, stat: StatName): void {
  if (!isStuffing(hiker, stat)) return;
  const other = stat === 'energy' ? 'appetite' : 'energy';
  hiker.stats[other] = hiker.stats[stat];
}

/**
 * Gives back or takes back a condition's stat change when it ends: no
 * sources, no injury, never below 0, and never above the maximum.
 */
export function shiftStat(
  state: GameState,
  hiker: Hiker,
  stat: StatName,
  delta: number,
  cause: string,
): void {
  if (delta === 0 || hiker.status === 'abandoned') return;
  const from = hiker.stats[stat];
  const ceiling = Math.max(statMax(state, hiker, stat), from);
  const to = Math.max(BALANCE.stats.min, Math.min(from + delta, ceiling));
  if (to === from) return;
  hiker.stats[stat] = to;
  mirrorStuffing(hiker, stat);
  if (stat === 'morale') noteMorale(state, hiker);
  pushEvent(state, { kind: 'stat', hikerId: hiker.id, stat, from, to, cause });
}

/** How an injury is given: where it came from, and whether the hiker chose it. */
export interface InjuryOptions {
  /** Where it came from, for the injury flash (59-injuries-slots-and-black-diamond.md, section 1). */
  source: InjurySource;
  /** The hiker chose it (Submit to injury): nothing blocks it. */
  chosen?: boolean;
}

export function addInjury(
  state: GameState,
  hiker: Hiker,
  cause: string,
  { source, chosen = false }: InjuryOptions,
): void {
  // Injuries stop at the one that passes a hiker out. A hiker still up at the
  // limit (a hike from before it came down: 82, section 7) goes at the next one.
  const limit = injuryLimit(state);
  if (hiker.status === 'abandoned') return;
  if (hiker.injuries >= limit && hiker.status !== 'active') return;
  // Something blocks it (a Star; the Hardhat), unless the hiker chose it.
  if (!chosen && blocksInjury(state, hiker, cause)) return;
  scoreInjury(state, hiker.id);
  // Black Diamond (59, section 3): an empty party slot takes it instead, and
  // the hiker's injuries don't change. They still recover as from any injury.
  if (fillPartySlot(state, hiker, cause, source)) {
    recoverFromInjury(state, hiker);
    return;
  }
  hiker.injuries = Math.min(hiker.injuries + 1, limit);
  pushEvent(state, {
    kind: 'injury',
    hikerId: hiker.id,
    injuries: hiker.injuries,
    cause,
    source,
    ...(partyInjuriesFull(state) ? { partyFull: true as const } : {}),
  });

  // The level's injury passes them out (54, section 4); injuries stop there.
  if (hiker.injuries >= limit) passOut(state, hiker, { cause, source });
  recoverFromInjury(state, hiker);
}

/**
 * What every injury leaves behind (95-injuries-and-cash-out.md, sections 1
 * and 2): the bad conditions all go first, so nothing they did (Dejected's
 * cap, Burning's lower maximum) holds the stats down, then every stat below
 * the level's line comes back up to it, never past its maximum.
 */
function recoverFromInjury(state: GameState, hiker: Hiker): void {
  for (const c of negativeConditions(hiker)) removeCondition(state, hiker, c.id);
  const line = injuryRaiseTo(state);
  for (const stat of STAT_NAMES) {
    const from = hiker.stats[stat];
    const to = Math.min(line, raiseCeiling(state, hiker, stat));
    if (from >= to) continue;
    hiker.stats[stat] = to;
    pushEvent(state, { kind: 'stat', hikerId: hiker.id, stat, from, to, cause: 'injury' });
  }
}

/** A stat's maximum; a Plush hiker's Energy and Appetite are one bar, so the lower of the two. */
const raiseCeiling = (state: GameState, hiker: Hiker, stat: StatName): number =>
  isStuffing(hiker, stat)
    ? Math.min(statMax(state, hiker, 'energy'), statMax(state, hiker, 'appetite'))
    : statMax(state, hiker, stat);

/** Cures up to `n` injuries. A passed-out hiker who drops below the line wakes up. */
export function cureInjuries(state: GameState, hiker: Hiker, n: number, cause: string): void {
  // Injuries past the limit (a hike from before it came down) count as at it.
  const injuries = Math.min(hiker.injuries, injuryLimit(state));
  const healed = Math.min(injuries, n);
  if (healed <= 0 || hiker.status === 'abandoned') return;
  hiker.injuries = injuries - healed;
  pushEvent(state, { kind: 'healed', hikerId: hiker.id, healed, injuries: hiker.injuries, cause });
  if (hiker.injuries < injuryLimit(state)) wakeUp(state, hiker, cause);
}
