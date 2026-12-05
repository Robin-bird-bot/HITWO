/**
 * The bear jumpscare's timing (48-hikers-games-and-gallery.md, section 7),
 * pure so it's tested. Seconds from the catch:
 *
 * 1. the game freezes and the screen dims (`dimSec`);
 * 2. black for `blackSec`;
 * 3. the bear lunges in, 0.55 → 1.12 → 1.0 over `lungeSec`, with a hard
 *    shake, and Wyatt's sting and roar (`mg.jumpscare`);
 * 4. from `slashAtSec` the four claws slash across, `slashGapSec` apart and
 *    `slashSec` each, with another shake and a swish (`mg.jumpscareSlash`);
 * 5. it holds, breathing a little, to `holdUntilSec`;
 * 6. it dissolves to black with a 4 × 4 ordered dither over `dissolveSec`.
 *
 * **Jump scares off:** the bear's face shows still for `offStillSec`, with
 * only the roar. **Reduced Motion:** no shake and no lunge (the bear is
 * simply there); the slash still draws. Nothing ever goes full white.
 */
import { BALANCE } from '../../../config/balance';

const J = BALANCE.ui.jumpscare;

export interface ScareOptions {
  /** The Jump scares setting. */
  on: boolean;
  reduced: boolean;
}

export type ScareCue = 'sting' | 'slash' | 'roar';

/** The 4 × 4 ordered (Bayer) dither: a cell goes black once the level passes its number. */
export const BAYER: readonly (readonly number[])[] = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

/** When the lunge starts: after the dim and the black. */
export const lungeAt = (): number => J.dimSec + J.blackSec;

/** How long the claws take to finish: four slashes, a gap apart. */
export const slashSpan = (): number => J.slashGapSec * 3 + J.slashSec;

/** How long the whole moment takes (the catch holds the game this long). */
export function scareLength(o: ScareOptions): number {
  return o.on ? J.holdUntilSec + J.dissolveSec : J.offStillSec;
}

/** The sounds, and when. */
export function scareCues(o: ScareOptions): { at: number; cue: ScareCue }[] {
  if (!o.on) return [{ at: 0, cue: 'roar' }];
  return [
    { at: lungeAt(), cue: 'sting' },
    { at: J.slashAtSec, cue: 'slash' },
  ];
}

export interface ScareFrame {
  /** The black over the game, 0 to 1. */
  dim: number;
  /** The bear's face, when it shows. */
  bear: { scale: number } | null;
  /** The claws sheet's frame (−1: none yet). */
  claw: number;
  shake: { x: number; y: number };
  /** How many of the dither's 16 cells are black (the dissolve). */
  dither: number;
  done: boolean;
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const easeOut = (p: number) => 1 - (1 - p) ** 3;

/** A quick, decaying shake: px at its start, nothing after `sec`. */
function shakeAt(t: number, from: number, sec: number, px: number): { x: number; y: number } {
  const p = (t - from) / sec;
  if (p < 0 || p > 1) return { x: 0, y: 0 };
  const k = px * (1 - p);
  return { x: Math.round(Math.sin(t * 97) * k), y: Math.round(Math.cos(t * 71) * k) };
}

export function scareFrame(t: number, o: ScareOptions): ScareFrame {
  const none = { x: 0, y: 0 };
  if (!o.on) {
    return {
      dim: 1,
      bear: { scale: 1 },
      claw: -1,
      shake: none,
      dither: 0,
      done: t >= J.offStillSec,
    };
  }
  const end = scareLength(o);
  const L = lungeAt();
  // 1–2: the dim, then black.
  if (t < J.dimSec) {
    return {
      dim: 0.6 * easeOut(t / J.dimSec),
      bear: null,
      claw: -1,
      shake: none,
      dither: 0,
      done: false,
    };
  }
  if (t < L) return { dim: 1, bear: null, claw: -1, shake: none, dither: 0, done: false };
  // 3: the lunge (none with Reduced Motion), then a little breathing.
  const p = clamp01((t - L) / J.lungeSec);
  const peak = 0.6;
  const lunge =
    p < peak
      ? J.lungeFrom + (J.overshoot - J.lungeFrom) * easeOut(p / peak)
      : J.overshoot + (1 - J.overshoot) * ((p - peak) / (1 - peak));
  const breathe = p >= 1 ? 1 + 0.012 * Math.sin((t - L - J.lungeSec) * 5) : lunge;
  const scale = o.reduced ? 1 : breathe;
  // 4: the claws draw in, then stay.
  const claw =
    t < J.slashAtSec
      ? -1
      : Math.min(
          J.clawFrames - 1,
          Math.floor(clamp01((t - J.slashAtSec) / slashSpan()) * J.clawFrames),
        );
  // The shakes: hard at the lunge, again at the slash (none with Reduced Motion).
  const a = shakeAt(t, L, J.lungeSec, J.shakePx);
  const b = shakeAt(t, J.slashAtSec, slashSpan() + 0.1, J.shakePx * 0.7);
  const shake = o.reduced ? none : { x: a.x + b.x, y: a.y + b.y };
  // 6: the dissolve.
  const dither =
    t < J.holdUntilSec ? 0 : Math.ceil(16 * clamp01((t - J.holdUntilSec) / J.dissolveSec));
  return { dim: 1, bear: { scale }, claw, shake, dither, done: t >= end };
}
