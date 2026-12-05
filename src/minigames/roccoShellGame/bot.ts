/**
 * Rocco's Shell Game's demo bot: it follows the biggest prize through the
 * shuffle. If Rocco hauls that one off, it picks at random from the bins
 * still there. It waits a moment before picking, like a player would.
 */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { current, playing } from '../quick/turns';
import { takenAt } from '../raccoonShuffle/logic';
import type { ShellGameState } from './logic';

const RANK = { big: 3, medium: 2, small: 1 } as const;

export function shellGameBot(
  s: ShellGameState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): number | null {
  if (s.over || !playing(s.turns)) return null;
  // A new turn: follow the biggest prize (by bin id: it keeps it through the swaps).
  const turn = `${current(s.turns)}:${s.bins.map((b) => (b.card ? 1 : 0)).join('')}`;
  if (mem.turn !== turn) {
    const best = [...s.bins]
      .filter((b) => b.card)
      .sort((a, b) => RANK[b.card?.size ?? 'small'] - RANK[a.card?.size ?? 'small'])[0];
    mem.turn = turn;
    mem.follow = best?.id ?? 0;
    mem.at = undefined;
  }
  if (s.phase !== 'pick') return null;
  if (mem.at === undefined) mem.at = time + 0.5 + nextFloat(rng) * 0.4;
  if (time < (mem.at as number)) return null;
  const slot = s.slots.indexOf(mem.follow as number);
  if (slot >= 0 && !takenAt(s, slot)) return slot;
  // Its bin was hauled off: any bin still there.
  const left = s.slots.map((_, k) => k).filter((k) => !takenAt(s, k));
  return left[Math.floor(nextFloat(rng) * left.length)] ?? null;
}
