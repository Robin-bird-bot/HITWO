/**
 * The encounter buttons (47-opportunities-and-new-challenges.md, section
 * 15.4): a big button at the bottom middle of the map while the selected
 * hiker stands on a tile with something to visit: the Merchant or Trader,
 * or the Trail Infoboard (the trailhead, while the biome has a pool). Two
 * at once (a Trader on the trailhead) sit side by side.
 *
 * A hiker who can't use it now (passed out) gets none. Hot Springs joins
 * with the opportunities (section 7.8).
 */
import type { GameState, Hiker } from '../../engine';
import type { IconName } from '../icons/paths';
import { FEATURE_LOOK } from '../map/looks';

export type EncounterKind = 'merchant' | 'trader' | 'infoboard';

export interface Encounter {
  kind: EncounterKind;
  /** VISIT THE MERCHANT, VISIT THE TRADER, READ THE INFOBOARD. */
  label: string;
  icon: IconName;
}

export function encountersFor(state: GameState, hiker: Hiker | null | undefined): Encounter[] {
  if (!hiker || hiker.status !== 'active') return [];
  const tile = state.section.tiles[hiker.tileId];
  if (!tile) return [];
  const out: Encounter[] = [];
  if (tile.feature && tile.shop) {
    out.push({
      kind: tile.feature,
      label: tile.feature === 'merchant' ? 'VISIT THE MERCHANT' : 'VISIT THE TRADER',
      icon: FEATURE_LOOK[tile.feature].icon,
    });
  }
  if (tile.id === state.section.trailheadId && (state.section.pool ?? []).length > 0) {
    out.push({ kind: 'infoboard', label: 'READ THE INFOBOARD', icon: 'sign' });
  }
  return out;
}
