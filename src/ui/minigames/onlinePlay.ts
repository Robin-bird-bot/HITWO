/**
 * A minigame on several devices (88-minigames-online.md): what the online
 * hike tells the game, and how the game tells the other devices what it's
 * doing. The ways are in `src/minigames/online.ts`.
 *
 * - **Everyone at once** (`each`): the game has only this player's hikers.
 *   `useGameMarks` tells the others how each is doing, for their corner strip
 *   (the shared `useReportOnce` calls it, so every turn game does). On one
 *   map (`oneMap`) they show on it too (`Ghosts.tsx`).
 * - **One at a time, everyone watching** (`one`): the game has every hiker,
 *   and `useWatched` runs it on the device of the one who's up, and draws it
 *   on the others.
 *
 * On one device (`null`) nothing changes.
 */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { BALANCE } from '../../config/balance';
import { marksOf } from '../../minigames/marks';
import { parseWatch, type OnlineMode, type WatchMsg } from '../../minigames/online';
import type { MinigameResult } from '../../minigames/types';
import type { LiveKind, MgFrame } from '../../net/mg';

const N = BALANCE.online.minigames;

/** Something from another player's device: what, whose (their seat), and when it came (ms). */
export type OnlineHeard = (kind: LiveKind, data: unknown, seat: number, at: number) => void;

export interface OnlinePlayer {
  seat: number;
  name: string;
  /** Their color's still shade, and whether dark text reads better on it. */
  color: string;
  light?: boolean;
  /** Their hikers in this game. */
  hikers: readonly string[];
}

export interface OnlinePlayContext {
  mode: Exclude<OnlineMode, 'queue'>;
  /** This player's seat. */
  me: number;
  /** This device is the host's: it keeps the game everyone's in. */
  host: boolean;
  /** Everyone with hikers in the game, in seat order. */
  players: readonly OnlinePlayer[];
  /** Who does what, as picked at Line up (Abandoned Ranger Station's cameras), by seat. */
  roles?: MgFrame['roles'];
  /** This device plays this hiker now: its own, or one the host's bot plays. */
  plays(id: string): boolean;
  /** The seats whose players are gone: nothing comes from them. */
  gone: readonly number[];
  /** This device came to it after it had started (its page was closed): it has nothing of it yet. */
  late: boolean;
  /** `each`, on one map: the game takes the same one for everybody, and the others' hikers show on it (96, section 1). */
  oneMap?: boolean;
  /** The others' pointers show over the game. */
  pointers?: boolean;
  /** When the game starts running, after the count-in, on this device's clock (ms). */
  runsAt: number;
  send(kind: LiveKind, data: unknown): void;
  hear(fn: OnlineHeard): () => void;
  /** `one`: the hiker who's up, so the host's bot plays when their player is gone. */
  up(id: string | undefined): void;
}

export const OnlinePlay = createContext<OnlinePlayContext | null>(null);

/** The game's place in an online hike, or null on one device. */
export const useOnlinePlay = (): OnlinePlayContext | null => useContext(OnlinePlay);

/** How see-through another player's hiker is (88, section 2). */
export const SEE_THROUGH = N.otherOpacity;

/**
 * `one`: each hiker's player's seat, for a game's rules about who can do what
 * (none on one device). Who plays never changes mid-game.
 */
export function useSeats(): Readonly<Record<string, number>> | undefined {
  const play = useOnlinePlay();
  const [seats] = useState(() =>
    play?.mode === 'one'
      ? Object.fromEntries(play.players.flatMap((p) => p.hikers.map((id) => [id, p.seat])))
      : undefined,
  );
  return seats;
}

/**
 * `each`: how this player's hikers are doing goes to the others, as it
 * changes. `result` gives the marks once the game's over.
 */
export function useGameMarks<S extends { over: boolean }>(
  game: S,
  result: (s: S) => MinigameResult,
): void {
  const play = useOnlinePlay();
  const marks = play?.mode === 'each' ? marksOf(game, game.over ? result(game) : undefined) : null;
  const key = marks ? JSON.stringify(marks) : '';
  const sendRef = useRef<() => void>(() => {});
  useEffect(() => {
    sendRef.current = () => {
      if (marks) play?.send('marks', marks);
    };
  });
  useEffect(() => {
    if (!key) return;
    sendRef.current();
    // Again now and then, for someone who has just come back.
    // real time: messages between devices.
    const t = window.setInterval(() => sendRef.current(), N.againSec * 1000);
    return () => window.clearInterval(t);
  }, [key]);
}

/**
 * `one`: a game every device has, played by one of them at a time. `who` is
 * the hiker who's up in a state. The device that plays them runs it and sends
 * its state; the others draw what comes. Returns whether this device is only
 * watching now (its clock and input stop).
 */
export function useWatched<S extends { over: boolean }>(
  game: S,
  setGame: Dispatch<SetStateAction<S>>,
  who: (s: S) => string | undefined,
): boolean {
  const play = useOnlinePlay();
  const on = play?.mode === 'one';
  // A device that came late has nothing right until a state arrives.
  const [ready, setReady] = useState(() => !on || !play.late);
  const up = game.over ? undefined : who(game);
  const mine = !on || (ready && up !== undefined && play.plays(up));
  const n = useRef(0);
  const last = useRef<S | null>(null);
  const wasMine = useRef(mine);
  const now = useRef({ game, play });
  useEffect(() => {
    now.current = { game, play };
  });

  const tellUp = play?.up;
  useEffect(() => {
    if (on) tellUp?.(up);
  }, [on, tellUp, up]);

  // What comes from the one who's playing.
  const hear = play?.hear;
  useEffect(() => {
    if (!on || !hear) return;
    return hear((kind, data) => {
      if (kind === 'hello') {
        // Someone's back: whoever has a newer state than nothing answers.
        const { game: g, play: p } = now.current;
        if (n.current > 0) p?.send('watch', { n: n.current, game: g } satisfies WatchMsg<S>);
        return;
      }
      if (kind !== 'watch') return;
      const msg = parseWatch(data);
      if (!msg || msg.n <= n.current) return;
      n.current = msg.n;
      last.current = msg.game as S;
      setReady(true);
      setGame(msg.game as S);
    });
  }, [on, hear, setGame]);

  // A device that came late asks for the game until it has it.
  const send = play?.send;
  useEffect(() => {
    if (ready || !send) return;
    send('hello', {});
    // real time: messages between devices.
    const t = window.setInterval(() => send('hello', {}), 1000);
    return () => window.clearInterval(t);
  }, [ready, send]);

  // While it's this device's: its state goes out as it changes, a few times a second…
  useEffect(() => {
    if (!on || !mine || !send) return;
    let quiet = 0;
    const tell = () => {
      const g = now.current.game;
      const same = g === last.current;
      quiet = same ? quiet + 1 : 0;
      if (same && quiet < N.watchPerSec) return;
      quiet = 0;
      last.current = g;
      n.current += 1;
      send('watch', { n: n.current, game: g } satisfies WatchMsg<S>);
    };
    // real time: messages between devices.
    const t = window.setInterval(tell, 1000 / N.watchPerSec);
    return () => window.clearInterval(t);
  }, [on, mine, send]);

  // …and at once as their turn ends, since the next one's device takes over from it.
  useEffect(() => {
    const had = wasMine.current;
    wasMine.current = mine;
    if (!on || !had || mine || !send || game === last.current) return;
    last.current = game;
    n.current += 1;
    send('watch', { n: n.current, game } satisfies WatchMsg<S>);
  }, [on, mine, send, game]);

  return !mine;
}
