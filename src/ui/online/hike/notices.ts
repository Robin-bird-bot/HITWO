/**
 * Noticing it's your move (87-online-co-op.md, section 5.4): a soft sound when
 * something new waits for this player, the page's title while it's hidden,
 * and the TURN TIMER.
 */
import { useEffect, useRef, useState } from 'react';
import { sfx } from '../../../audio/engine';
import type { GameState } from '../../../engine';
import { isOnline } from '../../../engine/coop';
import { YOUR_MOVE_TITLE } from '../onlineWords';
import { roundKey } from '../../../engine/online';
import { planningNow, yourMove } from '../trail';

/** `more`: something outside the hike's state that waits for them (their turn in a minigame). */
export function useYourMove(state: GameState, more: string | null = null): void {
  const key = isOnline(state) ? (more ?? yourMove(state)) : null;
  const heard = useRef(key);
  useEffect(() => {
    if (key === heard.current) return;
    heard.current = key;
    if (key) sfx('ui.toast');
  }, [key]);
  const waits = !!key;
  useEffect(() => {
    if (!waits) return;
    const title = document.title;
    const show = () => {
      document.title = document.visibilityState === 'hidden' ? YOUR_MOVE_TITLE : title;
    };
    show();
    document.addEventListener('visibilitychange', show);
    return () => {
      document.removeEventListener('visibilitychange', show);
      document.title = title;
    };
  }, [waits]);
}

/** The seconds left, and the round they're of: a new round starts with all of them. */
export interface RoundClock {
  round: string;
  left: number;
}

export const leftIn = (clock: RoundClock, round: string, sec: number): number =>
  clock.round === round ? clock.left : sec;

/** One second less in this round. A tick still on its way when the round changes never counts in the next. */
export const tick = (clock: RoundClock, round: string, sec: number): RoundClock => ({
  round,
  left: Math.max(0, leftIn(clock, round, sec) - 1),
});

/** Whole seconds left to plan this round, or null with no timer; `onUp` at zero, once a second until it takes. */
export function useTurnTimer(state: GameState, onUp: () => void): number | null {
  const sec = isOnline(state) ? (state.coop?.timer ?? 0) : 0;
  const on = sec > 0 && planningNow(state);
  const key = roundKey(state);
  const [clock, setClock] = useState<RoundClock>({ round: key, left: sec });
  const left = leftIn(clock, key, sec);
  const up = useRef(onUp);
  useEffect(() => {
    up.current = onUp;
  });
  useEffect(() => {
    if (!on) return;
    const t = window.setInterval(() => setClock((c) => tick(c, key, sec)), 1000);
    return () => window.clearInterval(t);
  }, [on, key, sec]);
  useEffect(() => {
    if (!on || left > 0) return;
    up.current();
    // Something of theirs was still open: again a moment later.
    const t = window.setInterval(() => up.current(), 1000);
    return () => window.clearInterval(t);
  }, [on, left]);
  return on ? left : null;
}
