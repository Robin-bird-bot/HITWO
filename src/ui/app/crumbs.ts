/**
 * Crash breadcrumbs (74-stamps-daily-and-pass-and-play.md, section 5.3). The
 * busy marker (68, section 5) is only kept during heavy moments, so a crash on
 * the trail or in the station left no trace. While the game runs, this browser
 * keeps `hitwo.crumbs`: the screen, the map's zoom and camera, whether a pan
 * is running, the last action's type, the decoded pictures and canvases, and
 * the time. It's written every [1] s while a hike or the station is open, on
 * every screen change, and as a pan or pinch starts.
 *
 * Leaving isn't a crash: the crumb is marked `ended` on `pagehide` and when
 * the page is hidden (so iOS closing a tab in the background doesn't count),
 * and written fresh when it shows again. On the next load, a crumb without
 * `ended` means the last session ended suddenly: it's kept as
 * `hitwo.crumbs.last` for Settings → Testing and the debug panel, until the
 * next one. Nothing leaves the device. Every storage call is wrapped, so a
 * private window or full storage never breaks the game.
 */
import { BALANCE } from '../../config/balance';
import { browserStorage, type StorageLike } from '../../store/autosave';
import type { SlotRef } from '../../store/gameStore';
import { memoryStats } from '../debug/memoryStats';
import { suddenLine } from './crashWords';
import { gameStore } from './gameStore';

export const CRUMBS_KEY = 'hitwo.crumbs';
export const LAST_SUDDEN_KEY = 'hitwo.crumbs.last';

/** The screens a hike counts as open on: the crumbs are written every second there. */
export const HIKE_SCREENS: ReadonlySet<string> = new Set(['trail', 'station']);

export interface Crumb {
  /** `trail`, `station`, `select`, `menu`, … */
  screen: string;
  /** The map's camera, on the trail. */
  zoom: number | null;
  x: number | null;
  y: number | null;
  panning: boolean;
  /** The last action's type. */
  action: string | null;
  /** Decoded pictures and canvases (MB), as the Memory line counts them. */
  picturesMB: number | null;
  canvasesMB: number | null;
  /** When (ms, `Date.now()`). */
  t: number;
  /** The open hike's slot (75-phone-memory-for-real.md, section 6): its music waits when it reopens. */
  slot?: SlotRef;
  /** The page was hidden or closed after this: not a crash. */
  ended?: true;
}

/** The map's view for a crumb. */
export interface CrumbCamera {
  zoom: number;
  x: number;
  y: number;
  panning: boolean;
}

/** `fn`'s value, or null if it throws (a crumb never breaks the game). */
function attempt<T>(fn: () => T | null): T | null {
  try {
    return fn();
  } catch {
    return null;
  }
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' ? v.slice(0, 60) : null);

/** A stored crumb read back, or null when it's missing or not one. */
export function parseCrumb(raw: string | null): Crumb | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(raw) as Record<string, unknown> | null;
    if (!c || typeof c !== 'object') return null;
    const screen = str(c.screen);
    const t = num(c.t);
    if (!screen || t === null) return null;
    return {
      screen,
      zoom: num(c.zoom),
      x: num(c.x),
      y: num(c.y),
      panning: c.panning === true,
      action: str(c.action),
      picturesMB: num(c.picturesMB),
      canvasesMB: num(c.canvasesMB),
      t,
      ...(slotOf(c.slot) ? { slot: slotOf(c.slot)! } : {}),
      ...(c.ended === true ? { ended: true as const } : {}),
    };
  } catch {
    return null;
  }
}

/** A stored slot read back: a pass id and one of its slots (0–2 or the daily). */
function slotOf(v: unknown): SlotRef | null {
  if (!v || typeof v !== 'object') return null;
  const { passId, slot } = v as Record<string, unknown>;
  if (typeof passId !== 'string' || !passId) return null;
  if (slot === 'daily' || slot === 0 || slot === 1 || slot === 2) return { passId, slot };
  return null;
}

/** What COPY puts on the clipboard: the line, then everything the crumb kept. */
export function crumbText(c: Crumb): string {
  const at = (n: number | null) => (n === null ? '–' : String(Math.round(n)));
  return [
    suddenLine(c),
    `camera ${at(c.x)}, ${at(c.y)}`,
    `last action ${c.action ?? '–'}`,
    `pictures ${c.picturesMB ?? '–'} MB, canvases ${c.canvasesMB ?? '–'} MB`,
    new Date(c.t).toISOString(),
  ].join(' · ');
}

export interface Crumbs {
  /**
   * At the app's start, once: a crumb left without `ended` becomes the last
   * sudden ending, and is returned (null when the last session ended as usual).
   */
  recover(): Crumb | null;
  /** The last sudden ending kept, or null. */
  last(): Crumb | null;
  /** The screen now: written at once, and every [1] s on the trail or in the station. */
  screen(screen: string): void;
  /** The map's view (the trail's map registers it; null when it goes). */
  camera(read: (() => CrumbCamera | null) | null): void;
  /** The last action's type. */
  action(type: string): void;
  /** Writes the crumb now (a pan starting, so a crash mid-pan says so). */
  note(): void;
  /** The page is hidden or closing: the crumb is marked `ended`. */
  hide(): void;
  /** The page shows again: a fresh crumb. */
  show(): void;
  subscribe(listener: () => void): () => void;
}

export function createCrumbs(deps: {
  storage: StorageLike | undefined;
  now(): number;
  memory?(): { picturesMB: number; canvasesMB: number };
  every?(fn: () => void, ms: number): () => void;
  /** The open hike's slot. */
  where?(): SlotRef | null;
}): Crumbs {
  let screen: string | null = null;
  let readCamera: (() => CrumbCamera | null) | null = null;
  let lastAction: string | null = null;
  let hidden = false;
  let stopTimer: (() => void) | null = null;
  const listeners = new Set<() => void>();
  const get = (key: string): string | null => {
    try {
      return deps.storage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  };
  const put = (key: string, value: string) => {
    try {
      deps.storage?.setItem(key, value);
    } catch {
      // Storage is off: no breadcrumbs this time.
    }
  };
  const crumb = (ended: boolean): Crumb | null => {
    if (!screen) return null;
    const cam = attempt(() => (screen === 'trail' ? (readCamera?.() ?? null) : null));
    const mem = attempt(() => deps.memory?.() ?? null);
    const slot = HIKE_SCREENS.has(screen) ? attempt(() => deps.where?.() ?? null) : null;
    return {
      screen,
      zoom: cam ? cam.zoom : null,
      x: cam ? cam.x : null,
      y: cam ? cam.y : null,
      panning: !!cam?.panning,
      action: lastAction,
      picturesMB: mem ? mem.picturesMB : null,
      canvasesMB: mem ? mem.canvasesMB : null,
      t: deps.now(),
      ...(slot ? { slot: { passId: slot.passId, slot: slot.slot } } : {}),
      ...(ended ? { ended: true as const } : {}),
    };
  };
  const write = (ended = false) => {
    const c = crumb(ended);
    if (c) put(CRUMBS_KEY, JSON.stringify(c));
  };
  const retime = () => {
    stopTimer?.();
    stopTimer = null;
    if (!hidden && screen && HIKE_SCREENS.has(screen) && deps.every)
      stopTimer = deps.every(() => write(), BALANCE.ui.crumbs.everySec * 1000);
  };
  return {
    recover() {
      const c = parseCrumb(get(CRUMBS_KEY));
      const sudden = c && !c.ended ? c : null;
      if (sudden) {
        put(LAST_SUDDEN_KEY, JSON.stringify(sudden));
        for (const l of listeners) l();
      }
      try {
        deps.storage?.removeItem(CRUMBS_KEY);
      } catch {
        // Nothing to remove.
      }
      return sudden;
    },
    last: () => parseCrumb(get(LAST_SUDDEN_KEY)),
    screen(next) {
      if (next === screen) return;
      screen = next;
      if (!hidden) write();
      retime();
    },
    camera(read) {
      readCamera = read;
    },
    action(type) {
      lastAction = type;
    },
    note() {
      if (!hidden) write();
    },
    hide() {
      hidden = true;
      retime();
      write(true);
    },
    show() {
      hidden = false;
      write();
      retime();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** The app's breadcrumbs: this browser's storage, the page's memory, a 1 s timer. */
export const crumbs = createCrumbs({
  storage: browserStorage(),
  now: () => Date.now(),
  memory: () => memoryStats(),
  where: () => gameStore.where(),
  every: (fn, ms) => {
    const id = window.setInterval(fn, ms);
    return () => window.clearInterval(id);
  },
});

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => crumbs.hide());
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) crumbs.show();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') crumbs.hide();
    else crumbs.show();
  });
  gameStore.listen((action) => crumbs.action(action.type));
}
