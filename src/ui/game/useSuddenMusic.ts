/**
 * The reopened hike after a sudden ending (75-phone-memory-for-real.md,
 * section 6): as the game screen opens, before any music is asked for, the
 * hold is taken if this is the hike that ended suddenly. It's let go when the
 * first phase ends, by PLAY MUSIC, or on leaving the hike. The toast shows for
 * [8] s once the hike is showing (not under its loading screen), or until the
 * music comes back.
 */
import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { BALANCE } from '../../config/balance';
import { gameStore } from '../app/gameStore';
import { musicHold } from '../app/musicHoldApp';

export function useSuddenMusic(
  phaseKey: string,
  showing: boolean,
): { toast: boolean; playMusic(): void } {
  // A layout effect runs before every screen's music effect, so nothing starts first.
  useLayoutEffect(() => {
    musicHold.take(gameStore.where());
    return () => musicHold.release();
  }, []);
  const [openedIn] = useState(phaseKey);
  useEffect(() => {
    if (phaseKey !== openedIn) musicHold.release();
  }, [phaseKey, openedIn]);
  const held = useSyncExternalStore(
    (l) => musicHold.subscribe(l),
    () => musicHold.held,
  );
  // The toast goes after [8] s; the music still waits for the phase to end.
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!held || !showing) return;
    const id = window.setTimeout(() => setGone(true), BALANCE.audio.suddenToastSec * 1000);
    return () => window.clearTimeout(id);
  }, [held, showing]);
  return { toast: held && showing && !gone, playMusic: () => musicHold.release() };
}
