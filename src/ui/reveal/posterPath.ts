/**
 * Which poster a card shows (47-opportunities-and-new-challenges.md, section
 * 10): Wyatt's painted poster, else the card's old art, else its own path
 * under `public/assets/posters/<id>.webp`. That last one falls back to the
 * placeholder poster when the file isn't there, so Wyatt's files drop in
 * with no code change.
 */
import { asset, cardArt } from '../../config/assets';
import { POSTERS } from '../../content/minigameChallenges';
import { versionOf } from '../../engine/challenges/minigame';
import type { ChallengeDef } from '../../engine/challenges/types';

/** The card's own poster path, which may not exist yet. */
export const ownPoster = (id: string): string => asset(`posters/${id}.webp`);

export function posterFor(card: ChallengeDef, version?: number): string {
  const painted = POSTERS[card.id];
  if (painted) return painted;
  if (card.art) {
    const own = versionOf(card, version)?.artFile;
    return cardArt({ ...card, ...(own ? { artFile: own } : {}) });
  }
  return ownPoster(card.id);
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
