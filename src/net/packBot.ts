/**
 * A player who packs by itself, for the pretend player and the tests: it
 * takes what it can for its own hikers, and presses SCAN when there's
 * nothing to take. Pure.
 */
import { canSpin, canTake, targets, type PackingState } from '../packing/logic';
import { canVote, seenBy, type PackAction } from '../packing/online';

export function packMove(
  s: PackingState,
  me: number,
  random: () => number = Math.random,
): PackAction | null {
  const seen = seenBy(s, me);
  const one = (list: readonly number[]) =>
    list[Math.min(list.length - 1, Math.floor(random() * list.length))];
  const reel = one(seen.reels.flatMap((_, i) => (canTake(seen, i) ? [i] : [])));
  const hiker = one(targets(seen));
  if (reel !== undefined && hiker !== undefined) return { do: 'take', reel, hiker };
  if (s.step === 'items') return canVote(s, me) && !s.online?.votes[me] ? { do: 'vote' } : null;
  return s.step === 'resources' && canSpin(seen) ? { do: 'scan' } : null;
}
