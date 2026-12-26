/**
 * What a minigame's screen shows, kept so a practice can be watched
 * (97-co-op-changes.md, section 4.2). A game keeps its state with
 * `useFed('game', …)` in place of `useState(…)`, and it's the same as
 * `useState`, except:
 *
 * - **in an online practice** the pieces are put in the feed too, for whoever
 *   watches (`src/minigames/practiceFeed.ts`);
 * - **watching one**, they're what came from the player who's practicing, and
 *   setting one does nothing: nothing here can play, tick or change their game.
 *
 * A name is a piece's own, on every device: one screen never uses it twice.
 * State that's only about this device (a picture that has loaded, a finger on
 * the glass, a bot's last press) stays in `useState`.
 */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type SetStateAction,
} from 'react';
import type { FeedIn, FeedOut } from '../../minigames/practiceFeed';

/** This player's practice (`out`), or the one they're watching (`seen`). */
export type Feed = { out: FeedOut } | { seen: Pick<FeedIn, 'get' | 'subscribe'> };

export const PracticeFeed = createContext<Feed | null>(null);

/** This screen shows someone else's practice. */
export const useWatching = (): boolean => {
  const feed = useContext(PracticeFeed);
  return !!feed && 'seen' in feed;
};

const NEVER = () => () => {};
const NOTHING = () => {};

export function useFed<T>(name: string, initial: T | (() => T)): [T, Dispatch<SetStateAction<T>>] {
  const feed = useContext(PracticeFeed);
  const [own, setOwn] = useState<T>(initial);
  const out = feed && 'out' in feed ? feed.out : null;
  const seen = feed && 'seen' in feed ? feed.seen : null;
  const look = () => seen?.get(name);
  const theirs = useSyncExternalStore(seen?.subscribe ?? NEVER, look, look);
  useEffect(() => out?.put(name, own), [out, name, own]);
  useEffect(() => () => out?.drop(name), [out, name]);
  return seen ? [(theirs === undefined ? own : theirs) as T, NOTHING] : [own, setOwn];
}
