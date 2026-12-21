/**
 * The encounter buttons (47-opportunities-and-new-challenges.md, section
 * 15.4): a big button at the bottom middle of the map while the selected
 * hiker stands on a tile with something to visit: the Merchant or Trader,
 * or the Trail Infoboard (the trailhead, while the biome has a pool). Two
 * at once (a Trader on the trailhead) sit side by side.
 *
 * - **Hot Springs** (section 7.8) with soaks left: "SOAK IN THE HOT SPRINGS
 *   · 3 LEFT", for a hiker who still has their action this phase.
 * - **A Geocache** nobody has opened (76, section 3.1): "OPEN THE GEOCACHE".
 *   Free, like the Merchant.
 *
 * A hiker who can't use it now (passed out) gets none.
 */
import { CARDS } from '../../content';
import type { GameState, Hiker } from '../../engine';
import type { IconName } from '../icons/paths';
import { FEATURE_LOOK } from '../map/looks';

export type EncounterKind = 'merchant' | 'trader' | 'infoboard' | 'hotSprings' | 'geoCache';

export interface Encounter {
  kind: EncounterKind;
  /** VISIT THE MERCHANT, VISIT THE TRADER, READ THE INFOBOARD, SOAK IN THE HOT SPRINGS · 3 LEFT, OPEN THE GEOCACHE. */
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
  if (tile.special === 'geoCache' && !tile.geoCacheOpened) {
    out.push({ kind: 'geoCache', label: 'OPEN THE GEOCACHE', icon: 'package' });
  }
  const placed = tile.revealedCard;
  const card = placed && CARDS[placed.cardId];
  const soaks = placed?.soaks ?? 0;
  if (card?.kind === 'opportunity' && card.soaks && soaks > 0 && !hiker.acted) {
    out.push({
      kind: 'hotSprings',
      label: `SOAK IN THE HOT SPRINGS · ${soaks} LEFT`,
      icon: 'flame',
    });
  }
  return out;
}
