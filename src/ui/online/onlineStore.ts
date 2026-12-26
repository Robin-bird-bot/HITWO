/**
 * The room this device is in (87-online-co-op.md): one session for the whole
 * app, so it carries on when Play Together's screens give way to Hiker
 * Select, packing and the hike. With it, the hike's own link between the
 * room and the game store (hikeRoom.ts), and what the game screen hears of it.
 */
import { useMemo, useSyncExternalStore } from 'react';
import type { PlayerCard } from '../../net/protocol';
import { startPretend, type PretendOptions } from '../../net/pretend';
import type { CoopState, PlayerIndex } from '../../engine/coop';
import type { Action } from '../../engine/types';
import type { GalGame, GalPick } from '../../net/gallery';
import type { LiveKind, MgFrame, MgOp } from '../../net/mg';
import { campOf } from '../../net/campLink';
import type { Camp } from '../../net/campRoom';
import type { BoardSetup } from '../../net/roomSettings';
import { hikeRoom, type HikeRoom, type LiveListener } from '../../net/hikeRoom';
import type { PackRoom } from '../../net/packRoom';
import type { TradeBook, TradeNews, TradeRoom } from '../../net/trades';
import { makeRoomCode, readRoomCode } from '../../net/roomCode';
import {
  createSession,
  hostHere,
  inHike,
  onTheWay,
  realLinks,
  type Session,
  type SessionState,
} from '../../net/session';
import type { PlayerColorId } from '../../content/playerColors';
import { gameStore } from '../app/gameStore';
import { playerName } from '../together/togetherWords';

export interface OnlineOptions {
  /** This device's card (the pass's name, favorite and first color) and its spots' colors. */
  card: PlayerCard;
  colors: readonly string[];
  /** The Locked hikers this pass has opened (in dev mode, every ready one). */
  unlocked: readonly string[];
  /** The pass's id: a player who comes back gets their own hikers by it. */
  pass: string;
  /** The hikers picked on Who's Playing?: this player's in the Gallery with friends. */
  picks?: readonly string[];
  /** What this pass gives the settings board, if it hosts (87, section 2.3). */
  setup?: BoardSetup;
  /** Where debug is on: the pretend player (61, section 9). */
  pretend?: PretendOptions | null;
}

/** What the game screen hears of the room. */
export type HikeNews =
  /** The host said no to a tap: why. */
  | { news: 'refused'; why: string; action: Action }
  /** The host is waiting for this player. */
  | { news: 'nudged' }
  /** Something happened to a trade of this player's (97, section 5). */
  | { news: 'trade'; trade: TradeNews }
  /** A player's copy had drifted, and was put right (debug only). */
  | { news: 'resynced'; seat: number };

let session: Session | null = null;
let hike: HikeRoom | null = null;
/** The Trailhead's camp: the room's while everyone's in the lobby (87, section 2.3). */
let camp: Camp | null = null;
/** It runs with the lobby, the Gallery and all: the host passes everyone's places on. */
const runCamp = () => {
  const at = session?.get().screen;
  if (at === 'lobby') camp?.run();
  else camp?.stop();
};
const listeners = new Set<(n: HikeNews) => void>();
const hear = (n: HikeNews) => {
  for (const fn of [...listeners]) fn(n);
};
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

/** This device went from the lobby to the Gallery (88, section 8): the link stays up. */
let inGallery = false;
/** The hike is on its way (or on), or everyone's in the Gallery: the room outlives Play Together's screens. */
export const roomGoesOn = (s: SessionState): boolean => inHike(s) || inGallery;

/** This device's card for a room, from its pass. */
type Mine = Pick<OnlineOptions, 'card' | 'colors' | 'unlocked' | 'pass' | 'setup'>;

export const onlineStore = {
  get: (): Session | null => session,
  camp: (): Camp | null => camp,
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
      pass: opts.pass,
      links: realLinks(),
      ...(opts.setup ? { setup: opts.setup } : {}),
      ...(pretend ? { pretend: () => startPretend(pretend).transport } : {}),
    });
    session.subscribe(tell);
    camp = campOf(session);
    session.subscribe(runCamp);
    const room = hikeRoom({
      session,
      store: gameStore,
      news: {
        refused: (why, action) => hear({ news: 'refused', why, action }),
        nudged: () => hear({ news: 'nudged' }),
        resynced: (seat) => hear({ news: 'resynced', seat }),
      },
    });
    hike = room;
    room.mg.subscribe(tell);
    room.pack.subscribe(tell);
    room.trades.subscribe(tell);
    room.trades.onNews((trade) => hear({ news: 'trade', trade }));
    room.gallery.picks(opts.picks ?? []);
    session.run();
    if (typeof window !== 'undefined') window.addEventListener('pagehide', bye);
    tell();
    return session;
  },
  /** Packing for the hike, everyone at once (87, section 3.2). */
  packing: (): PackRoom | null => hike?.pack ?? null,
  /** Trades between players (97, section 5). */
  trades: (): TradeRoom | null => hike?.trades ?? null,
  /** The host: the hike is in the game store, so everyone gets it. */
  startHike(): void {
    hike?.start();
    // Whoever left while everyone packed is out of it: the host has their hikers.
    for (const [player, x] of session?.get().seats.entries() ?? []) {
      const seat = player as PlayerIndex;
      if (x.gone && !gameStore.online.get()?.coop?.left?.includes(seat)) {
        gameStore.dispatch({ type: 'leaveHike', player: seat });
      }
    }
  },
  /**
   * The host opens a saved hike's room again (section 7), with its code, and
   * the others come back to it. The hike is in the game store.
   */
  reopen(coop: CoopState, mine: Mine): void {
    this.close();
    const code = (coop.room && readRoomCode(coop.room)) || makeRoomCode(Math.random);
    this.open(mine).reopen(
      code,
      coop.players.map((p, i) => ({
        // Only the host's portrait is known here; the others bring theirs back.
        card: { ...mine.card, name: p.name, colorId: p.colorId },
        pass: p.passId,
        gone: !!coop.left?.includes(i as 0),
      })),
    );
    this.startHike();
  },
  /** The host: a sound on this player's device (at most every [15] s). */
  nudge: (seat: number): boolean => hike?.nudge(seat, Date.now()) ?? false,
  /** What this player did in the minigame everyone's in (88, section 1). */
  mg(op: MgOp): void {
    hike?.mg.send(op);
  },
  frame: (): MgFrame | null => hike?.mg.get() ?? null,
  /** …and what goes past it, straight to the others in it (88, sections 2 to 5). */
  live(kind: LiveKind, data: unknown): void {
    hike?.mg.live(kind, data);
  },
  onLive: (fn: LiveListener): (() => void) => hike?.mg.onLive(fn) ?? (() => {}),
  /** The Gallery with friends (88, section 8). */
  gallery: {
    /** This device is in the Gallery with the link still up, or back out of it. */
    here(on: boolean): void {
      inGallery = on;
    },
    game: (): GalGame | null => hike?.gallery.get() ?? null,
    picks: (ids: readonly string[]): void => hike?.gallery.picks(ids),
    play: (pick: GalPick): void => hike?.gallery.play(pick),
    stop: (): void => hike?.gallery.stop(),
  },
  onNews(fn: (n: HikeNews) => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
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
    inGallery = false;
    if (!session) return;
    const old = session;
    session = null;
    camp?.stop();
    camp = null;
    hike?.stop();
    hike = null;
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

/**
 * Something of the room's. A new getter every draw, on purpose: with the same
 * one, React 18.3 misses the next change when the component that reads it also
 * sets its own state while drawing (its second pass takes the value as already
 * noted), and a lost player's card stayed up after they came back.
 */
function useRoomValue<T>(get: () => T): T {
  const now = () => get();
  return useSyncExternalStore(onlineStore.subscribe, now, now);
}

/** The room as it stands, or null in none. */
export const useOnlineRoom = (): SessionState | null => useRoomValue(onlineStore.state);

/** A joiner's hike is up (their screen goes to it). Only redraws when that changes. */
const joinedHike = (): boolean => {
  const s = session?.get();
  return s?.role === 'joiner' && s.screen === 'hike';
};
export const useJoinedHike = (): boolean => useRoomValue(joinedHike);

/** The host's saved hike that's going on (93, section 2.4): its slot, for the app to open. */
const resumeSlot = (): number | null => session?.get().resumed?.slot ?? null;
export const useResumeSlot = (): number | null => useRoomValue(resumeSlot);

/** The packing everyone's at ('' for none): a new one each time it opens on this device. */
const packingKey = (): string => hike?.pack.key() ?? '';
export const usePackingKey = (): string => useRoomValue(packingKey);

/** Everyone in the room as they pack: names and colors, in a line that only changes with them. */
const packers = (): string => {
  const s = session?.get();
  return JSON.stringify(
    s?.seats.map((x, i) => [playerName(x.card, i + 1), s.select?.colors[i] ?? x.card.colorId]) ??
      [],
  );
};
export function usePackers(): readonly { name: string; colorId: PlayerColorId }[] {
  const now = useRoomValue(packers);
  return useMemo(
    () =>
      (JSON.parse(now) as [string, PlayerColorId][]).map(([name, colorId]) => ({ name, colorId })),
    [now],
  );
}

/** Who's away, as the seats' numbers in order (`1,3`), so a new ping redraws nothing. */
const awaySeats = (): string => {
  const s = session?.get();
  if (!s || (s.screen !== 'hike' && !onTheWay(s))) return '';
  return s.seats.flatMap((x, i) => (x.away && !x.gone ? [i] : [])).join(',');
};
export function useAway(): readonly number[] {
  const now = useRoomValue(awaySeats);
  return useMemo(() => (now ? now.split(',').map(Number) : []), [now]);
}

/** The trades this player has open. */
const NO_TRADES: TradeBook = [];
const tradeBook = (): TradeBook => hike?.trades.get() ?? NO_TRADES;
export const useTradeBook = (): TradeBook => useRoomValue(tradeBook);

/** The minigame everyone's in, as the host has it. */
export const useMgFrame = (): MgFrame | null => useRoomValue(onlineStore.frame);

/** This device's hike: its own, or the room it opened. */
const isHost = (): boolean => session?.get().role !== 'joiner';
export const useIsHost = (): boolean => useRoomValue(isHost);

/** Is the host reachable (always, on the host)? */
const hostUp = (): boolean => {
  const s = session?.get();
  return !s || s.screen !== 'hike' || hostHere(s);
};
export const useHostUp = (): boolean => useRoomValue(hostUp);

/** The Gallery's game that's on for everyone (88, section 8). */
export const useGalGame = (): GalGame | null => useRoomValue(onlineStore.gallery.game);

/** Is a Play Together link up, with everyone in the lobby (or the Gallery)? */
const linked = (): boolean => {
  const s = session?.get();
  return !!s && s.screen === 'lobby' && s.seats.length > 1;
};
export const useLinked = (): boolean => useRoomValue(linked);

/** Where the room's own screens are, as the Gallery needs it: Hiker Select or the test calls everyone back. */
const called = (): boolean => {
  const at = session?.get().screen;
  return at === 'select' || at === 'test';
};
export const useCalled = (): boolean => useRoomValue(called);

/** This device's seat in the room. */
const mySeat = (): number => session?.get().mySeat ?? 0;
export const useMySeat = (): number => useRoomValue(mySeat);
