/**
 * Morale types (09-hikers.md; Phase 10.7): at the end of every phase each
 * active hiker's type gives +1 Morale, −1, or nothing, within their Morale
 * limits. "Moved" includes being brought along by a Move All. Counts include
 * the hiker.
 *
 * The forecast is what the end of this phase would give right now, for the
 * Morale bar: up, down, nothing, or can't tell yet (Wanderlust and Homebody,
 * while the hiker hasn't moved and can still act).
 *
 * Stinky (the Grinch; 85-holiday-hikers-skill-trails.md, section 6.2): +1
 * with other hikers on the tile, and each of them loses 1; −1 alone. With
 * Pheromones on she gains nothing from them, and they lose nothing (or gain).
 */
import { BALANCE } from '../config/balance';
import { MORALE_TYPES } from '../content/moraleTypes';
import { moraleTypeKeeper, sweetStink, tally } from './effects';
import { pushEvent } from './log';
import { hikersOnTile } from './map';
import { changeStat } from './stats';
import type { GameState, Hiker } from './types';

const M = BALANCE.moraleTypes;

export type MoraleForecast = 1 | -1 | 0 | 'unknown';

/** Did this hiker move this phase (walking, or brought along)? */
export const movedThisPhase = (state: GameState, h: Hiker): boolean =>
  tally(state, h, 'moved', 0, 'phase') > 0;

/** What the hiker's type gives right now: +1, −1 or 0. */
export function moraleNow(state: GameState, h: Hiker): 1 | -1 | 0 {
  const type = h.moraleType;
  if (!type || h.status !== 'active') return 0;
  const here = hikersOnTile(state, h.tileId).length;
  const sign = (up: boolean, down: boolean): 1 | -1 | 0 => (up && !down ? 1 : down && !up ? -1 : 0);
  switch (type) {
    case 'extrovert':
      return sign(here >= M.crowd, here <= 1);
    case 'introvert':
      return sign(here <= 1, here >= M.crowd);
    case 'ambivert':
      return sign(here >= 2 && here < M.bigGroup, here <= 1 || here >= M.bigGroup);
    case 'foody':
      return sign(h.stats.appetite >= M.high, h.stats.appetite <= M.low);
    case 'energetic':
      return sign(h.stats.energy >= M.high, h.stats.energy <= M.low);
    case 'wanderlust':
      return movedThisPhase(state, h) ? 1 : -1;
    case 'homebody':
      return movedThisPhase(state, h) ? -1 : 1;
    case 'stinky':
      if (here <= 1) return -1;
      return sweetStink(state, h) ? 0 : 1;
  }
}

/** What a Stinky hiker's company does to each other hiker on their tile at the end of a phase. */
interface Company {
  from: Hiker;
  source: string;
  morale: number;
  energy: number;
}

/** Every Stinky hiker on this hiker's tile, and what each does to them (Pheromones changes it). */
function companyOf(state: GameState, h: Hiker): Company[] {
  if (h.status !== 'active') return [];
  return hikersOnTile(state, h.tileId)
    .filter((o) => o.id !== h.id && o.moraleType === 'stinky')
    .map((from) => ({
      from,
      ...(sweetStink(state, from) ?? {
        source: MORALE_TYPES.stinky.name,
        morale: -M.change,
        energy: 0,
      }),
    }));
}

/** What the end of this phase will give, as the Morale bar shows it. */
export function moraleForecast(state: GameState, h: Hiker): MoraleForecast {
  const type = h.moraleType;
  if (h.status !== 'active') return 0;
  const company = companyOf(state, h).reduce((n, c) => n + c.morale, 0);
  if (!type) return Math.sign(company) as 1 | -1 | 0;
  const moves = type === 'wanderlust' || type === 'homebody';
  if (moves && !movedThisPhase(state, h) && !h.acted) return 'unknown';
  return Math.sign(moraleNow(state, h) * M.change + company) as 1 | -1 | 0;
}

/**
 * The end of a phase: every active hiker's type gives its +1 or −1 ("Finn +1
 * Morale (Extrovert)."). Someone on their tile may keep them from the −1
 * (Therapist): asked for every active hiker, every phase, before it.
 */
export function checkMoraleTypes(state: GameState): void {
  for (const h of state.hikers) {
    const keeper = moraleTypeKeeper(state, h);
    const delta = moraleNow(state, h);
    if (!delta || !h.moraleType) continue;
    const type = MORALE_TYPES[h.moraleType].name;
    if (delta < 0 && keeper) {
      pushEvent(state, {
        kind: 'trait',
        hikerId: keeper.hikerId,
        trait: keeper.name,
        text: `${h.name} lost no Morale (${type}).`,
      });
      continue;
    }
    changeStat(state, h, 'morale', delta * M.change, type);
  }
  // Then what a Stinky hiker's company does to the others on their tile.
  for (const h of state.hikers) {
    for (const { source, morale, energy } of companyOf(state, h)) {
      if (morale) changeStat(state, h, 'morale', morale, source);
      if (energy) changeStat(state, h, 'energy', energy, source);
    }
  }
}
