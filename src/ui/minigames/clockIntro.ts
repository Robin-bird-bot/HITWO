/**
 * Abundance becomes the clock (84-woods-monster-entrance-gift-and-song.md,
 * section 3.2; mock-up docs/mockups/dec22c/dodge.html): before the Woods
 * Monster's Dodge starts, the hike's Abundance bar drops in over it, its
 * empty part glows red, lifts off and flies into the time meter, and the
 * meter fills. Pure: `AbundanceClock.tsx` draws it.
 *
 * Time is in seconds from its start, as the static clears. Reduced motion:
 * the bar shows, then the meter fills, with no flight.
 */
import { BALANCE } from '../../config/balance';

const C = BALANCE.woodsMonster.clockIntro;

export const CLOCK_LINE = 'THE LESS ABUNDANCE, THE LONGER HE STAYS';

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const prog = (t: number, [a, b]: readonly [number, number]) => clamp01((t - a) / (b - a));
const easeOut = (u: number) => 1 - (1 - u) ** 3;
const easeInOut = (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2);

export interface ClockFrame {
  panel: { opacity: number; scale: number };
  /** The bar's empty part, glowing where it is. */
  empty: number;
  line: number;
  /** The empty part on its way to the meter: 0 on the bar, 1 on the meter. */
  fly: { at: number; opacity: number } | null;
  /** How full the meter is. */
  fill: number;
  done: boolean;
}

export function clockFrame(t: number, reduced: boolean): ClockFrame {
  const drop = easeOut(prog(t, C.drop));
  const away = prog(t, [C.fly[0], C.fly[0] + 0.4]);
  const glow = prog(t, C.glow);
  const flying = !reduced && t > C.fly[0] && t < C.fill[1];
  return {
    panel: { opacity: drop * (1 - away), scale: reduced ? 1 : 1.15 - 0.15 * drop },
    empty: t >= C.fly[0] && !reduced ? 0 : glow * (reduced ? 0.8 : 0.55 + 0.35 * Math.sin(t * 12)),
    line: clamp01(glow * 3) * (1 - away),
    fly: flying ? { at: easeInOut(prog(t, C.fly)), opacity: 1 - prog(t, C.fill) } : null,
    fill: easeOut(prog(t, C.fill)),
    done: t >= C.endSec,
  };
}

/** The clock's sounds, as each step starts. */
export const clockCues = (
  reduced: boolean,
): readonly {
  at: number;
  sound: 'mg.place' | 'dodge.warn' | 'dodge.whoosh' | 'mg.heartGained';
}[] => [
  { at: C.drop[0], sound: 'mg.place' },
  { at: C.glow[0], sound: 'dodge.warn' },
  ...(reduced ? [] : [{ at: C.fly[0], sound: 'dodge.whoosh' as const }]),
  { at: C.fill[0], sound: 'mg.heartGained' },
];
