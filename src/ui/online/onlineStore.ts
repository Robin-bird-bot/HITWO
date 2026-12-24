/**
 * The room this device is in (87-online-co-op.md): one session for the whole
 * app, so it carries on when Play Together's screens give way to Hiker
 * Select, packing and the hike.
 */
import { useSyncExternalStore } from 'react';
import type { PlayerCard } from '../../net/protocol';
import { startPretend, type PretendOptions } from '../../net/pretend';
import { createSession, realLinks, type Session, type SessionState } from '../../net/session';

export interface OnlineOptions {
  /** This device's card (the pass's name, favorite and first color) and its spots' colors. */
  card: PlayerCard;
  colors: readonly string[];
  /** The Locked hikers this pass has opened (in dev mode, every ready one). */
  unlocked: readonly string[];
  /** Where debug is on: the pretend player (61, section 9). */
  pretend?: PretendOptions | null;
}

let session: Session | null = null;
const subs = new Set<() => void>();
const tell = () => {
  for (const fn of [...subs]) fn();
};
/** Play Together's screens have gone: the room closes, unless they're back at once. */
let letGo: ReturnType<typeof setTimeout> | null = null;
const keep = () => {
  if (letGo !== null) clearTimeout(letGo);
  letGo = null;
};
/** Closing the page leaves the room, so the others aren't left waiting on it. */
const bye = () => session?.stop();

/** The hike is on its way (or on): the room outlives Play Together's screens. */
export const roomGoesOn = (s: SessionState): boolean =>
  s.screen === 'select' && s.select?.stage === 'going';

export const onlineStore = {
  get: (): Session | null => session,
  /** A room to set up: the one still going, or a new one. */
  open(opts: OnlineOptions): Session {
    keep();
    if (session && session.get().screen !== 'pick') return session;
    this.close();
    const { pretend } = opts;
    session = createSession({
      card: opts.card,
      colors: opts.colors,
      unlocked: opts.unlocked,
      links: realLinks(),
      ...(pretend ? { pretend: () => startPretend(pretend).transport } : {}),
    });
    session.subscribe(tell);
    session.run();
    if (typeof window !== 'undefined') window.addEventListener('pagehide', bye);
    tell();
    return session;
  },
  /**
   * Play Together's screens closed: leaves the room, unless the hike is on its
   * way. A moment later, so screens that come straight back (React's strict
   * mode mounts them twice) find it still open.
   */
  release() {
    keep();
    letGo = setTimeout(() => {
      letGo = null;
      if (session && !roomGoesOn(session.get())) onlineStore.close();
    }, 0);
  },
  /** Leaves the room (saying `bye`). */
  close() {
    keep();
    if (!session) return;
    const old = session;
    session = null;
    if (typeof window !== 'undefined') window.removeEventListener('pagehide', bye);
    old.stop();
    tell();
  },
  subscribe(fn: () => void): () => void {
    subs.add(fn);
    return () => subs.delete(fn);
  },
  state: (): SessionState | null => session?.get() ?? null,
};

/** The room as it stands, or null in none. */
export const useOnlineRoom = (): SessionState | null =>
  useSyncExternalStore(onlineStore.subscribe, onlineStore.state, onlineStore.state);
