/**
 * Hiker Select builds only the list cards near the screen (66-hiker-select-
 * light.md, section 3). Until a card comes within `nearScreens` screens of
 * the window, in any direction (the rows scroll sideways and the page scrolls
 * down), its place holds an empty box of the card's size. Once built, it's
 * kept until it's `keepScreens` screens away, so scrolling back and forth
 * doesn't rebuild it.
 *
 * One shared watcher, like awayCards.ts, but by the cards' places rather than
 * an IntersectionObserver: an observer's margin only grows the window, and
 * each row clips its cards at its own edges, so it can't see a card one
 * screen along a row. Any scroll (caught on the way down) or resize asks for
 * one check on the next frame; a card's state changes only when it crosses.
 *
 * While a card is dragged the watcher waits (`holdNearCards`), then checks
 * once when the drag ends (69-hiker-select-tap-and-drag.md, section 3).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../config/balance';
import { boxOf, viewSize } from '../app/fromScreen';

const L = BALANCE.ui.selectLight;

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type Nearness = 'near' | 'between' | 'far';

/**
 * Where a box is against a window of this size: within `near` screens
 * (build it), past `keep` screens (let it go), or between (leave it as it is).
 */
export function nearness(
  box: Box,
  view: { width: number; height: number },
  near: number = L.nearScreens,
  keep: number = L.keepScreens,
): Nearness {
  // How many screens away it is: across in screen widths, down in screen heights.
  const across = Math.max(0, -box.right, box.left - view.width) / Math.max(1, view.width);
  const down = Math.max(0, -box.bottom, box.top - view.height) / Math.max(1, view.height);
  const away = Math.max(across, down);
  if (away <= near) return 'near';
  return away > keep ? 'far' : 'between';
}

/**
 * The cards built at once, before the watcher answers: the first
 * `eagerCards` of the first `eagerGroups` groups (on opening, and after
 * sorting, grouping or SHOW LOCKED, which make the groups again).
 */
export function eagerCard(group: number, at: number): boolean {
  return group < L.eagerGroups && at < L.eagerCards;
}

/** A watched card: its element, whether it's built, and what to call when that changes. */
export interface NearWatch {
  el: Element;
  built: boolean;
  set(built: boolean): void;
}

const watched = new Set<NearWatch>();
let queued = false;
let listening = false;
let held = false;

/** Checks every watched card now (the next frame's check, or a test's). */
export function checkNearCards(): void {
  queued = false;
  if (held || typeof window === 'undefined') return;
  // In the app's own frame, so a turned app (PLAY SIDEWAYS ANYWAY) measures along its rows too.
  const view = viewSize();
  for (const w of watched) {
    const box = boxOf(w.el);
    if (!box) continue;
    const n = nearness(box, view);
    if (!w.built && n === 'near') {
      w.built = true;
      w.set(true);
    } else if (w.built && n === 'far') {
      w.built = false;
      w.set(false);
    }
  }
}

/** One check on the next frame (a scroll, a resize, the list sorted or grouped again). */
export function scheduleNearCheck(): void {
  if (queued || held || typeof window === 'undefined') return;
  queued = true;
  window.requestAnimationFrame(checkNearCards);
}

/**
 * A drag starts (true) or ends (false): while one is on, no checks; when it
 * ends, one check on the next frame (69, section 3). The card being dragged
 * stays built either way (`useNearCard`'s `keep`).
 */
export function holdNearCards(on: boolean): void {
  if (held === on) return;
  held = on;
  if (!on) scheduleNearCheck();
}

/**
 * Watches a card's element: `set` is called when it comes near (true) or
 * goes far (false). Returns the watch, to update `built` and to stop with
 * `unwatchNear`.
 */
export function watchNear(el: Element, built: boolean, set: (built: boolean) => void): NearWatch {
  const w: NearWatch = { el, built, set };
  watched.add(w);
  listen();
  scheduleNearCheck();
  return w;
}

export function unwatchNear(w: NearWatch | null): void {
  if (w) watched.delete(w);
}

function listen(): void {
  if (listening || typeof document === 'undefined') return;
  listening = true;
  document.addEventListener('scroll', scheduleNearCheck, { capture: true, passive: true });
  window.addEventListener('resize', scheduleNearCheck);
}

/**
 * A list card's place: a callback ref for an element that's there either way,
 * and whether the card is built. `eager` builds it at once (the first cards on
 * opening, and after sorting, grouping or SHOW LOCKED); `keep` keeps it built
 * whatever its place (dragged, lifted, sweeping its shine, focused, chosen).
 */
export function useNearCard(
  eager: boolean,
  keep: boolean,
): [ref: (el: Element | null) => void, built: boolean] {
  // No window (a server render, a test without a page): nothing to be near, so every card is built.
  const [built, setBuilt] = useState(eager || keep || typeof window === 'undefined');
  const entry = useRef<NearWatch | null>(null);
  const ref = useCallback((el: Element | null) => {
    unwatchNear(entry.current);
    entry.current = el ? watchNear(el, false, setBuilt) : null;
  }, []);
  // Built now (eager or kept): it stays built after, until it's far.
  if ((eager || keep) && !built) setBuilt(true);
  const now = built || eager || keep;
  // The watcher knows, so it only lets go once it's far.
  useEffect(() => {
    if (entry.current) entry.current.built = now;
  }, [now]);
  return [ref, now];
}

/** How many cards are watched and how many built (the tests and the debug panel). */
export function nearCardCounts(): { watched: number; built: number } {
  let built = 0;
  for (const w of watched) if (w.built) built += 1;
  return { watched: watched.size, built };
}

/** Tests: forget every card and the listeners. */
export function resetNearCards(): void {
  watched.clear();
  queued = false;
  held = false;
  if (listening && typeof document !== 'undefined') {
    document.removeEventListener('scroll', scheduleNearCheck, { capture: true });
    window.removeEventListener('resize', scheduleNearCheck);
  }
  listening = false;
}
