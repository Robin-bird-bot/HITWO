/**
 * Who's practicing in an online challenge's pop-up
 * (94-practice-postcards-and-version.md, section 2.5): each player's device
 * says so as a practice opens and closes, for the others' READY strip. The
 * game never waits for it: a player who's practicing isn't READY.
 */
import { useEffect, useMemo, useState } from 'react';
import { BALANCE } from '../../../config/balance';
import type { MgFrame } from '../../../net/mg';
import { onlineStore } from '../onlineStore';

/** What a `practice` message says, or null for anything else. */
export function parsePractice(data: unknown): { id: string; on: boolean } | null {
  if (typeof data !== 'object' || data === null) return null;
  const { id, on } = data as { id?: unknown; on?: unknown };
  return typeof id === 'string' && typeof on === 'boolean' ? { id, on } : null;
}

/** This device's own: it says when a practice opens, and when it's over. */
export function useSayPractice(id: string, on: boolean): void {
  useEffect(() => {
    if (!on) return;
    const say = () => onlineStore.live('practice', { id, on: true });
    say();
    // Again now and then: a message can go missing as a link drops, and a player can come back.
    // real time: messages between devices.
    const t = window.setInterval(say, BALANCE.online.minigames.againSec * 1000);
    return () => {
      window.clearInterval(t);
      onlineStore.live('practice', { id, on: false });
    };
  }, [id, on]);
}

/** The other players' seats that are practicing before this minigame: none once it starts, or once they're READY. */
export function usePracticing(frame: MgFrame): readonly number[] {
  const { id, turns, ready } = frame;
  const [heard, setHeard] = useState<{ id: string; seats: readonly number[] }>({
    id: '',
    seats: [],
  });
  // For each minigame: a room opened again (a saved hike's) comes after the trail screen.
  useEffect(() => {
    if (!id) return;
    return onlineStore.onLive((kind, data, seat) => {
      const said = kind === 'practice' ? parsePractice(data) : null;
      if (!said) return;
      setHeard((h) => {
        if (h.id === said.id && h.seats.includes(seat) === said.on) return h;
        const others = (h.id === said.id ? h.seats : []).filter((s) => s !== seat);
        return { id: said.id, seats: said.on ? [...others, seat] : others };
      });
    });
  }, [id]);
  return useMemo(
    () => (turns || heard.id !== id ? [] : heard.seats.filter((s) => !ready.includes(s))),
    [turns, heard, id, ready],
  );
}
