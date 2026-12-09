/**
 * The Nightmare card's pixel fire (58-hikers-unlocks-and-crafters.md, section
 * 15; the mock-up's `useFire` in zzUnlocks.tsx): the classic pixel fire. A
 * grid of heat values, the bottom row kept hot; each frame every cell takes
 * the heat of the cell below it, less 0 or 1 at random, drifting a cell
 * sideways at random; the heat picks one of `BALANCE.cardArt.nightmare.reds`.
 *
 * It's drawn on a small canvas scaled up crisp, every `frameMs`, and only
 * while the canvas is mounted: a Nightmare card on screen. Under reduced
 * motion it burns a moment unseen and is drawn once, still.
 */
import { useEffect, type RefObject } from 'react';
import { BALANCE } from '../../config/balance';

const N = BALANCE.cardArt.nightmare;

/** A fire's grid: `w × h` cells, the bottom row at `heat`, drawn at `alpha`. */
export interface FireSize {
  readonly w: number;
  readonly h: number;
  readonly heat: number;
  readonly alpha: number;
}

type Rand = () => number;

/** The reds as RGBA bytes (the first is clear). */
export const FIRE_RGBA: readonly (readonly [number, number, number, number])[] = N.reds.map((c) =>
  c.startsWith('#')
    ? [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16), 255]
    : [0, 0, 0, 0],
);

/** A cold grid with its bottom row lit. */
export function freshHeat(size: FireSize): Uint8Array {
  const heat = new Uint8Array(size.w * size.h);
  heat.fill(size.heat, (size.h - 1) * size.w);
  return heat;
}

/** One frame: the bottom row flickers, then every cell rises from the one below it. */
export function fireStep(heat: Uint8Array, size: FireSize, rand: Rand): void {
  const { w, h } = size;
  const bottom = (h - 1) * w;
  for (let x = 0; x < w; x++)
    heat[bottom + x] = Math.max(0, size.heat - (rand() < N.flickerChance ? N.flicker : 0));
  for (let y = 1; y < h; y++)
    for (let x = 0; x < w; x++) {
      const src = y * w + x;
      const r = Math.floor(rand() * 3);
      const dst = src - w - r + 1;
      if (dst >= 0) heat[dst] = Math.max(0, (heat[src] ?? 0) - (r & 1));
    }
}

/** The grid in pixels: each cell's red, clear at no heat. */
export function paintFire(heat: Uint8Array, out: Uint8ClampedArray, alpha: number): void {
  const top = FIRE_RGBA.length - 1;
  for (let i = 0; i < heat.length; i++) {
    const v = Math.min(top, heat[i] ?? 0);
    const p = FIRE_RGBA[v]!;
    out[i * 4] = p[0];
    out[i * 4 + 1] = p[1];
    out[i * 4 + 2] = p[2];
    out[i * 4 + 3] = v === 0 ? 0 : Math.round(p[3] * alpha);
  }
}

/** What the fire draws on: a canvas, or a stand-in in tests. */
export interface FireCanvas {
  width: number;
  height: number;
  getContext(kind: '2d'): {
    createImageData(w: number, h: number): { data: Uint8ClampedArray };
    putImageData(img: { data: Uint8ClampedArray }, x: number, y: number): void;
  } | null;
}

export interface FireClock {
  raf(step: (t: number) => void): number;
  caf(id: number): void;
  rand: Rand;
}

/**
 * Lights a fire on a canvas and returns what puts it out. Still: it burns
 * `h` frames unseen (so the flames have risen) and is drawn once.
 */
export function startFire(
  canvas: FireCanvas,
  size: FireSize,
  still: boolean,
  clock: FireClock,
): () => void {
  canvas.width = size.w;
  canvas.height = size.h;
  const c = canvas.getContext('2d');
  if (!c) return () => {};
  const heat = freshHeat(size);
  const img = c.createImageData(size.w, size.h);
  const draw = () => {
    paintFire(heat, img.data, size.alpha);
    c.putImageData(img, 0, 0);
  };
  if (still) {
    for (let i = 0; i < size.h; i++) fireStep(heat, size, clock.rand);
    draw();
    return () => {};
  }
  let id = 0;
  let last = -Infinity;
  const frame = (t: number) => {
    id = clock.raf(frame);
    if (t - last < N.frameMs) return;
    last = t;
    fireStep(heat, size, clock.rand);
    draw();
  };
  id = clock.raf(frame);
  return () => clock.caf(id);
}

/** The fire on this canvas while it's mounted (a Nightmare card on screen). */
export function useFire(
  ref: RefObject<HTMLCanvasElement | null>,
  size: FireSize,
  still: boolean,
): void {
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    return startFire(canvas, size, still, {
      raf: (f) => requestAnimationFrame(f),
      caf: (id) => cancelAnimationFrame(id),
      rand: Math.random,
    });
  }, [ref, size, still]);
}
