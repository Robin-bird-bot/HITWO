/**
 * Where hats sit on each portrait (55-medium-fixes-caps-and-the-shop.md,
 * section 17.2), kept with the portrait in `portraits.json` as `hat`:
 *
 * - `head`: a list of `[x, y, width, tilt]`, the top middle of each head
 *   (Boss & Gracie have two), as shares of the 750 × 620 picture (width as a
 *   share of its width), tilt in degrees;
 * - `eyes`: `[x, y, width, tilt]`, the middle of the eyes and how wide the
 *   sunglasses sit.
 *
 * The Hat Fitter's SAVE keeps a portrait's anchors in this browser's local
 * storage at once; they win over the file until they're pasted into it
 * (COPY JSON), so a fix shows everywhere straight away. Saves count only in
 * debug mode (where the Fitter is), and USE THE FILE'S FIT drops one, so a
 * fit that has since landed in the file can't hide later changes to it.
 */
import { useSyncExternalStore } from 'react';
import { ROSTER_BY_ID } from '../../content/roster';
import { debugEnabled } from '../debug/debugEnabled';

/** `[x, y, width, tilt]`: shares of the picture, and degrees. */
export type Anchor = [number, number, number, number];

export interface HatAnchors {
  head: Anchor[];
  eyes: Anchor;
}

interface PortraitEntry {
  hiker: string;
  faceY: number;
  hat?: HatAnchors;
}

type PortraitsJson = Record<string, PortraitEntry>;
const JSON_FILES = import.meta.glob<PortraitsJson>('/public/assets/portraits/portraits.json', {
  eager: true,
  import: 'default',
});

/** portraits.json as it is in the repo. */
export const PORTRAITS_JSON: Readonly<PortraitsJson> = Object.values(JSON_FILES)[0] ?? {};

const isAnchor = (v: unknown): v is Anchor =>
  Array.isArray(v) && v.length === 4 && v.every((n) => typeof n === 'number' && Number.isFinite(n));

const isAnchors = (v: unknown): v is HatAnchors => {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return Array.isArray(o.head) && o.head.length > 0 && o.head.every(isAnchor) && isAnchor(o.eyes);
};

/** The anchors in portraits.json, by file name without `.png`. */
export const SEED_ANCHORS: Readonly<Record<string, HatAnchors>> = Object.fromEntries(
  Object.entries(PORTRAITS_JSON).flatMap(([file, v]) =>
    isAnchors(v.hat) ? [[file.replace(/\.png$/, ''), v.hat]] : [],
  ),
);

/** A hiker's portrait file (no `.png`), if they have one. */
export const portraitFileOf = (hikerId: string): string | undefined =>
  ROSTER_BY_ID.get(hikerId)?.portrait;

// ------------------------------------------------------------ the Hat Fitter's saves

export const HAT_ANCHORS_KEY = 'hike-in-the-woods/hat-anchors';

function storage(): Storage | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

function readSaved(): Record<string, HatAnchors> {
  try {
    const raw = storage()?.getItem(HAT_ANCHORS_KEY);
    const v: unknown = raw ? JSON.parse(raw) : null;
    if (!v || typeof v !== 'object') return {};
    return Object.fromEntries(Object.entries(v).filter(([, a]) => isAnchors(a))) as Record<
      string,
      HatAnchors
    >;
  } catch {
    return {};
  }
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;
const round1 = (n: number) => Math.round(n * 10) / 10;
/** Three places for shares, one for degrees: what the file keeps. */
const tidy = (a: Anchor): Anchor => [round3(a[0]), round3(a[1]), round3(a[2]), round1(a[3])];

let saved: Record<string, HatAnchors> = debugEnabled() ? readSaved() : {};
const listeners = new Set<() => void>();

/** A portrait's anchors: the Hat Fitter's save if there is one, else portraits.json's. */
export const anchorsOf = (file: string): HatAnchors | undefined =>
  saved[file] ?? SEED_ANCHORS[file];

/** Every portrait's anchors, the saves over the file's. */
export const allAnchors = (): Record<string, HatAnchors> => ({ ...SEED_ANCHORS, ...saved });

/** The Hat Fitter's SAVE: kept in local storage at once, and shown everywhere. */
export function saveAnchors(file: string, anchors: HatAnchors): void {
  keep({ ...saved, [file]: { head: anchors.head.map(tidy), eyes: tidy(anchors.eyes) } });
}

/** Has the Hat Fitter a save for this portrait (one that wins over the file)? */
export const hasSavedAnchors = (file: string): boolean => file in saved;

/** USE THE FILE'S FIT: drops a portrait's save, so portraits.json's anchors show again. */
export function dropSavedAnchors(file: string): void {
  if (!(file in saved)) return;
  const rest = { ...saved };
  delete rest[file];
  keep(rest);
}

function keep(next: Record<string, HatAnchors>): void {
  saved = next;
  try {
    storage()?.setItem(HAT_ANCHORS_KEY, JSON.stringify(saved));
  } catch {
    // Storage full or blocked: the change still shows until the page reloads.
  }
  listeners.forEach((l) => l());
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** A portrait's anchors, kept up to date with the Hat Fitter's saves. */
export function useHatAnchors(file: string | undefined): HatAnchors | undefined {
  const get = () => (file ? anchorsOf(file) : undefined);
  return useSyncExternalStore(subscribe, get, get);
}

/**
 * COPY JSON: the whole of portraits.json with every portrait's anchors as
 * they are now (one line per portrait's `hat`), to paste over the file.
 */
export function portraitsJsonText(anchors: Readonly<Record<string, HatAnchors>>): string {
  const files = Object.keys(PORTRAITS_JSON);
  const lines = files.map((file, i) => {
    const entry = PORTRAITS_JSON[file]!;
    const a = anchors[file.replace(/\.png$/, '')];
    const fields = [`  "hiker": ${JSON.stringify(entry.hiker)}`, `  "faceY": ${entry.faceY}`];
    if (a) {
      const hat = { head: a.head.map(tidy), eyes: tidy(a.eyes) };
      fields.push(`  "hat": ${JSON.stringify(hat).replace(/,/g, ', ').replace(/:/g, ': ')}`);
    }
    return ` ${JSON.stringify(file)}: {\n${fields.join(',\n')}\n }${i < files.length - 1 ? ',' : ''}`;
  });
  return `{\n${lines.join('\n')}\n}\n`;
}
