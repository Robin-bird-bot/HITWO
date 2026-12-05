/**
 * Resource Memory's demo bot: it remembers most of what it sees (the
 * preview and every flip), plays a known pair when it has one, and
 * otherwise turns over a card it hasn't seen. It forgets now and then, and
 * follows the swaps (losing track of one now and then). In the dark the
 * screen's flashlight follows its flips.
 */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { faceUp, type ResourceMemoryState } from './logic';
import { playing } from '../quick/turns';

export function resourceMemoryBot(
  s: ResourceMemoryState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): number | null {
  if (s.over || !playing(s.turns)) return null;
  // A new deal: a fresh memory.
  const dealKey = `${s.turns.at}`;
  if (mem.deal !== dealKey) {
    mem.deal = dealKey;
    mem.seen = {};
    mem.swaps = 0;
  }
  const seen = mem.seen as Record<number, number>;
  // It follows the swaps (from Tier III), now and then losing track of one.
  for (let k = (mem.swaps as number | undefined) ?? 0; k < s.swapsDone; k++) {
    const [a, b] = s.swaps[k]!;
    const pa = seen[a];
    const pb = seen[b];
    delete seen[a];
    delete seen[b];
    if (nextFloat(rng) < 0.15) continue;
    if (pb !== undefined) seen[a] = pb;
    if (pa !== undefined) seen[b] = pa;
  }
  mem.swaps = s.swapsDone;
  // What's face up is seen (the preview: most of it).
  s.cards.forEach((c, pos) => {
    if (
      faceUp(s, pos) &&
      seen[pos] === undefined &&
      nextFloat(rng) < (s.phase === 'preview' ? 0.02 : 0.9)
    )
      seen[pos] = c.pair;
  });
  if (s.phase !== 'play') return null;
  if (time < ((mem.next as number | undefined) ?? 0)) return null;
  mem.next = time + 0.45 + nextFloat(rng) * 0.35;
  const open = s.cards.map((_, pos) => pos).filter((pos) => !faceUp(s, pos));
  const first = s.up[0];
  if (first !== undefined) {
    const pair = s.cards[first]!.pair;
    const known = open.find((pos) => seen[pos] === pair);
    if (known !== undefined) return known;
    const fresh = open.filter((pos) => seen[pos] === undefined);
    return (fresh.length ? fresh : open)[
      Math.floor(nextFloat(rng) * (fresh.length || open.length))
    ]!;
  }
  // A pair it knows of.
  for (const a of open)
    for (const b of open) if (a < b && seen[a] !== undefined && seen[a] === seen[b]) return a;
  const fresh = open.filter((pos) => seen[pos] === undefined);
  const from = fresh.length ? fresh : open;
  return from[Math.floor(nextFloat(rng) * from.length)] ?? null;
}
