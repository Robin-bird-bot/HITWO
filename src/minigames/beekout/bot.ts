/**
 * Honey Beekout's demo bot: follows the lowest bee coming down and meets it
 * off-center to send it toward a honey brick (a little off, like a person),
 * or catches a falling jar when no bee is near.
 */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { BALANCE } from '../../config/balance';
import { playing, type BeekoutState } from './logic';

const BK = BALANCE.minigames.beekout;

export function beekoutBot(
  s: BeekoutState,
  mem: Record<string, unknown>,
  rng: RngState,
): { x: number } | 'launch' | null {
  if (!playing(s)) return null;
  if (s.bees.some((b) => b.held)) return nextFloat(rng) < 0.02 ? 'launch' : null;
  const coming = s.bees.filter((b) => b.vy > 0).sort((a, b) => b.y - a.y)[0];
  const jar = [...s.jars].sort((a, b) => b.y - a.y)[0];
  const timeTo = (y: number, vy: number) => (BK.paddleY - y) / Math.max(1, vy);
  let x = s.paddle;
  if (coming && (!jar || timeTo(coming.y, coming.vy) < timeTo(jar.y, BK.jarSpeed) + 0.3)) {
    // Where it'll be when it gets down (walls ignored), a bit off.
    const t = timeTo(coming.y, coming.vy);
    x = coming.x + coming.vx * t;
    while (x < BK.field.left || x > BK.field.right)
      x = x < BK.field.left ? 2 * BK.field.left - x : 2 * BK.field.right - x;
    // Aim: the dipper's angle (up to 60° at its ends) toward the nearest honey brick.
    const honey = s.blocks
      .filter((b) => b.kind === 'honey' && b.hits > 0)
      .map((b) => ({ x: b.x + BK.block.w / 2, y: b.y + BK.block.h }))
      .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
    const want = honey
      ? Math.max(-1, Math.min(1, Math.atan2(honey.x - x, BK.paddleY - honey.y) / (Math.PI / 3)))
      : 0;
    if (mem.off === undefined || nextFloat(rng) < 0.02) mem.off = (nextFloat(rng) - 0.5) * 0.5;
    const off = Math.max(-0.9, Math.min(0.9, want + (mem.off as number)));
    x -= (off * s.paddleW) / 2;
  } else if (jar) x = jar.x;
  // It can only move so fast.
  const step = BK.paddleSpeed / 60;
  return { x: s.paddle + Math.max(-step, Math.min(step, x - s.paddle)) };
}
