/**
 * Resource Memory's demo bot: it remembers most of what it sees (the
 * preview and every flip), plays a known pair when it has one, and
 * otherwise turns over a card it hasn't seen. It forgets now and then.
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
  }
  const seen = mem.seen as Record<number, number>;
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
