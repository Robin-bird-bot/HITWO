/**
 * Sit by the Fire (39-phase-12c.md, section 22; held since Phase 6).
 *
 * - Any phase, day or night. It costs no Energy or Appetite, but it uses the
 *   hiker's action (Wyatt).
 * - When 2 or more hikers sit by the fire on the same tile in a phase, each
 *   gains 1 Morale: both the moment a second one sits, and anyone who joins
 *   later that phase (Claude's idea). A Substitute Friend counts as company.
 * - It keeps its +1 XP, and the traits that listen hear of it (Singer,
 *   Chatty, Storyteller, Comedian, Bah Humbug). Bear Country fails on its tile.
 */
import { BALANCE } from '../../config/balance';
import { noteSatByFire } from '../challenges/trials';
import {
  fireAction,
  fireMoraleBonus,
  fireReachOf,
  fireSitByFire,
  firesFree,
  hasFireCompany,
  sharesFire,
} from '../effects';
import { pushEvent } from '../log';
import { hikersOnTile, tileDistance } from '../map';
import { changeStat } from '../stats';
import type { Action, GameState, Hiker, TileId } from '../types';
import { findHiker, mustFindHiker, phaseActionReason, spendAction } from './common';

type FireAction = Extract<Action, { type: 'sitByFire' }>;

const F = BALANCE.sitByFire;

/** The hikers sitting by the fire on a tile this phase. */
export const sittersOn = (state: GameState, tileId: TileId): Hiker[] =>
  hikersOnTile(state, tileId).filter((h) => h.byFire);

/**
 * Who counts as company by the fire on a tile: the sitters there, and anyone
 * sitting nearby whose fire reaches it (Scarlet's Fireside).
 */
function companyOn(state: GameState, tileId: TileId): Hiker[] {
  const reach = state.hikers.filter(
    (h) =>
      h.byFire &&
      h.status === 'active' &&
      h.tileId !== tileId &&
      tileDistance(state.section, h.tileId, tileId) <= fireReachOf(state, h),
  );
  return [...sittersOn(state, tileId), ...reach];
}

/** Someone sits by the fire on this tile this phase (the wheel turns orange; the map shows a fire). */
export const fireLitOn = (state: GameState, tileId: TileId): boolean =>
  sittersOn(state, tileId).length > 0;

export function validateSitByFire(state: GameState, action: FireAction): string | undefined {
  const hiker = findHiker(state, action.hikerId);
  const reason = phaseActionReason(state, hiker, action);
  if (reason || !hiker) return reason;
  if (hiker.byFire) return `${hiker.name} is already sitting by the fire.`;
  return undefined;
}

/** The fire's Morale for a hiker sitting there, once a phase. */
function cheer(state: GameState, hiker: Hiker): boolean {
  if (hiker.fireMorale) return false;
  hiker.fireMorale = true;
  const n = F.morale + fireMoraleBonus(state, hiker);
  changeStat(state, hiker, 'morale', n, 'Sitting by the fire');
  // Fireside level 2: everyone on Scarlet's tile gains it too, sitting or not.
  if (sharesFire(state, hiker)) {
    for (const h of hikersOnTile(state, hiker.tileId)) {
      if (h.id !== hiker.id) changeStat(state, h, 'morale', n, 'Fireside');
    }
  }
  return true;
}

export function applySitByFire(state: GameState, action: FireAction): void {
  const hiker = mustFindHiker(state, action.hikerId);
  // Fire Keeper: it doesn't use Scarlet's action.
  if (!firesFree(state, hiker)) spendAction(state, hiker);
  hiker.byFire = true;
  const cheered: string[] = [];
  // Every tile this fire counts on: here, and next door for Fireside.
  const tiles = new Set<TileId>([hiker.tileId]);
  for (const t of Object.values(state.section.tiles)) {
    if (
      t.id !== hiker.tileId &&
      tileDistance(state.section, hiker.tileId, t.id) <= fireReachOf(state, hiker)
    ) {
      tiles.add(t.id);
    }
  }
  for (const tileId of tiles) {
    const company = companyOn(state, tileId).length >= F.company;
    for (const h of sittersOn(state, tileId)) {
      if ((company || hasFireCompany(state, h)) && cheer(state, h)) cheered.push(h.id);
    }
  }
  pushEvent(state, { kind: 'satByFire', hikerId: hiker.id, tileId: hiker.tileId, cheered });
  fireSitByFire(state, hiker);
  fireAction(state, hiker, { kind: 'fire', role: 'actor', tileId: hiker.tileId });
  noteSatByFire(state, hiker);
}
