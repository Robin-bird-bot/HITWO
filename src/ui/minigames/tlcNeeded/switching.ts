/**
 * The one-device switch, step by step (docs/design/98-new-games.md, section
 * 6.5): where the TrailMate, the hands and the manual are at each moment.
 * The game's own clock drives it, so it takes just what the switch does. Pure.
 */

export interface SwitchScene {
  /** The TrailMate: its open side or its closed one, how far down, how it's turned and leaning. */
  device: { face: 'front' | 'back'; y: number; sx: number; lean: number; lit: number } | null;
  /** How far down the hands are (0: on the TrailMate). */
  hands: number | null;
  /** The manual: how far up it is, how open its cover is, and how far the pages have riffled. */
  book: { y: number; open: number; riffle: number } | null;
}

const part = (p: number, from: number, to: number) =>
  Math.max(0, Math.min(1, (p - from) / (to - from)));
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t ** 2;
const ease = (t: number) => t * t * (3 - 2 * t);

/** Off the bottom, and off the top. */
const DOWN = 230;
const UP = -215;

/** Turning over: its width goes to nothing and back, with the other side showing. */
function turning(t: number, from: 'front' | 'back') {
  const other = from === 'front' ? 'back' : 'front';
  const c = Math.cos(ease(t) * Math.PI);
  return { face: c >= 0 ? from : other, sx: Math.max(0.02, Math.abs(c)) } as const;
}

/**
 * The scene at `p` (0 to 1) of the way. `still` (reduced motion): each half
 * of the switch is one quiet picture.
 */
export function switchScene(to: 'manual' | 'trailmate', p: number, still = false): SwitchScene {
  const device = { face: 'back', y: 0, sx: 1, lean: 0, lit: 0 } as const;
  const shut = { y: 0, open: 0, riffle: 0 };
  if (still) {
    const first = p < 0.5;
    return first === (to === 'manual')
      ? { device, hands: null, book: null }
      : { device: null, hands: null, book: shut };
  }
  if (to === 'manual') {
    if (p < 0.3) {
      const off = easeIn(part(p, 0.18, 0.3));
      return {
        device: { ...turning(part(p, 0.05, 0.18), 'front'), y: off * DOWN, lean: off * 6, lit: 1 },
        hands: p < 0.05 ? (1 - easeOut(part(p, 0, 0.05))) * 90 : off * DOWN,
        book: null,
      };
    }
    return {
      device: null,
      hands: null,
      book: {
        y: (1 - easeOut(part(p, 0.3, 0.6))) * UP,
        open: ease(part(p, 0.6, 0.78)),
        riffle: part(p, 0.78, 1),
      },
    };
  }
  if (p < 0.6)
    return {
      device: null,
      hands: null,
      book: {
        y: easeIn(part(p, 0.3, 0.6)) * UP,
        open: 1 - ease(part(p, 0, 0.3)),
        riffle: 1,
      },
    };
  const on = 1 - easeOut(part(p, 0.6, 0.76));
  return {
    device: {
      ...turning(part(p, 0.76, 0.9), 'back'),
      y: on * DOWN,
      lean: on * 6,
      // Its screen flickers on: dark, a flash, dark, then on.
      lit: p < 0.92 ? 0 : p < 0.94 ? 1 : p < 0.965 ? 0 : 1,
    },
    hands: p > 0.95 ? easeIn(part(p, 0.95, 1)) * 90 : on * DOWN,
    book: null,
  };
}
