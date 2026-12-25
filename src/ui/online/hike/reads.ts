/**
 * The party windows this device has read (87-online-co-op.md, section 4.7):
 * the night's recap and events, and the storm's and smog's notices, which
 * each device shows by itself. Its CONTINUE goes to the hike once nothing of
 * this player's own is open and the window before it has closed for everyone.
 */
import { useEffect, useState } from 'react';
import type { Action, GameState } from '../../../engine';
import { somethingOpenFor } from '../../../engine/coop';
import { partyWindow } from '../../../engine/online';
import { hasContinued, meOf, openWindow } from '../trail';

/** What to do with the first window this device has read and not yet continued: press, wait, or drop it. */
export function nextRead(
  state: GameState,
  reads: readonly string[],
): { window: string; do: 'press' | 'wait' | 'drop' } | null {
  const window = reads[0];
  const c = state.coop;
  if (!window || !c) return null;
  const me = meOf(state);
  if (window === c.closed || hasContinued(state, me, window)) return { window, do: 'drop' };
  // The recap is the rules' own window: gone once the night is.
  if (window.startsWith('recap:') && partyWindow(state) !== window) return { window, do: 'drop' };
  const open = openWindow(state);
  const before = !!open && open !== window;
  return { window, do: before || somethingOpenFor(state, me) ? 'wait' : 'press' };
}

/** A window that waits for this player, but isn't one their screen shows by itself. */
export function strayWindow(state: GameState, showing: readonly string[]): string | null {
  const c = state.coop;
  const open = c?.readyFor && c.readyFor !== c.closed ? c.readyFor : null;
  if (!open || partyWindow(state) || showing.includes(open)) return null;
  return hasContinued(state, meOf(state), open) ? null : open;
}

/** How long a stray window waits before it's continued by itself (ms): its own screen may be on its way. */
const STRAY_MS = 2500;

export function useReads(
  state: GameState,
  on: boolean,
  /** The windows this device shows now, or is about to. */
  showing: readonly string[],
  send: (action: Action) => void,
): { read(window: string): void; hasRead(window: string): boolean } {
  const [reads, setReads] = useState<readonly string[]>([]);
  const [all, setAll] = useState<readonly string[]>([]);
  const next = on ? nextRead(state, reads) : null;
  if (next?.do === 'drop') setReads((r) => r.filter((w) => w !== next.window));
  const press = next?.do === 'press' ? next.window : null;
  const me = meOf(state);
  useEffect(() => {
    if (!press) return;
    const go = () => send({ type: 'partyContinue', player: me, window: press });
    go();
    // A tap lost on its way (the host was gone a moment) goes again.
    const t = window.setInterval(go, 3000);
    return () => window.clearInterval(t);
    // Once per window; `send` is this render's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [press, me]);
  const read = (window: string) => {
    setReads((r) => (r.includes(window) ? r : [...r, window]));
    setAll((r) => (r.includes(window) ? r : [...r.slice(-20), window]));
  };
  const stray = on ? strayWindow(state, showing) : null;
  useEffect(() => {
    if (!stray) return;
    const t = window.setTimeout(
      () => setReads((r) => (r.includes(stray) ? r : [...r, stray])),
      STRAY_MS,
    );
    return () => window.clearTimeout(t);
  }, [stray]);
  return { read, hasRead: (window) => all.includes(window) };
}
