/**
 * The packing machine's pre-made sheets (59-injuries-slots-and-black-diamond.md,
 * section 7): every findable item has a cell on both, the pictures match
 * their maps, and a cell is drawn from the right place.
 */
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../../content/items';
import { PACK_TYPES, itemPool } from '../../packing/logic';
import {
  CAP_CELL,
  SHEET_CELL,
  SHEET_FILES,
  SHEET_MAPS,
  cellStyle,
  findableArtItems,
  sheetCell,
  type SheetKind,
} from './sheets';

const AGAIN =
  'open #debug-green-sheet on the dev server, press DOWNLOAD SHEET and DOWNLOAD MAP for both sheets, and save the four files into public/assets/items/green/';

const PNGS = import.meta.glob<string>('/public/assets/items/green/*.png', {
  eager: true,
  query: '?inline',
  import: 'default',
});

/** A PNG's width and height, from its header. */
function pngSize(dataUrl: string): { w: number; h: number } {
  const bytes = atob(dataUrl.slice(dataUrl.indexOf(',') + 1, dataUrl.indexOf(',') + 1 + 40));
  const at = (k: number) =>
    ((bytes.charCodeAt(k) << 24) |
      (bytes.charCodeAt(k + 1) << 16) |
      (bytes.charCodeAt(k + 2) << 8) |
      bytes.charCodeAt(k + 3)) >>>
    0;
  return { w: at(16), h: at(20) };
}

const KINDS: readonly SheetKind[] = ['green', 'thumb'];

describe('the packing sheets (59, section 7)', () => {
  it('findable items take in everything the reels can land on, all with art', () => {
    const ids = new Set(findableArtItems().map((i) => i.id));
    for (const t of PACK_TYPES) {
      for (const tier of [1, 2, 3] as const) {
        for (const id of itemPool(t, tier)) expect(ids.has(id), id).toBe(true);
      }
    }
    for (const { id, art } of findableArtItems()) expect(ITEMS[id]?.art, id).toBe(art);
  });

  it('every findable item has a cell on both sheets', () => {
    for (const kind of KINDS) {
      const map = SHEET_MAPS[kind];
      expect(map, `${SHEET_FILES[kind].json} is missing: ${AGAIN}`).not.toBeNull();
      const missing = findableArtItems()
        .map((i) => i.id)
        .filter((id) => map?.items[id] === undefined);
      expect(missing, `${SHEET_FILES[kind].json} has no cell for these: ${AGAIN}`).toEqual([]);
    }
    expect(SHEET_MAPS.green?.items[CAP_CELL], `the cap: ${AGAIN}`).toBeDefined();
  });

  it('each picture matches its map: the cell size, the grid and one cell each', () => {
    for (const kind of KINDS) {
      const map = SHEET_MAPS[kind];
      const png = PNGS[`/public/assets/items/green/${SHEET_FILES[kind].png}`];
      expect(png, `${SHEET_FILES[kind].png} is missing: ${AGAIN}`).toBeTruthy();
      if (!map || !png) continue;
      expect(map.cell).toBe(SHEET_CELL[kind]);
      expect(pngSize(png), `${SHEET_FILES[kind].png} and its map disagree: ${AGAIN}`).toEqual({
        w: map.columns * map.cell,
        h: map.rows * map.cell,
      });
      const cells = Object.values(map.items);
      expect(new Set(cells).size).toBe(cells.length);
      for (const c of cells) {
        expect(Number.isInteger(c) && c >= 0 && c < map.columns * map.rows).toBe(true);
      }
    }
  });

  it('a cell fills its box from the right place on the sheet', () => {
    const map = { cell: 42, columns: 16, rows: 10, hash: 'x', items: {} };
    expect(cellStyle(map, 'a.png', 0)).toMatchObject({
      backgroundImage: 'url(a.png)',
      backgroundSize: '1600% 1000%',
      backgroundPosition: '0% 0%',
    });
    expect(cellStyle(map, 'a.png', 15).backgroundPosition).toBe('100% 0%');
    expect(cellStyle(map, 'a.png', 16 * 9 + 3).backgroundPosition).toBe('20% 100%');
    expect(cellStyle({ ...map, rows: 1 }, 'a.png', 2).backgroundPosition).toBe(
      '13.333333333333334% 0%',
    );
  });

  it('draws an item from its sheet, with the hash so an old sheet is never used', () => {
    const first = findableArtItems()[0]?.id ?? '';
    const style = sheetCell('green', first);
    expect(String(style?.backgroundImage)).toContain(
      `items/green/items-green.png?v=${SHEET_MAPS.green?.hash}`,
    );
    expect(sheetCell('thumb', 'notAnItem')).toBeNull();
  });
});
