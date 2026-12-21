/**
 * The crash guard (68-hike-lag-and-crashes.md, section 5). While a heavy
 * moment is on screen (the reveal, a minigame's pop-up or the minigame, a
 * pack opening, the level-up reel, the summit screen), this browser keeps
 * `hitwo.busy = {kind, slot, t, count}`. It goes when the moment ends, and
 * on `pagehide`.
 *
 * - **On the next load** (read once, at the app's start), a marker less than
 *   [10] minutes old means the page closed while that moment was up (a
 *   crash, most likely). It's this visit's *recovered* moment, and the stored
 *   one goes. After the device pick, the app opens its hike slot by itself
 *   (Wyatt, Dec 14), and the moment plays in its lightest form.
 * - **The count:** when the recovered moment starts again this visit, its new
 *   marker counts one more crash in a row (the same moment in the same slot);
 *   any other starts at 1. A challenge's reveal and its pop-up or minigame
 *   are one moment here: the opening of that challenge (Claude's call, as
 *   Wyatt's crash was the reveal and the pop-up together).
 * - **The recovered moment ends** once it has played: a challenge when it
 *   resolves (the game screen says so), the reel, the summit and a pack
 *   opening when they finish. Later moments play as usual.
 *
 * Several moments can be up at once (the reveal lifts into the pop-up): the
 * marker is the latest one still up. Every storage call is wrapped, so a
 * private window or full storage never breaks the game. Times stay here, in
 * the UI (the engine has no clock).
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { BALANCE } from '../../config/balance';
import { isHikeOver, type LoadResult } from '../../engine';
import { browserStorage, type StorageLike } from '../../store/autosave';
import type { SlotRef } from '../../store/gameStore';
import type { SlotPlace } from '../../store/passes';
import { gameStore } from './gameStore';

export const BUSY_KEY = 'hitwo.busy';

export type BusyKind = 'reveal' | 'minigame' | 'pack' | 'levelReel' | 'summit';
const KINDS: readonly BusyKind[] = ['reveal', 'minigame', 'pack', 'levelReel', 'summit'];

/** A challenge's opening: its reveal, and its pop-up or minigame. */
export const CHALLENGE_MOMENT: readonly BusyKind[] = ['reveal', 'minigame'];

export interface BusyMarker {
  kind: BusyKind;
  /** The open hike's slot, or null (a pack opening, the tutorial). */
  slot: SlotRef | null;
  /** When it was set (ms, `Date.now()`). */
  t: number;
  /** How many times in a row this moment closed the game, counting this one. */
  count: number;
}

const C = BALANCE.ui.crashGuard;

/** The stored marker read back, or null when it's missing or not one. */
export function parseMarker(raw: string | null): BusyMarker | null {
  if (!raw) return null;
  try {
    const m = JSON.parse(raw) as Partial<BusyMarker> | null;
    if (!m || !KINDS.includes(m.kind as BusyKind)) return null;
    if (typeof m.t !== 'number' || !Number.isFinite(m.t)) return null;
    const s = m.slot as Partial<SlotRef> | null | undefined;
    const slot =
      s &&
      typeof s.passId === 'string' &&
      (s.slot === 0 || s.slot === 1 || s.slot === 2 || s.slot === 'daily')
        ? { passId: s.passId, slot: s.slot as SlotPlace }
        : null;
    const count = typeof m.count === 'number' && m.count >= 1 ? Math.floor(m.count) : 1;
    return { kind: m.kind as BusyKind, slot, t: m.t, count };
  } catch {
    return null;
  }
}

/** Less than [10] minutes old: the page closed while the moment was up. */
export const freshMarker = (m: BusyMarker, now: number): boolean =>
  now - m.t >= 0 && now - m.t < C.freshMin * 60_000;

export const sameSlot = (a: SlotRef | null, b: SlotRef | null): boolean =>
  a === null || b === null ? a === b : a.passId === b.passId && a.slot === b.slot;

const momentOf = (kind: BusyKind): string => (CHALLENGE_MOMENT.includes(kind) ? 'challenge' : kind);

/** The same moment: the same kind (a challenge's reveal and pop-up are one) in the same slot. */
export const sameMoment = (
  a: Pick<BusyMarker, 'kind' | 'slot'>,
  b: Pick<BusyMarker, 'kind' | 'slot'>,
): boolean => momentOf(a.kind) === momentOf(b.kind) && sameSlot(a.slot, b.slot);

/** The recovered moment, if it's one of these kinds in this slot (else null). */
export const recoveredIn = (
  recovered: BusyMarker | null,
  kinds: readonly BusyKind[],
  slot: SlotRef | null,
): BusyMarker | null =>
  recovered && kinds.includes(recovered.kind) && sameSlot(recovered.slot, slot) ? recovered : null;

/** Two crashes in a row on this moment: the demo, water and weather stay off. */
export const twiceInARow = (m: BusyMarker | null): boolean => !!m && m.count >= 2;

/**
 * A challenge's pop-up after a crash on it: its demo holds one still frame
 * until PLAY; twice in a row there's no demo. Otherwise as usual (undefined).
 */
export const demoAfterCrash = (m: BusyMarker | null): 'still' | 'off' | undefined =>
  !m ? undefined : twiceInARow(m) ? 'off' : 'still';

/** What a pass list needs to have for the slot to open: its passes' ids. */
export interface PassIds {
  passes: readonly { id: string }[];
}

/**
 * Which slot the app opens by itself after a crash (Wyatt, Dec 14): the
 * recovered marker's, if its pass is still here and the slot holds a hike
 * that isn't over. Else null, and the app starts as usual.
 */
export function slotToReopen(
  marker: BusyMarker | null,
  list: PassIds,
  peek: (passId: string, slot: SlotPlace) => LoadResult,
): SlotRef | null {
  const at = marker?.slot;
  if (!at || !list.passes.some((p) => p.id === at.passId)) return null;
  const save = peek(at.passId, at.slot);
  return save.ok && !isHikeOver(save.state) ? at : null;
}

export interface BusyGuard {
  /** The page loaded: the marker left behind, if fresh. Read once a visit; the stored one goes. */
  recover(): BusyMarker | null;
  /** This visit's recovered moment, until it ends. */
  recovered(): BusyMarker | null;
  /** The recovered moment has played (or was cleared): later moments play as usual. */
  end(): void;
  /** The recovered moment's slot to open by itself, once a visit (else null). */
  takeReopen(): BusyMarker | null;
  /** A heavy moment starts: the marker says so. Its id, for `clear`. */
  set(kind: BusyKind): number;
  /** It's on screen still, at a new step (a minigame's play): the marker's time is now. */
  stamp(id: number): void;
  /** The moment ended; `finished` ends the recovered moment of its kind too, if it was this one. */
  clear(id: number, finished?: boolean): void;
  /** `pagehide`: the stored marker goes (the moments stay, for a page back from the cache). */
  hide(): void;
  /** `pageshow` from the cache: the marker is written again. */
  show(): void;
  /** Testing → Clear the busy marker: the stored marker and the recovered one. */
  clearAll(): void;
  /** What's stored now (tests and the debug panel). */
  stored(): BusyMarker | null;
  subscribe(listener: () => void): () => void;
}

export function createBusyGuard(deps: {
  storage: StorageLike | undefined;
  now(): number;
  where(): SlotRef | null;
  /** Runs `fn` after the current task (a finished moment waits out React's Strict Mode re-run). */
  later?(fn: () => void): void;
}): BusyGuard {
  let recovered: BusyMarker | null | undefined;
  let reopenTaken = false;
  const up: (BusyMarker & { id: number })[] = [];
  let nextId = 1;
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const l of listeners) l();
  };
  const remove = () => {
    try {
      deps.storage?.removeItem(BUSY_KEY);
    } catch {
      // Nothing to remove.
    }
  };
  const write = () => {
    const top = up[up.length - 1];
    if (!top) {
      remove();
      return;
    }
    const { kind, slot, t, count } = top;
    try {
      deps.storage?.setItem(BUSY_KEY, JSON.stringify({ kind, slot, t, count }));
    } catch {
      // Storage is off: no guard this time.
    }
  };
  const read = (): BusyMarker | null => {
    try {
      return parseMarker(deps.storage?.getItem(BUSY_KEY) ?? null);
    } catch {
      return null;
    }
  };

  const guard: BusyGuard = {
    recover() {
      if (recovered !== undefined) return recovered;
      const m = read();
      remove();
      recovered = m && freshMarker(m, deps.now()) ? m : null;
      return recovered;
    },
    recovered: () => recovered ?? null,
    end() {
      if (!recovered) return;
      recovered = null;
      tell();
    },
    takeReopen() {
      if (reopenTaken) return null;
      reopenTaken = true;
      const m = guard.recover();
      return m?.slot ? m : null;
    },
    set(kind) {
      // The one left behind is read before this one is written over it.
      const rec = guard.recover();
      const slot = kind === 'pack' ? null : deps.where();
      const count = rec && sameMoment(rec, { kind, slot }) ? rec.count + 1 : 1;
      const id = nextId++;
      up.push({ id, kind, slot, t: deps.now(), count });
      write();
      return id;
    },
    stamp(id) {
      const m = up.find((x) => x.id === id);
      if (!m) return;
      m.t = deps.now();
      write();
    },
    clear(id, finished = false) {
      const at = up.findIndex((x) => x.id === id);
      if (at < 0) return;
      const [gone] = up.splice(at, 1);
      write();
      if (!finished || !gone) return;
      const ends = () => {
        // Back up again at once (React's Strict Mode runs effects twice): not finished.
        if (up.some((x) => x.kind === gone.kind)) return;
        if (recovered && sameMoment(recovered, gone)) guard.end();
      };
      if (deps.later) deps.later(ends);
      else ends();
    },
    hide: remove,
    show: write,
    clearAll() {
      remove();
      recovered = null;
      reopenTaken = true;
      tell();
    },
    stored: read,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
  return guard;
}

/** The app's guard: this browser's storage, the open hike slot. */
export const busyGuard = createBusyGuard({
  storage: browserStorage(),
  now: () => Date.now(),
  where: () => gameStore.where(),
  later: (fn) => setTimeout(fn, 0),
});

// Closing the page isn't a crash: the marker goes on `pagehide` (and comes back
// if the page is shown again from the back-forward cache).
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => busyGuard.hide());
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) busyGuard.show();
  });
}

/**
 * Keeps the busy marker while `on`: set as it turns on (or mounts), cleared
 * as it turns off (or unmounts). `again` changing while on (a minigame's
 * stage) stamps the marker's time anew. `finishes`: clearing it ends this
 * visit's recovered moment of its kind (the reel, the summit, a pack).
 */
export function useBusy(
  kind: BusyKind,
  on: boolean,
  { again, finishes = false }: { again?: string | number; finishes?: boolean } = {},
): void {
  const id = useRef(0);
  useEffect(() => {
    if (!on) return;
    id.current = busyGuard.set(kind);
    return () => {
      busyGuard.clear(id.current, finishes);
      id.current = 0;
    };
  }, [kind, on, finishes]);
  useEffect(() => {
    if (on && id.current) busyGuard.stamp(id.current);
  }, [again, on]);
}

/** This visit's recovered moment, re-rendering when it ends. */
export function useRecovered(): BusyMarker | null {
  return useSyncExternalStore(busyGuard.subscribe, busyGuard.recovered, busyGuard.recovered);
}
