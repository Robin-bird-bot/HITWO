/**
 * Firefly Catch's demo bot: it picks a firefly (the golden one if there is
 * one, else the nearest), drifts the ring after it, and taps when one is
 * near the ring's middle. Now and then it taps a little too early.
 */
import { nextFloat } from '../../engine/rng';
import type { RngState } from '../../engine/types';
import { playing } from '../quick/turns';
import type { FireflyState } from './logic';

export type FireflyMove = { aim: { x: number; y: number } } | 'tap';

export function fireflyBot(
  s: FireflyState,
  mem: Record<string, unknown>,
  rng: RngState,
  time: number,
): FireflyMove | null {
  if (s.over || !playing(s.turns)) return null;
  const d = (f: { x: number; y: number }) => Math.hypot(f.x - s.ringAt.x, f.y - s.ringAt.y);
  if (time >= ((mem.next as number | undefined) ?? 0)) {
    const near = s.flies.filter((f) => d(f) <= s.ring * 0.22);
    const early = nextFloat(rng) < 0.004 && s.flies.some((f) => d(f) <= s.ring * 0.8);
    if (near.length > 0 || early) {
      mem.next = time + 0.45;
      return 'tap';
    }
  }
  const golden = s.flies.find((f) => f.kind === 'golden');
  const chase = golden ?? [...s.flies].sort((a, b) => d(a) - d(b))[0];
  if (!chase) return null;
  // Aim a little ahead of it.
  const lead = 0.15;
  return {
    aim: {
      x: chase.x + Math.cos(chase.angle) * s.speed * lead,
      y: chase.y + Math.sin(chase.angle) * s.speed * lead,
    },
  };
}
