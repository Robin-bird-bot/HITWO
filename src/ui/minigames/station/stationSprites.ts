/**
 * The stations' pixel art on screen (57-minigame-changes.md, section 2.4):
 * the sprite sheet (`minigames/station/station-sprites.png`, and where each
 * sprite is on it), loaded with the game's other minigame art; the floor
 * layer baked once a plan and look into a picture; and a furniture piece as
 * its own sprite. Until the sheet loads (or if it can't), the scene draws
 * the flat look it had before.
 */
import { useSyncExternalStore } from 'react';
import { asset } from '../../../config/assets';
import { CELL_PX, floorArt, type StationLook } from '../../../minigames/station/art';
import type { Plan } from '../../../minigames/station/plan';

/** A sprite's place on the sheet (pixels). */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface StationSprites {
  sheet: HTMLImageElement;
  url: string;
  width: number;
  height: number;
  atlas: Readonly<Record<string, Box>>;
}

const SHEET = asset('minigames/station/station-sprites.png');
const ATLAS = asset('minigames/station/station-sprites.json');

let loaded: StationSprites | null = null;
let loading = false;
const listeners = new Set<() => void>();

const isBox = (v: unknown): v is Box =>
  typeof v === 'object' &&
  v !== null &&
  ['x', 'y', 'w', 'h'].every((k) => typeof (v as Record<string, unknown>)[k] === 'number');

/** The sheet's atlas from its JSON, keeping only well-formed boxes. */
export function readAtlas(raw: unknown): Record<string, Box> {
  const out: Record<string, Box> = {};
  if (typeof raw !== 'object' || raw === null) return out;
  for (const [name, box] of Object.entries(raw)) if (isBox(box)) out[name] = box;
  return out;
}

function load() {
  if (loaded || loading || typeof Image === 'undefined' || typeof fetch === 'undefined') return;
  loading = true;
  const img = new Image();
  const picture = new Promise<HTMLImageElement>((done, fail) => {
    img.onload = () => done(img);
    img.onerror = fail;
  });
  img.src = SHEET;
  const atlas = fetch(ATLAS).then((r) => (r.ok ? r.json() : Promise.reject(new Error(ATLAS))));
  Promise.all([picture, atlas]).then(
    ([sheet, raw]) => {
      loaded = {
        sheet,
        url: SHEET,
        width: sheet.naturalWidth,
        height: sheet.naturalHeight,
        atlas: readAtlas(raw),
      };
      loading = false;
      for (const l of listeners) l();
    },
    () => {
      // The flat look stays; a later station tries again.
      loading = false;
    },
  );
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  load();
  return () => listeners.delete(listener);
}

/** The sprite sheet once it's loaded (null until then, and when drawn off screen). */
export function useStationSprites(): StationSprites | null {
  return useSyncExternalStore(
    subscribe,
    () => loaded,
    () => null,
  );
}

const baked = new WeakMap<Plan, Partial<Record<StationLook, string | null>>>();

/** The floor layer of a plan in a look, as a picture (made once; null where a canvas can't be had). */
export function bakedFloor(plan: Plan, look: StationLook, sprites: StationSprites): string | null {
  const mine = baked.get(plan) ?? {};
  if (look in mine) return mine[look] ?? null;
  let url: string | null = null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = plan.cols * CELL_PX;
    canvas.height = plan.rows * CELL_PX;
    const c = canvas.getContext('2d');
    if (c) {
      c.imageSmoothingEnabled = false;
      for (const d of floorArt(plan, look).draws) {
        const b = sprites.atlas[d.name];
        if (b) c.drawImage(sprites.sheet, b.x, b.y, b.w, b.h, d.x, d.y, b.w, b.h);
      }
      url = canvas.toDataURL();
    }
  } catch {
    url = null;
  }
  baked.set(plan, { ...mine, [look]: url });
  return url;
}
