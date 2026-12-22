/**
 * The Geocache window's words (76-game-text.md, "The Geocache"): the line
 * under the title, and each opener's word in the row at the bottom.
 */
import type { GeoCacheOffer } from '../../engine';
import { geoCacheDone, nextOpener, pickers } from '../../engine/challenges/geoCache';

/** The line under the title (76-game-text.md). */
export function geoCacheLine(offer: GeoCacheOffer): string {
  const n = offer.capsules.length;
  const m = offer.openers.length;
  const tail = 'Fewer hikers, better finds.';
  if (geoCacheDone(offer)) return 'Every capsule is open.';
  if (m === 1 && n === 1) return `1 capsule, and you’re alone here. ${tail}`;
  if (m === 1) return `${n} capsules, and you’re alone here: you open one. ${tail}`;
  if (n === 1) return `1 capsule for ${m} hikers here. The first in line opens it. ${tail}`;
  return `${n} capsules for ${m} hikers here. Each one opens one. ${tail}`;
}

/** Each opener's word in the row at the bottom. */
export function openerWord(
  offer: GeoCacheOffer,
  id: string,
): 'PICKING' | 'NEXT' | 'DONE' | 'NONE LEFT' {
  if (!pickers(offer).includes(id)) return 'NONE LEFT';
  const capsule = offer.capsules.find((c) => c.openedBy === id);
  if (capsule) return capsule.givenTo ? 'DONE' : 'PICKING';
  return nextOpener(offer) === id ? 'PICKING' : 'NEXT';
}
