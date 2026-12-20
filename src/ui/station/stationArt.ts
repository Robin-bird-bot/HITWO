/**
 * The station's pictures, loaded ahead so none pops in as the clock wipe
 * opens (63-phone-patch.md, section 8):
 * - **The room** (the same at every station: the forest, the fireplace, the
 *   mantel, the special's card) loads in the background once a biome's own
 *   loading is done, a whole biome ahead.
 * - **This station** (its ranger and its shelf) starts loading as the check-in
 *   closes, more than three seconds before the wipe.
 * Nothing waits for them; one that's late fades in.
 */
import { ASSETS, asset } from '../../config/assets';
import type { StationTheme, StationVisit } from '../../engine';
import stones from './fireplace-stones.svg';
import { shelfGoods } from './shelf';

/**
 * The window's forest, back to front, each a little brighter (BUILD_PLAN:
 * "roughly brightness 0.42–0.6"). Each layer is drawn 1600 stage px wide, so
 * it uses the scenes' 1600 × 1000 copies in cards/lift/, not the 3200 × 2000
 * originals: four layers, four copies each, were 448 MB of decoded pictures
 * on a phone (71-phone-select-and-audit.md, section 7).
 */
export const FOREST: readonly { src: string; filter: string }[] = [
  { src: asset('cards/lift/241-mountains-blue.webp'), filter: 'brightness(0.42) saturate(0.75)' },
  { src: asset('cards/lift/271-pine-row-navy.webp'), filter: 'brightness(0.5) saturate(0.8)' },
  {
    src: asset('cards/lift/266-pine-forest-dense.webp'),
    filter: 'brightness(0.55) saturate(0.8)',
  },
  { src: asset('cards/lift/265-pine-row-bright.webp'), filter: 'brightness(0.6) saturate(0.85)' },
];

/** What sits on the mantel. */
export const MANTEL: readonly { id: string; left: number; top: number; size: number }[] = [
  { id: 'fish', left: 52, top: 152, size: 48 },
  { id: 'mushroom', left: 246, top: 154, size: 44 },
  { id: 'meat', left: 296, top: 160, size: 40 },
];

/** Every station's room. */
export function stationRoomArt(): string[] {
  return [
    ...FOREST.map((l) => l.src),
    stones,
    ...MANTEL.flatMap((m) => ASSETS.resources[m.id] ?? []),
    ASSETS.itemCards.front,
  ];
}

/** This station: the room, its ranger, and what's on its shelf. */
export function stationArt(
  theme: StationTheme,
  visit?: Pick<StationVisit, 'items' | 'blueprints' | 'bundles' | 'special'>,
): string[] {
  const keeper = theme.shopkeeper;
  return [
    ...new Set([
      ...stationRoomArt(),
      ASSETS.shopkeeper(keeper.portrait),
      ...(keeper.arm ? [ASSETS.shopkeeper(keeper.arm)] : []),
      ...(visit ? shelfGoods(visit).flatMap((g) => g.art ?? []) : []),
    ]),
  ];
}
