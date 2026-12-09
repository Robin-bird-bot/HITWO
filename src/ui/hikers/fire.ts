/**
 * The Nightmare card's pixel fire (58-hikers-unlocks-and-crafters.md, section
 * 15; the mock-up's `useFire` in zzUnlocks.tsx): the classic pixel fire. A
 * grid of heat values, the bottom row kept hot; each frame every cell takes
 * the heat of the cell below it, less 0 or 1 at random, drifting a cell
 * sideways at random; the heat picks one of `BALANCE.cardArt.nightmare.reds`.
 *
 * It's drawn on a small canvas scaled up crisp, every `frameMs`, and only
 * while a Nightmare card is on screen, one card at a time (`FIRE_TURNS`):
 * every other Nightmare card on screen, and every one under reduced motion,
 * shows one still frame (the fire burnt a moment unseen, drawn once).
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

/** A fire on its canvas: burning, or held still on its last frame. */
export interface Fire {
  /** Burn (every `frameMs`) or hold still. */
  run(on: boolean): void;
  /** Put it out: nothing more is drawn. */
  out(): void;
}

/**
 * Lights a fire on a canvas. It burns `h` frames unseen (so the flames have
 * risen) and is drawn once: the still frame reduced motion shows, and every
 * Nightmare card but the one whose fire runs. `run(true)` burns it from there.
 */
export function lightFire(canvas: FireCanvas, size: FireSize, clock: FireClock): Fire {
  canvas.width = size.w;
  canvas.height = size.h;
  const c = canvas.getContext('2d');
  if (!c) return { run: () => {}, out: () => {} };
  const heat = freshHeat(size);
  const img = c.createImageData(size.w, size.h);
  const draw = () => {
    paintFire(heat, img.data, size.alpha);
    c.putImageData(img, 0, 0);
  };
  for (let i = 0; i < size.h; i++) fireStep(heat, size, clock.rand);
  draw();
  let id: number | null = null;
  let last = -Infinity;
  const frame = (t: number) => {
    id = clock.raf(frame);
    if (t - last < N.frameMs) return;
    last = t;
    fireStep(heat, size, clock.rand);
    draw();
  };
  const stop = () => {
    if (id === null) return;
    clock.caf(id);
    id = null;
  };
  return {
    run(on) {
      if (!on) stop();
      else if (id === null) {
        last = -Infinity;
        id = clock.raf(frame);
      }
    },
    out: stop,
  };
}

// ------------------------------------------------------------ one at a time

/**
 * Whose fire runs (58, section 15: "Only one at a time"): the Nightmare cards
 * on screen, in the order they came; the latest one's fire burns, the rest
 * hold still. When it goes, the latest of those left takes over.
 */
export interface FireTurns {
  join(card: object): void;
  leave(card: object): void;
  /** The card whose fire runs; null with none on screen. */
  runner(): object | null;
  /** Told whenever the runner may have changed; returns what stops it. */
  subscribe(listener: () => void): () => void;
}

export function fireTurns(): FireTurns {
  const cards: object[] = [];
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const l of [...listeners]) l();
  };
  return {
    join(card) {
      if (cards.includes(card)) return;
      cards.push(card);
      tell();
    },
    leave(card) {
      const i = cards.indexOf(card);
      if (i < 0) return;
      cards.splice(i, 1);
      tell();
    },
    runner: () => cards[cards.length - 1] ?? null,
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/** The app's one registry: every Nightmare card on screen takes its turn here. */
export const FIRE_TURNS: FireTurns = fireTurns();

/**
 * A Nightmare card's fires (its window's and its paper's) while it's on
 * screen: burning while it's the runner, else held still. Under reduced
 * motion it never takes a turn: one still frame. Returns what puts them out
 * and gives the turn to the next card.
 */
export function burnCard(
  turns: FireTurns,
  canvases: readonly (readonly [FireCanvas, FireSize])[],
  still: boolean,
  clock: FireClock,
): () => void {
  const fires = canvases.map(([canvas, size]) => lightFire(canvas, size, clock));
  if (still) return () => fires.forEach((f) => f.out());
  const card = {};
  const update = () => {
    const on = turns.runner() === card;
    for (const f of fires) f.run(on);
  };
  const off = turns.subscribe(update);
  turns.join(card);
  update();
  return () => {
    off();
    for (const f of fires) f.out();
    turns.leave(card);
  };
}

/**
 * A Nightmare card's fires on these canvases while it's mounted (`on`), one
 * card at a time (`FIRE_TURNS`); still under reduced motion.
 */
export function useCardFire(
  on: boolean,
  paper: RefObject<HTMLCanvasElement | null>,
  win: RefObject<HTMLCanvasElement | null>,
  still: boolean,
): void {
  useEffect(() => {
    if (!on || !paper.current || !win.current) return;
    return burnCard(
      FIRE_TURNS,
      [
        [paper.current, N.paper],
        [win.current, N.window],
      ],
      still,
      {
        raf: (f) => requestAnimationFrame(f),
        caf: (id) => cancelAnimationFrame(id),
        rand: Math.random,
      },
    );
  }, [on, paper, win, still]);
}
