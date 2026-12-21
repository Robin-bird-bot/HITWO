/**
 * After a sudden ending (75-phone-memory-for-real.md, section 6): the next
 * time that hike opens, no music plays and only the pinned sounds are kept,
 * until its first phase ends, PLAY MUSIC on the toast, the station's record
 * player, or leaving the hike. A safety net: the fix is sections 1–5.
 *
 * Which hike: the busy marker's slot (spec 68: a crash in a heavy moment), or
 * the last crumb's (spec 74: a crash on the trail or in the station). An old
 * crumb with no slot holds the first hike opened.
 */
import type { SlotRef } from '../../store/gameStore';
import { sameSlot, type BusyMarker } from './busyMarker';
import { HIKE_SCREENS, type Crumb } from './crumbs';

export interface MusicHold {
  /** At the app's start, once: what the last session left behind. */
  arm(from: { crumb: Crumb | null; marker: BusyMarker | null }): void;
  /** A hike opened in this slot: if it's the one that ended suddenly, its music waits. True then. */
  take(slot: SlotRef | null): boolean;
  /** The music comes back (a no-op when nothing's held). */
  release(): void;
  /** Is the music held now? */
  readonly held: boolean;
  subscribe(listener: () => void): () => void;
}

export function createMusicHold(deps: { hold(on: boolean): void }): MusicHold {
  /** Armed: the slot to hold (null for the first hike opened). */
  let armed: { slot: SlotRef | null } | null = null;
  let held = false;
  const listeners = new Set<() => void>();
  const changed = () => {
    for (const l of listeners) l();
  };
  return {
    arm({ crumb, marker }) {
      if (marker?.slot) armed = { slot: marker.slot };
      else if (crumb && !crumb.ended && HIKE_SCREENS.has(crumb.screen))
        armed = { slot: crumb.slot ?? null };
      else armed = null;
    },
    take(slot) {
      if (!armed || !slot || held) return false;
      if (armed.slot && !sameSlot(armed.slot, slot)) return false;
      armed = null;
      held = true;
      deps.hold(true);
      changed();
      return true;
    },
    release() {
      if (!held) return;
      held = false;
      deps.hold(false);
      changed();
    },
    get held() {
      return held;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
