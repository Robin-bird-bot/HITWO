/**
 * Hiker Select builds only the list cards near the screen (66-hiker-select-
 * light.md, section 3). Until a card comes within `nearScreens` screens of
 * the window, in any direction (the rows scroll sideways and the page scrolls
 * down), its place holds an empty box of the card's size. Once built, it's
 * kept until it's `keepScreens` screens away, so scrolling back and forth
 * doesn't rebuild it.
 *
 * Watched by IntersectionObservers, reading no layout (71-phone-select-and-
 * audit.md, section 4.3). A row clips its cards at its own edges, so one
 * observer can't see a card one screen along a row; so there are two levels:
 * - each row (or a card in no row) against the screen, its margins
 *   `nearScreens` and `keepScreens` screens on every side;
 * - each card in a row against its row (`data-near-row`), the same margins
 *   in the row's own size.
 * A card is near when both say so, and far when either does. Margins in
 * percent on every side also cover the turned app (PLAY SIDEWAYS ANYWAY).
 * Without IntersectionObserver (a test's page), each check measures the
 * cards' places instead, as before.
 *
 * While a card is dragged the watcher waits (`holdNearCards`), then checks
 * once when the drag ends (69-hiker-select-tap-and-drag.md, section 3), and
 * so do the cards' text fits (71, section 4.6).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../config/balance';
import { boxOf, viewSize } from '../app/fromScreen';
import { holdFit } from '../hikers/fitText';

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
  /** The row it scrolls in (`data-near-row`), if any (the observers only). */
  row?: Element | null;
  /** The list that scrolls it (`data-near-root`), if any (the observers only). */
  root?: Element | null;
}

const watched = new Set<NearWatch>();
let queued = false;
let listening = false;
let held = false;

// ── The observers (71, section 4.3) ─────────────────────────────────────────

/** What one level's two observers last said: within `near`, and within `keep`. */
interface Seen {
  near: boolean;
  keep: boolean;
}
/** Not heard from yet: not near, and not far either. */
const UNSEEN: Seen = { near: false, keep: true };
const ALWAYS: Seen = { near: true, keep: true };

interface Pair {
  near: IntersectionObserver;
  keep: IntersectionObserver;
}
/** A row, or a card in no row, against the screen. */
const onScreen = new Map<Element, Seen>();
/** A card in a row, against its row. */
const inRow = new Map<Element, Seen>();
/** The watches each observed element speaks for. */
const watchesOf = new Map<Element, Set<NearWatch>>();
/**
 * The screen level's observers, by their root: the list that scrolls
 * (`data-near-root`), else the window. Not the window when there's a list:
 * the list clips its rows before the window's margin is reached, so a row a
 * screen below would never count as near.
 */
const screenPairs = new Map<Element | null, Pair>();
const rowPairs = new Map<Element, Pair>();
const screenPairOf = (root: Element | null): Pair => {
  let pair = screenPairs.get(root);
  if (!pair) screenPairs.set(root, (pair = pairFor(root, onScreen)));
  return pair;
};

const withObservers = (): boolean => typeof IntersectionObserver !== 'undefined';

/** The margin, every side, for this many screens. */
const marginFor = (screens: number): string => `${Math.round(screens * 100)}%`;

/** A combined place: far if either level says far, near only if both say near. */
export function bothNear(a: Seen, b: Seen): Nearness {
  if (!a.keep || !b.keep) return 'far';
  return a.near && b.near ? 'near' : 'between';
}

function pairFor(root: Element | null, seen: Map<Element, Seen>): Pair {
  const heard = (which: 'near' | 'keep') => (entries: IntersectionObserverEntry[]) => {
    for (const e of entries) {
      const was = seen.get(e.target) ?? UNSEEN;
      seen.set(e.target, { ...was, [which]: e.isIntersecting });
      for (const w of watchesOf.get(e.target) ?? []) settle(w);
    }
  };
  return {
    near: new IntersectionObserver(heard('near'), { root, rootMargin: marginFor(L.nearScreens) }),
    keep: new IntersectionObserver(heard('keep'), { root, rootMargin: marginFor(L.keepScreens) }),
  };
}

function observe(pair: Pair, el: Element, w: NearWatch): void {
  let set = watchesOf.get(el);
  if (!set) watchesOf.set(el, (set = new Set()));
  if (set.size === 0) {
    pair.near.observe(el);
    pair.keep.observe(el);
  }
  set.add(w);
}

function unobserve(
  pair: Pair | undefined | null,
  el: Element,
  w: NearWatch,
  seen: Map<Element, Seen>,
): void {
  const set = watchesOf.get(el);
  if (!set) return;
  set.delete(w);
  if (set.size > 0) return;
  watchesOf.delete(el);
  seen.delete(el);
  pair?.near.unobserve(el);
  pair?.keep.unobserve(el);
}

/** Builds or lets go of a card from what the observers last said (not while held). */
function settle(w: NearWatch): void {
  if (held || !watched.has(w)) return;
  const n = w.row
    ? bothNear(onScreen.get(w.row) ?? UNSEEN, inRow.get(w.el) ?? UNSEEN)
    : bothNear(onScreen.get(w.el) ?? UNSEEN, ALWAYS);
  if (!w.built && n === 'near') {
    w.built = true;
    w.set(true);
  } else if (w.built && n === 'far') {
    w.built = false;
    w.set(false);
  }
}

// ── The checks ──────────────────────────────────────────────────────────────

/** Checks every watched card now (the next frame's check, or a test's). */
export function checkNearCards(): void {
  queued = false;
  if (held || typeof window === 'undefined') return;
  if (withObservers()) {
    for (const w of watched) settle(w);
    return;
  }
  // No observers: by the cards' places, in the app's own frame (a turned app measures along its rows too).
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
  // Text fits wait for the drop too (71-phone-select-and-audit.md, section 4.6).
  holdFit(on);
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
  if (withObservers()) {
    const row = el.closest('[data-near-row]');
    w.row = row;
    w.root = (row ?? el).parentElement?.closest('[data-near-root]') ?? null;
    const screenPair = screenPairOf(w.root);
    if (row) {
      let pair = rowPairs.get(row);
      if (!pair) rowPairs.set(row, (pair = pairFor(row, inRow)));
      observe(screenPair, row, w);
      observe(pair, el, w);
    } else {
      observe(screenPair, el, w);
    }
    return w;
  }
  listen();
  scheduleNearCheck();
  return w;
}

export function unwatchNear(w: NearWatch | null): void {
  if (!w || !watched.delete(w)) return;
  const screenPair = screenPairs.get(w.root ?? null);
  if (!w.row) {
    unobserve(screenPair, w.el, w, onScreen);
    return;
  }
  const row = w.row;
  const pair = rowPairs.get(row);
  unobserve(pair, w.el, w, inRow);
  unobserve(screenPair, row, w, onScreen);
  if (pair && !watchesOf.has(row)) {
    pair.near.disconnect();
    pair.keep.disconnect();
    rowPairs.delete(row);
  }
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

/** Tests: forget every card, the observers and the listeners. */
export function resetNearCards(): void {
  watched.clear();
  queued = false;
  held = false;
  for (const p of [...screenPairs.values(), ...rowPairs.values()]) {
    p.near.disconnect();
    p.keep.disconnect();
  }
  screenPairs.clear();
  rowPairs.clear();
  onScreen.clear();
  inRow.clear();
  watchesOf.clear();
  if (listening && typeof document !== 'undefined') {
    document.removeEventListener('scroll', scheduleNearCheck, { capture: true });
    window.removeEventListener('resize', scheduleNearCheck);
  }
  listening = false;
}
