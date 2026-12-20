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
import { currentDevice, lighter, PHONE_LAYOUT_SETTING, phoneLayoutOn } from '../app/device';
import type { StationTheme, StationVisit } from '../../engine';
import stones from './fireplace-stones.svg';
import { shelfGoods } from './shelf';

/**
 * The window's forest (74-stamps-daily-and-pass-and-play.md, section 5.1). The
 * window shows only a 1600 × 400 band, so its pictures are that band, baked
 * from the 3200 × 2000 originals by tools/make-station-band.py:
 * - **`layers`**, on the computer: the four layers back to front (241, 271,
 *   266, 265), each 1600 × 400 with its darkening baked in and its
 *   see-through parts kept. Each drifts as the image and its mirror, twice.
 * - **`phoneBand`**, in the phone layout or under Lighter: the four layers and
 *   the window's gradient flattened into one opaque 3200 × 400 picture (the
 *   image, then its mirror), shown twice as one drifting layer. Four
 *   6400 × 1000 filtered layers were about 2 GB of layers on a phone.
 */
export const FOREST = {
  layers: [0, 1, 2, 3].map((i) => asset(`station/forest-${i}.webp`)),
  phoneBand: asset('station/forest-band.webp'),
} as const;

/** The one baked band, not the four layers: in the phone layout, or under Lighter. */
export const forestBandOn = (phoneLayout: boolean, lighterOn: boolean): boolean =>
  phoneLayout || lighterOn;

/** The band now? (For code outside React's renders; StationRoom uses the hooks.) */
export const forestBand = (): boolean =>
  forestBandOn(phoneLayoutOn(PHONE_LAYOUT_SETTING.get(), currentDevice()), lighter());

/** The forest's pictures for the band or the layers. */
export const forestArt = (band: boolean): readonly string[] =>
  band ? [FOREST.phoneBand] : FOREST.layers;

/** What sits on the mantel. */
export const MANTEL: readonly { id: string; left: number; top: number; size: number }[] = [
  { id: 'fish', left: 52, top: 152, size: 48 },
  { id: 'mushroom', left: 246, top: 154, size: 44 },
  { id: 'meat', left: 296, top: 160, size: 40 },
];

/** Every station's room (the forest as this device shows it). */
export function stationRoomArt(band: boolean = forestBand()): string[] {
  return [
    ...forestArt(band),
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
