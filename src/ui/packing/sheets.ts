/**
 * The packing machine's pre-made sheets (59-injuries-slots-and-black-diamond.md,
 * section 7): every findable item in LCD greens (TrailMate) and as a small
 * color thumbnail (the cabinet), each packed into one image, made in the
 * browser by the game's own code on `#debug-green-sheet` and saved to
 * public/assets/items/green/. The reels draw a cell of the sheet instead of
 * working anything out mid-spin; an item missing from a sheet (one added
 * since) falls back to making its picture on the spot.
 */
import type { CSSProperties } from 'react';
import { asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { OFFERED_ITEMS } from '../../content/items';
import { GREEN_PX } from './greenify';

/** A sheet's map: its cells' size and layout, and each item's cell (0 is the top left). */
export interface SheetMap {
  /** A cell's size in pixels. */
  cell: number;
  columns: number;
  rows: number;
  /** A short hash of the picture, so a browser never pairs a new map with an old sheet. */
  hash: string;
  /** Item id (and `cap` on the greens sheet) to its cell. */
  items: Readonly<Record<string, number>>;
}

export type SheetKind = 'green' | 'thumb';

export const SHEET_FILES: Readonly<Record<SheetKind, { png: string; json: string }>> = {
  green: { png: 'items-green.png', json: 'items-green.json' },
  thumb: { png: 'items-thumb.png', json: 'items-thumb.json' },
};

/** The acorn cap's cell on the greens sheet (the caps in TrailMate's bundles). */
export const CAP_CELL = 'cap';

/** The cell sizes: the greens at TrailMate's size, the thumbnails at the cabinet's. */
export const SHEET_CELL: Readonly<Record<SheetKind, number>> = {
  green: GREEN_PX,
  thumb: BALANCE.packing.sheets.thumbPx,
};

/**
 * Findable items: every offered item scavenging can find (any type, any
 * tier), which takes in every item the packing machine's reels can land on.
 * Never event-only items (`notFound`), switched-off ones, or Presents. Only
 * items with art; sorted by id so the sheet stays in the same order.
 */
export function findableArtItems(): { id: string; art: string }[] {
  return OFFERED_ITEMS.filter((d) => !d.notFound && d.art)
    .map((d) => ({ id: d.id, art: d.art as string }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

// The maps are small, so they come with the code; the pictures load on their own.
const MAPS = import.meta.glob<SheetMap>('/public/assets/items/green/*.json', {
  eager: true,
  import: 'default',
});
const mapOf = (kind: SheetKind): SheetMap | null =>
  MAPS[`/public/assets/items/green/${SHEET_FILES[kind].json}`] ?? null;

export const SHEET_MAPS: Readonly<Record<SheetKind, SheetMap | null>> = {
  green: mapOf('green'),
  thumb: mapOf('thumb'),
};

/** A sheet's picture, with its hash so a new sheet is never read from an old cache. */
export function sheetUrl(kind: SheetKind): string | null {
  const map = SHEET_MAPS[kind];
  return map ? `${asset(`items/green/${SHEET_FILES[kind].png}`)}?v=${map.hash}` : null;
}

/** Where a cell is, as CSS that fills any box with it. Pure, for tests. */
export function cellStyle(map: SheetMap, url: string, index: number): CSSProperties {
  const col = index % map.columns;
  const row = Math.floor(index / map.columns);
  const at = (k: number, n: number) => (n > 1 ? (k / (n - 1)) * 100 : 0);
  return {
    backgroundImage: `url(${url})`,
    backgroundSize: `${map.columns * 100}% ${map.rows * 100}%`,
    backgroundPosition: `${at(col, map.columns)}% ${at(row, map.rows)}%`,
    backgroundRepeat: 'no-repeat',
  };
}

const styles = new Map<string, CSSProperties | null>();

/** An item's cell on a sheet, as CSS (null: not on it, so make it the old way). */
export function sheetCell(kind: SheetKind, id: string): CSSProperties | null {
  const key = `${kind}:${id}`;
  const hit = styles.get(key);
  if (hit !== undefined) return hit;
  const map = SHEET_MAPS[kind];
  const url = sheetUrl(kind);
  const index = map?.items[id];
  const style = map && url && index !== undefined ? cellStyle(map, url, index) : null;
  styles.set(key, style);
  return style;
}

const held: HTMLImageElement[] = [];

/**
 * Loads (and decodes) both sheets ahead of time, once: hiker select calls it,
 * so the first spin finds them ready.
 */
export function preloadSheets(): void {
  if (held.length || typeof Image === 'undefined') return;
  for (const kind of ['green', 'thumb'] as const) {
    const url = sheetUrl(kind);
    if (!url) continue;
    const img = new Image();
    img.src = url;
    img.decode().catch(() => {});
    held.push(img);
  }
}
