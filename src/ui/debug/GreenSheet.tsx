/**
 * #debug-green-sheet (dev, or the live site with ?debug): makes the packing
 * machine's sheets (59-injuries-slots-and-black-diamond.md, section 7) with
 * the game's own code, so the look can't drift. Every findable item's art in
 * LCD greens (from its pixel version where there is one, section 15) packed
 * into one picture, and the cabinet's color thumbnails the same way. Save
 * each with its map into public/assets/items/green/ (the test in
 * src/ui/packing/sheets.test.ts asks for this when an item is missing).
 */
import { useEffect, useState } from 'react';
import { ASSETS } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import { greenCanvas, thumbCanvas } from '../packing/greenify';
import {
  CAP_CELL,
  SHEET_CELL,
  SHEET_FILES,
  findableArtItems,
  type SheetKind,
  type SheetMap,
} from '../packing/sheets';
import map from './DebugMap.module.css';
import styles from './GreenSheet.module.css';

interface Made {
  png: string;
  map: SheetMap;
  /** Items whose art didn't load (left out of the sheet). */
  missing: string[];
}

const load = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/** A short hash of a string (FNV-1a), for the sheet's cache-busting `?v=`. */
function hashOf(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

/** Draws each picture into its cell, left to right, top to bottom. */
async function makeSheet(kind: SheetKind): Promise<Made> {
  const cell = SHEET_CELL[kind];
  const columns = BALANCE.packing.sheets.columns;
  const entries: { id: string; src: string }[] = findableArtItems().map(({ id, art }) => ({
    id,
    src: kind === 'green' ? ASSETS.itemPixelSource(art) : ASSETS.itemArt(art),
  }));
  if (kind === 'green') entries.push({ id: CAP_CELL, src: ASSETS.icons.acornCaps });
  const pictures = await Promise.all(entries.map((e) => load(e.src)));
  const drawn: { id: string; canvas: HTMLCanvasElement }[] = [];
  const missing: string[] = [];
  entries.forEach((e, k) => {
    const img = pictures[k];
    const canvas = img
      ? kind === 'green'
        ? greenCanvas(img, cell)
        : thumbCanvas(img, cell)
      : null;
    if (canvas) drawn.push({ id: e.id, canvas });
    else missing.push(e.id);
  });
  const rows = Math.max(1, Math.ceil(drawn.length / columns));
  const sheet = document.createElement('canvas');
  sheet.width = columns * cell;
  sheet.height = rows * cell;
  const g = sheet.getContext('2d');
  const items: Record<string, number> = {};
  drawn.forEach(({ id, canvas }, k) => {
    g?.drawImage(canvas, (k % columns) * cell, Math.floor(k / columns) * cell);
    items[id] = k;
  });
  const png = sheet.toDataURL('image/png');
  return { png, map: { cell, columns, rows, hash: hashOf(png), items }, missing };
}

const kb = (dataUrl: string) =>
  Math.round(((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75) / 1024);

function save(href: string, name: string) {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  a.click();
}

const mapText = (m: SheetMap) => `${JSON.stringify(m, null, 2)}\n`;

function SheetPanel({ kind, made }: { kind: SheetKind; made: Made | null }) {
  const files = SHEET_FILES[kind];
  return (
    <section className={styles.panel} data-sheet={kind} data-ready={made ? 'yes' : 'no'}>
      <h2 className={map.subheading}>
        {kind === 'green' ? 'Greens (TrailMate)' : 'Thumbnails (cabinet)'} · {files.png}
      </h2>
      {made ? (
        <>
          <p className={styles.note}>
            {Object.keys(made.map.items).length} cells of {made.map.cell} px, {made.map.columns} a
            row, {made.map.rows} rows · about {kb(made.png)} KB
            {made.missing.length > 0 && <> · art didn’t load: {made.missing.join(', ')}</>}
          </p>
          <div className={styles.buttons}>
            <button type="button" className={map.button} onClick={() => save(made.png, files.png)}>
              DOWNLOAD SHEET
            </button>
            <button
              type="button"
              className={map.button}
              onClick={() =>
                save(
                  `data:application/json;charset=utf-8,${encodeURIComponent(mapText(made.map))}`,
                  files.json,
                )
              }
            >
              DOWNLOAD MAP
            </button>
          </div>
          <img
            className={kind === 'green' ? styles.green : styles.thumb}
            src={made.png}
            alt={files.png}
            data-png={kind}
          />
          <pre className={styles.map} data-map={kind}>
            {mapText(made.map)}
          </pre>
        </>
      ) : (
        <p className={styles.note}>Making…</p>
      )}
    </section>
  );
}

export function GreenSheet() {
  const [made, setMade] = useState<Partial<Record<SheetKind, Made>>>({});
  useEffect(() => {
    let live = true;
    for (const kind of ['green', 'thumb'] as const) {
      void makeSheet(kind).then((m) => {
        if (live) setMade((all) => ({ ...all, [kind]: m }));
      });
    }
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className={map.page}>
      <header className={map.header}>
        <h1 className={map.title}>Packing sheets</h1>
        <span className={styles.note}>
          Save each file into public/assets/items/green/, then commit them.
        </span>
      </header>
      <div className={styles.body}>
        <SheetPanel kind="green" made={made.green ?? null} />
        <SheetPanel kind="thumb" made={made.thumb ?? null} />
      </div>
    </div>
  );
}
