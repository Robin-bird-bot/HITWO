/**
 * What the Art gallery's ITEMS and RANGERS sections list
 * (76-daily-paths-geocache-and-gallery.md, sections 5.2 and 5.3), here so the
 * DEV code can add them all to a pass. Pure data.
 */
import type { ItemDef, ItemType } from '../engine/effects';
import type { StationTheme } from '../engine/station/types';
import { ITEMS } from './items';
import { STATION_THEMES } from './stations';

/** The five item types the gallery shows, in the item look's order (no Present). */
export const ART_ITEM_TYPES = [
  'tool',
  'clothes',
  'food',
  'shelter',
  'trinket',
] as const satisfies readonly ItemType[];

/**
 * Can a hiker hold it? Retired, switched-off and placeholder items never
 * reach a pack, so they never show (Claude's call).
 */
const inGallery = (d: ItemDef): boolean =>
  (ART_ITEM_TYPES as readonly string[]).includes(d.type) &&
  !d.retired &&
  d.enabled !== false &&
  !d.placeholder;

/** Every item the ITEMS section lists, by type, then tier, then name. */
export const ART_ITEMS: readonly ItemDef[] = Object.values(ITEMS)
  .filter(inGallery)
  .sort(
    (a, b) =>
      ART_ITEM_TYPES.indexOf(a.type as (typeof ART_ITEM_TYPES)[number]) -
        ART_ITEM_TYPES.indexOf(b.type as (typeof ART_ITEM_TYPES)[number]) ||
      a.tier - b.tier ||
      a.name.localeCompare(b.name),
  );

/** One ranger tile: a station ranger (with each station they keep), or the Trader. */
export interface ArtRanger {
  /** The first station's theme id, or `'trader'`. */
  id: string;
  name: string;
  /** Their stations: Rocco keeps two (Claude's call: one tile, both in the big view). */
  stations: readonly StationTheme[];
  /** The theme ids that count as meeting them (`record.metRangers`). */
  metBy: readonly string[];
  /** A portrait of their own when they keep no station: the Trader's (91, section 3). */
  portrait?: string;
}

/** The Traveling Trader's id in `record.metRangers`. */
export const TRADER_ID = 'trader';

/** The station rangers, one each, in station order, then the Traveling Trader. */
export const ART_RANGERS: readonly ArtRanger[] = [
  ...STATION_THEMES.reduce<ArtRanger[]>((out, theme) => {
    const had = out.find((r) => r.stations[0]!.shopkeeper.portrait === theme.shopkeeper.portrait);
    if (had) {
      const i = out.indexOf(had);
      out[i] = {
        ...had,
        stations: [...had.stations, theme],
        metBy: [...had.metBy, theme.id],
      };
    } else {
      out.push({ id: theme.id, name: theme.shopkeeper.name, stations: [theme], metBy: [theme.id] });
    }
    return out;
  }, []),
  { id: TRADER_ID, name: 'Allen', stations: [], metBy: [TRADER_ID], portrait: 'trader-allen' },
];

/** Every id the RANGERS section counts as met (for the DEV code). */
export const ART_RANGER_IDS: readonly string[] = ART_RANGERS.flatMap((r) => r.metBy);
