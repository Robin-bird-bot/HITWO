/**
 * Which poster a card shows (49-tutorial-gallery-and-rewards.md, section
 * 8.1): its version's poster, else the card's poster, else its old art, else
 * the placeholder. A real poster always wins over old art. The placeholder
 * path is the card's own under `public/assets/posters/<id>.webp`, which the
 * poster falls back from when the file isn't there, so new files drop in
 * once they're listed in `content/posters.ts`.
 */
import { asset, cardArt } from '../../config/assets';
import { posterKeyOf } from '../../content/posters';
import { versionOf } from '../../engine/challenges/minigame';
import type { ChallengeDef } from '../../engine/challenges/types';

/**
 * Which file a poster is drawn from (71-phone-select-and-audit.md, section
 * 2): `'thumb'`, the 400 × 600 copy, for posters drawn small (the
 * Infoboard's pins, the galleries' tiles); `'full'`, the 1200 × 1800
 * original, for a poster being read (the reveal, the pop-ups, the
 * Binoculars, the big views).
 */
export type PosterSize = 'thumb' | 'full';

/** The posters that have a thumb on disk (public/assets/posters/thumb/), read when the game is built. */
const THUMBS = new Set(
  Object.keys(import.meta.glob('/public/assets/posters/thumb/*.webp')).map((path) =>
    path.slice(path.lastIndexOf('/') + 1, -'.webp'.length),
  ),
);

/** A poster's file at this size; a missing thumb falls back to the full file. */
function posterAt(name: string, size: PosterSize): string {
  return size === 'thumb' && THUMBS.has(name)
    ? asset(`posters/thumb/${name}.webp`)
    : asset(`posters/${name}.webp`);
}

/** The card's own poster path, which may not exist yet. */
export const ownPoster = (id: string, size: PosterSize = 'full'): string => posterAt(id, size);

/** A poster file by its key (`crossing--road`, `honey-beekout`). */
export const posterFile = (key: string, size: PosterSize = 'full'): string => posterAt(key, size);

/** The card's real poster on a tile (its version's, else its own), if it has one. */
export function realPoster(
  card: { readonly id: string; readonly minigame?: ChallengeDef['minigame'] },
  version?: number,
  size: PosterSize = 'full',
): string | undefined {
  const key = posterKeyOf(card, version);
  return key ? posterFile(key, size) : undefined;
}

/**
 * A card's picture in a wide frame (cost-card windows, the binoculars, the
 * debug list): its real poster when it has one, else its old art, else none.
 */
export function cardPicture(
  card: {
    readonly id: string;
    readonly kind: string;
    readonly art?: boolean;
    readonly artFile?: string;
    readonly minigame?: ChallengeDef['minigame'];
  },
  version?: number,
  size: PosterSize = 'full',
): string | undefined {
  return realPoster(card, version, size) ?? (card.art ? cardArt(card) : undefined);
}

export function posterFor(card: ChallengeDef, version?: number, size: PosterSize = 'full'): string {
  const real = realPoster(card, version, size);
  if (real) return real;
  if (card.art) {
    const own = versionOf(card, version)?.artFile;
    return cardArt({ ...card, ...(own ? { artFile: own } : {}) });
  }
  return ownPoster(card.id, size);
}

/** A seeded number in [0, 1) from a string and an index (the placeholder's topo lines). */
function noise(seed: string, i: number): number {
  let h = 2166136261 ^ i;
  for (let k = 0; k < seed.length; k++) h = Math.imul(h ^ seed.charCodeAt(k), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * The placeholder's faint topo lines: rings of wobbly contours around two
 * hills, the same every time for a card (a 200 × 300 box).
 */
export function topoPaths(seed: string): string[] {
  const out: string[] = [];
  for (let hill = 0; hill < 2; hill++) {
    const cx = 40 + noise(seed, hill * 7) * 120;
    const cy = hill === 0 ? 70 + noise(seed, 1) * 50 : 190 + noise(seed, 2) * 60;
    for (let ring = 1; ring <= 6; ring++) {
      const r = ring * 17;
      const pts: [number, number][] = [];
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const wob = 1 + (noise(seed, hill * 100 + k) - 0.5) * 0.35;
        pts.push([cx + Math.cos(a) * r * wob, cy + Math.sin(a) * r * 1.2 * wob]);
      }
      // A smooth closed curve: through the midpoints, bending at each point.
      const mid = (i: number) => {
        const [ax, ay] = pts[i % 12]!;
        const [bx, by] = pts[(i + 1) % 12]!;
        return `${((ax + bx) / 2).toFixed(1)},${((ay + by) / 2).toFixed(1)}`;
      };
      const at = (i: number) => pts[i % 12]!.map((n) => n.toFixed(1)).join(',');
      let d = `M${mid(11)}`;
      for (let k = 0; k < 12; k++) d += ` Q${at(k)} ${mid(k)}`;
      out.push(`${d} Z`);
    }
  }
  return out;
}
