/**
 * The menu's map stills (46-menu-and-trail-passes.md, section 4.2): real
 * maps in `public/assets/menu/maps/`, each a webp with a JSON of its tile
 * centers. The JSONs are small and all load at once (every scene's length
 * comes from them); the pictures load one ahead and are decoded before they
 * show, at most two kept.
 */
import { asset } from '../../config/assets';
import { BALANCE } from '../../config/balance';
import type { MapMeta } from './menuPlan';

/** The title's loop: every picture but the Nightmare Lands'. */
export const MENU_STILLS: readonly string[] = BALANCE.ui.menu.maps;
/** Every biome with a picture: a hike slot shows its own, the Nightmare Lands' too. */
export const MAP_STILLS: readonly string[] = BALANCE.ui.menu.stills;

const metas = new Map<string, Promise<MapMeta | null>>();
const pictures = new Map<string, Promise<string | null>>();
const decoded = new Set<string>();

/** A still's tile centers. */
export function loadMeta(id: string): Promise<MapMeta | null> {
  let p = metas.get(id);
  if (!p) {
    p = fetch(asset(`menu/maps/${id}.json`))
      .then((r) => (r.ok ? (r.json() as Promise<MapMeta>) : null))
      .catch(() => null);
    metas.set(id, p);
  }
  return p;
}

/** These stills' tile centers, in order: the title's loop, unless told (missing ones left out). */
export async function loadAllMetas(ids: readonly string[] = MENU_STILLS): Promise<MapMeta[]> {
  const all = await Promise.all(ids.map(loadMeta));
  return all.filter((m): m is MapMeta => !!m);
}

/** A still's picture, decoded (its URL), or null if it can't load. */
export function loadPicture(id: string): Promise<string | null> {
  let p = pictures.get(id);
  if (!p) {
    const src = asset(`menu/maps/${id}.webp`);
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    p = img
      .decode()
      .then(() => {
        decoded.add(id);
        return src;
      })
      .catch(() => null);
    pictures.set(id, p);
  }
  return p;
}

/** Is this still's picture decoded? */
export const pictureReady = (id: string): boolean => decoded.has(id);

/** Keeps only these pictures decoded (the showing scene and the next). */
export function keepPictures(ids: readonly string[]): void {
  for (const id of [...pictures.keys()]) {
    if (ids.includes(id)) continue;
    pictures.delete(id);
    decoded.delete(id);
  }
}

/** While Who's Hiking is up: every JSON, and the first still's picture. */
export function preloadMenu(): void {
  void loadAllMetas();
  const first = MENU_STILLS[0];
  if (first) void loadPicture(first);
}

/** The menu is ready to show: its first still is decoded. */
export const menuReady = (): boolean => !!MENU_STILLS[0] && pictureReady(MENU_STILLS[0]);
