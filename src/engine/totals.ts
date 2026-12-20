/**
 * The results table's running totals by hiker (55-medium-fixes-caps-and-the-shop.md,
 * section 7.3): caps found, resources gathered, food eaten, tiles walked,
 * injuries, Energy spent, scavenges, nights on watch and Lost. Challenges
 * passed and items crafted are counted where they happen (`score.ts`).
 *
 * - **From the log:** each event is counted once, in order, from a cursor
 *   (`score.counted`), after every action and before every snapshot, so a
 *   snapshot holds everything up to it.
 * - **Caps:** what a hiker scavenged, sold or won by name is theirs. The rest
 *   of an action's rise in the purse goes to the hikers who passed a
 *   challenge in it (each passing hiker's reward, as the notes say it), or
 *   else to the hiker who acted.
 * - **Energy spent:** the Energy each hiker lost over their actions; ending
 *   a phase (the night, the storm, conditions) isn't spending it.
 */
import type { Action, GameEvent, GameState, HikerId, HikerTotals } from './types';

export const freshTotals = (): HikerTotals => ({
  caps: 0,
  resources: 0,
  food: 0,
  tiles: 0,
  injuries: 0,
  energy: 0,
  scavenges: 0,
  watches: 0,
  lost: 0,
});

/** The events not yet counted, in order. */
function uncounted(state: GameState, from: number): GameEvent[] {
  const at = state.log.findIndex((e) => e.id >= from);
  return at < 0 ? [] : state.log.slice(at);
}

/** Caps a hiker got by name in this event (what they scavenged, sold or were given). */
function namedCaps(e: GameEvent): { hikerId: HikerId; caps: number } | null {
  switch (e.kind) {
    case 'scavenge':
      return e.caps && !e.dropped && !e.empty ? { hikerId: e.hikerId, caps: e.caps } : null;
    case 'sold':
      return e.caps > 0 ? { hikerId: e.hikerId, caps: e.caps } : null;
    case 'gained':
      return e.hikerId && e.caps ? { hikerId: e.hikerId, caps: e.caps } : null;
    default:
      return null;
  }
}

/** Counts every event since the cursor into the hikers' totals, and moves the cursor on. */
export function countEvents(state: GameState): void {
  const t = state.score;
  if (!t) return;
  t.by ??= {};
  const of = (id: HikerId) => (t.by[id] ??= freshTotals());
  for (const e of uncounted(state, t.counted ?? 0)) {
    const named = namedCaps(e);
    if (named) of(named.hikerId).caps += named.caps;
    switch (e.kind) {
      case 'scavenge':
        // A card kept as the deal landed (MBA III) isn't a scavenge of its own.
        if (!e.kept) of(e.hikerId).scavenges += 1;
        if (!e.dropped && !e.empty) of(e.hikerId).resources += e.resources.length;
        break;
      case 'gained':
        if (e.hikerId) of(e.hikerId).resources += e.resources.length;
        break;
      case 'ate':
        of(e.hikerId).food += 1;
        break;
      case 'move':
        for (const id of [e.hikerId, ...e.brought]) of(id).tiles += 1;
        break;
      case 'injury':
      case 'partyInjury':
        of(e.hikerId).injuries += 1;
        break;
      case 'watch':
        of(e.hikerId).watches += 1;
        break;
      case 'stormCaught':
        of(e.hikerId).lost = Math.max(of(e.hikerId).lost, e.lost);
        break;
      default:
        break;
    }
  }
  t.counted = state.nextEventId;
}

/**
 * After an action: its events counted, the Energy each hiker spent on it,
 * and the rest of the purse's rise to whoever earned it.
 */
export function countAction(state: GameState, before: GameState, action: Action): void {
  const t = state.score;
  if (!t) return;
  countEvents(state);
  if (action.type === 'debug') return;
  const of = (id: HikerId) => (t.by[id] ??= freshTotals());
  if (action.type !== 'endPhase') {
    for (const h of state.hikers) {
      const was = before.hikers.find((b) => b.id === h.id)?.stats.energy;
      if (was !== undefined && h.stats.energy < was) of(h.id).energy += was - h.stats.energy;
    }
  }
  const events = uncounted(state, before.nextEventId);
  const named = events.reduce((n, e) => n + (namedCaps(e)?.caps ?? 0), 0);
  const rest = state.caps - before.caps - named;
  if (rest <= 0) return;
  const passed = passersOf(events);
  const actor = actorOf(action);
  const to = passed.length ? passed : actor ? [actor] : [];
  for (const id of to) of(id).caps += rest;
}

/** The hikers who passed a challenge in these events, in the order they're named. */
function passersOf(events: readonly GameEvent[]): HikerId[] {
  return [
    ...new Set(
      events.flatMap((e) =>
        e.kind === 'challenge'
          ? e.results.filter((r) => r.passed && r.hikerId).map((r) => r.hikerId!)
          : [],
      ),
    ),
  ];
}

const actorOf = (action: Action): HikerId | undefined =>
  'hikerId' in action ? action.hikerId : undefined;

/**
 * Whose an action's rise in the purse was, for pass and play's score
 * (72-pass-and-play.md, section 8). Unlike the results table, these add up
 * to the rise:
 * - caps a hiker got by name are theirs (at most the rise);
 * - the rest is split evenly among the hikers who passed a challenge in it,
 *   the odd ones to the first in party order;
 * - else the rest is the hiker who acted's;
 * - else (a night event, a Wonder, a party-wide window) nobody's: shared.
 */
export function capsShares(
  state: GameState,
  before: GameState,
  action: Action,
): Record<HikerId, number> {
  const by: Record<HikerId, number> = {};
  const add = (id: HikerId, n: number) => (by[id] = (by[id] ?? 0) + n);
  let left = state.caps - before.caps;
  if (left <= 0) return by;
  const events = uncounted(state, before.nextEventId);
  for (const e of events) {
    const named = namedCaps(e);
    if (!named || left <= 0) continue;
    const take = Math.min(left, named.caps);
    add(named.hikerId, take);
    left -= take;
  }
  if (left <= 0) return by;
  const party = state.hikers.map((h) => h.id);
  const rank = (id: HikerId) => (party.includes(id) ? party.indexOf(id) : party.length);
  const passed = passersOf(events).sort((a, b) => rank(a) - rank(b));
  if (passed.length) {
    const each = Math.floor(left / passed.length);
    const odd = left - each * passed.length;
    passed.forEach((id, i) => add(id, each + (i < odd ? 1 : 0)));
    return by;
  }
  const actor = actorOf(action);
  if (actor) add(actor, left);
  return by;
}

/** A hiker's totals now (0s before anything is counted). */
export const totalsOf = (state: GameState, id: HikerId): HikerTotals => ({
  ...freshTotals(),
  ...state.score?.by?.[id],
});
