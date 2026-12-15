/**
 * The card under the pointer while dragging (43-phase-12f.md, section 2;
 * 69-hiker-select-tap-and-drag.md, section 3), without React.
 *
 * It lifts, a sweep runs across it and a sparkle pops; then it leans into
 * the motion, the shine's bands slide with it and it's brighter the faster
 * it moves, and it straightens up when the pointer stops. All of that is
 * written straight to its element from the pointer's store, at most once a
 * frame: the card never re-renders while it moves.
 *
 * - **The lean and the settle** are one `transform` on the card.
 * - **The shine** (`--gx`, `--go`) goes on the card's glints only, so a move
 *   restyles a few elements, not the whole card.
 * - **Sparkles** are made and dropped in the DOM, not in React's state.
 * - **Lighter effects** (`plain`): the lean only; no shine that follows the
 *   speed, no sliding bands, no sweep and no sparkles.
 * - **Reduced motion:** it holds still.
 */
import { BALANCE } from '../../config/balance';

const TP = BALANCE.ui.trailPost;

export interface Point {
  x: number;
  y: number;
}

export interface GhostLook {
  /** prefers-reduced-motion: it holds still. */
  reduced: boolean;
  /** Lighter effects: a plain lifted card that leans, with nothing that repaints. */
  plain: boolean;
  /** The stage's scale: the lean is worked out in stage pixels, the same in any window. */
  scale: number;
}

/** What the writer remembers between frames. */
export interface GhostMemory {
  last: Point | null;
  /** Where the shine's bands are, sliding with the motion (0 to 160). */
  gx: number;
  /** When the last sparkle popped (ms). */
  sparkAt: number;
}

export const newGhostMemory = (last: Point | null = null): GhostMemory => ({
  last,
  gx: 50,
  sparkAt: -Infinity,
});

const clamp = (v: number, max: number) => Math.max(-max, Math.min(max, v));

/** The card's transform: lifted, leaning `rx` degrees forward and back, `ry` side to side. */
export const ghostTransform = (rx: number, ry: number): string =>
  `perspective(900px) scale(${TP.lift}) rotateX(${rx}deg) rotateY(${ry}deg)`;

/** Standing straight, as it is when the pointer stops. */
export const SETTLED = ghostTransform(0, 0);

/** One frame's writes. */
export interface GhostFrame {
  transform: string;
  /** The shine's bands (`--gx`, %) and strength (`--go`); none when plain. */
  shine?: { gx: number; go: number };
  /** A sparkle to pop, in % of the card; none when plain. */
  spark?: Point;
}

/**
 * The frame for the pointer at `at` (screen pixels), or null when there's
 * nothing to write (the first point, no move, or reduced motion).
 */
export function ghostFrame(
  mem: GhostMemory,
  at: Point,
  now: number,
  look: GhostLook,
  rand: () => number = Math.random,
): GhostFrame | null {
  if (look.reduced) return null;
  const prev = mem.last;
  mem.last = at;
  if (!prev) return null;
  // In stage pixels, so it feels the same however big the window is.
  const vx = (at.x - prev.x) / (look.scale || 1);
  const vy = (at.y - prev.y) / (look.scale || 1);
  const speed = Math.abs(vx) + Math.abs(vy);
  if (speed === 0) return null;
  const transform = ghostTransform(
    clamp(-vy * TP.lean.y, TP.lean.maxY),
    clamp(vx * TP.lean.x, TP.lean.maxX),
  );
  if (look.plain) return { transform };
  mem.gx = (((mem.gx + vx * TP.slide.x + vy * TP.slide.y) % 160) + 160) % 160;
  const gx = mem.gx - 30;
  const still = TP.shine.dragStill;
  const go = still + (1 - still) * Math.min(1, speed / TP.shine.fullAtPx);
  const frame: GhostFrame = { transform, shine: { gx, go } };
  if (
    speed > TP.sparkle.fastPx &&
    gx > 10 &&
    gx < 90 &&
    now - mem.sparkAt >= TP.sparkle.everySec * 1000
  ) {
    mem.sparkAt = now;
    frame.spark = { x: gx + 6, y: 12 + rand() * 18 };
  }
  return frame;
}

/** An element the writer styles (the card, or one of its glints). */
export interface Styled {
  style: { transform: string; setProperty(name: string, value: string): void };
}

/** The pointer's store (drag.ts's `PointerStore`). */
export interface PointerSource {
  get(): Point | null;
  subscribe(listener: () => void): () => void;
}

export interface GhostWriter {
  /** The card: its transform. */
  el: Styled;
  /** Where the shine's variables go: the card's glints. */
  glints: readonly Styled[];
  pointer: PointerSource;
  look: GhostLook;
  /** The next frame (requestAnimationFrame) and its cancel. */
  frame(cb: () => void): number;
  cancelFrame(id: number): void;
  /** A timer (setTimeout) and its cancel. */
  later(cb: () => void, ms: number): number;
  cancelLater(id: number): void;
  now(): number;
  /** Pops a sparkle at this place on the card (% of it). */
  spark(at: Point): void;
  /** The pick-up's sweep is over: the card stops sweeping. */
  endSweep(): void;
  rand?: () => number;
}

/**
 * Follows the pointer until the returned stop is called: at most one write a
 * frame, however many moves came in it.
 */
export function writeGhost(w: GhostWriter): () => void {
  const { look } = w;
  const mem = newGhostMemory(w.pointer.get());
  const timers: number[] = [];
  let queued: number | null = null;
  let settle: number | null = null;
  const shine = (name: string, value: string) => {
    for (const g of w.glints) g.style.setProperty(name, value);
  };
  const draw = () => {
    queued = null;
    const at = w.pointer.get();
    if (!at) return;
    const f = ghostFrame(mem, at, w.now(), look, w.rand);
    if (!f) return;
    w.el.style.transform = f.transform;
    if (f.shine) {
      shine('--gx', `${f.shine.gx}%`);
      shine('--go', String(f.shine.go));
    }
    if (f.spark) w.spark(f.spark);
    if (settle !== null) w.cancelLater(settle);
    // It straightens up when the pointer stops.
    settle = w.later(() => {
      settle = null;
      w.el.style.transform = SETTLED;
      if (!look.plain) shine('--go', String(TP.shine.dragStill));
    }, TP.settleMs);
  };
  if (look.reduced) return () => undefined;
  const stop = w.pointer.subscribe(() => {
    if (queued === null) queued = w.frame(draw);
  });
  if (!look.plain) {
    timers.push(
      w.later(w.endSweep, TP.sweepSec * 1000),
      w.later(() => {
        mem.sparkAt = w.now();
        w.spark({ x: 70, y: 14 });
      }, TP.sparkle.pickUpMs),
    );
  }
  return () => {
    stop();
    if (queued !== null) w.cancelFrame(queued);
    if (settle !== null) w.cancelLater(settle);
    for (const t of timers) w.cancelLater(t);
  };
}

/** A four-point star (24 × 24). */
const STAR =
  'M12 0C12.9 7.6 16.4 11.1 24 12 16.4 12.9 12.9 16.4 12 24 11.1 16.4 7.6 12.9 0 12 7.6 11.1 11.1 7.6 12 0z';
const SVG = 'http://www.w3.org/2000/svg';

/**
 * A sparkle in the DOM: a star in `box` at `at` (% of the box), `size` px,
 * gone after its pop.
 */
export function popSpark(box: Element, at: Point, size: number, className: string): void {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', className);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.left = `${at.x}%`;
  svg.style.top = `${at.y}%`;
  svg.style.width = `${size}px`;
  svg.style.height = `${size}px`;
  svg.style.margin = `${-size / 2}px`;
  svg.style.setProperty('--spark-s', `${TP.sparkle.sec}s`);
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', STAR);
  svg.appendChild(path);
  box.appendChild(svg);
  window.setTimeout(() => svg.remove(), TP.sparkle.sec * 1000);
}
