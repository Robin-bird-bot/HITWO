/**
 * An extreme space's tag on its card and pop-up (49-tutorial-gallery-and-rewards.md,
 * section 7; the words are 49-game-text.md's `space:extreme:tag`).
 */
import type { OpenChallenge } from '../../engine';

/** "EXTREME · +3 TIERS"; just "EXTREME" when the cap at Tier V left nothing to add. */
export function extremeTag(
  open: Pick<OpenChallenge, 'special' | 'extraTiers'> | undefined,
): string | undefined {
  if (open?.special !== 'extreme') return undefined;
  const n = open.extraTiers ?? 0;
  if (n <= 0) return 'EXTREME';
  return `EXTREME · +${n} ${n === 1 ? 'TIER' : 'TIERS'}`;
}
