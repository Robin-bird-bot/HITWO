/**
 * Watching another player's practice (97-co-op-changes.md, section 4.2).
 *
 * - **The one watching** says so (`watchPractice`), and again now and then;
 *   when they stop, that too. They ask for all of it when they have nothing
 *   yet, or missed some.
 * - **The one practicing** sends what's on their screen (`practiceFeed`) while
 *   at least one player watches, and nothing otherwise.
 *
 * It never touches the frame: watching isn't practicing, and nobody's READY
 * changes with it.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { BALANCE } from '../../../config/balance';
import {
  createFeedIn,
  parseFeedPart,
  type FeedIn,
  type FeedOpen,
  type FeedOut,
} from '../../../minigames/practiceFeed';
import { onlineStore } from '../onlineStore';

const W = BALANCE.online.minigames.watchPractice;

/** A `watchPractice` message: whose practice (their seat), and whether they need all of it. */
export interface WatchSaid {
  id: string;
  to: number;
  on: boolean;
  all?: true;
}

export function parseWatchSaid(v: unknown): WatchSaid | null {
  if (typeof v !== 'object' || v === null) return null;
  const { id, to, on, all } = v as Record<string, unknown>;
  if (typeof id !== 'string' || typeof to !== 'number' || typeof on !== 'boolean') return null;
  return { id, to, on, ...(all === true ? { all: true as const } : {}) };
}

/** Who's watching this device's practice. */
export interface WatcherList {
  hear(seat: number, said: WatchSaid, at: number): void;
  /** In seat order. One who hasn't said so for a while is gone. */
  seats(at: number): number[];
  /** Whether someone needs all of it: asked once. */
  needAll(): boolean;
}

export function createWatchers(): WatcherList {
  const last = new Map<number, number>();
  let all = false;
  return {
    hear(seat, said, at) {
      if (!said.on) {
        last.delete(seat);
        return;
      }
      if (said.all || !last.has(seat)) all = true;
      last.set(seat, at);
    },
    seats(at) {
      for (const [seat, t] of last) if (at - t > W.goneSec * 1000) last.delete(seat);
      return [...last.keys()].sort((a, b) => a - b);
    },
    needAll() {
      const was = all;
      all = false;
      return was;
    },
  };
}

/** The practicing device's: its feed goes out while someone watches. Returns who does (their seats). */
export function useWatchers(id: string, me: number, out: FeedOut | null): readonly number[] {
  const [seats, setSeats] = useState<readonly number[]>([]);
  const now = useRef(out);
  useEffect(() => {
    now.current = out;
  });
  const on = !!out;
  useEffect(() => {
    if (!on) return;
    const who = createWatchers();
    let shown = '';
    let told: FeedOut | null = null;
    const off = onlineStore.onLive((kind, data, seat) => {
      const said = kind === 'watchPractice' ? parseWatchSaid(data) : null;
      if (said && said.id === id && said.to === me) who.hear(seat, said, Date.now());
    });
    const tell = () => {
      const watching = who.seats(Date.now());
      if (watching.join() !== shown) {
        shown = watching.join();
        setSeats(watching);
      }
      const feed = now.current;
      if (!feed || !watching.length) return;
      // A run nobody has seen any of goes out whole.
      const all = who.needAll() || told !== feed;
      told = feed;
      for (const part of feed.tell(all)) onlineStore.live('practiceFeed', part);
    };
    // real time: messages between devices.
    const t = window.setInterval(tell, 1000 / W.perSec);
    return () => {
      off();
      window.clearInterval(t);
      setSeats([]);
    };
  }, [id, me, on]);
  return seats;
}

/** The watching device's: another player's practice as it comes, or null with nobody watched. */
export function useWatchPractice(
  id: string,
  seat: number | null,
): { feed: FeedIn; up: { run: number; open: FeedOpen } | null } | null {
  const feed = useMemo(() => (seat === null ? null : createFeedIn()), [seat]);
  useEffect(() => {
    if (!feed || seat === null) return;
    const say = (on: boolean) =>
      onlineStore.live('watchPractice', {
        id,
        to: seat,
        on,
        ...(on && feed.behind() ? { all: true } : {}),
      } satisfies WatchSaid);
    let said = 0;
    const again = () => {
      said = Date.now();
      say(true);
    };
    const off = onlineStore.onLive((kind, data, from) => {
      const part = kind === 'practiceFeed' && from === seat ? parseFeedPart(data) : null;
      if (part) feed.hear(part);
    });
    again();
    // real time: messages between devices. Missing some, it asks at once.
    const t = window.setInterval(() => {
      const wait = feed.behind() ? 1 : W.againSec;
      if (Date.now() - said >= wait * 1000) again();
    }, 250);
    return () => {
      off();
      window.clearInterval(t);
      say(false);
    };
  }, [feed, id, seat]);
  const up = useSyncExternalStore(
    feed?.subscribe ?? NEVER,
    () => feed?.run() ?? null,
    () => null,
  );
  return useMemo(() => (feed ? { feed, up } : null), [feed, up]);
}
const NEVER = () => () => {};

/**
 * Keys do nothing to a practice that's only watched: they're stopped before
 * the game's screen hears them. Escape and Tab still work, and so does typing
 * in a box over it.
 */
export function useNoKeys(on: boolean): void {
  useEffect(() => {
    if (!on) return;
    const stop = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Tab') return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      e.stopPropagation();
    };
    window.addEventListener('keydown', stop, true);
    window.addEventListener('keyup', stop, true);
    return () => {
      window.removeEventListener('keydown', stop, true);
      window.removeEventListener('keyup', stop, true);
    };
  }, [on]);
}
