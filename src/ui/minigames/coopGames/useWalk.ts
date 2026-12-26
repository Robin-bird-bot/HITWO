/**
 * Walking in a co-op game on a grid: the keys (WASD, the arrows, or a phone's
 * stick, which holds the arrows) become the ways held, and the game is told
 * only as they change.
 */
import { useEffect, useRef } from 'react';
import type { Mover, Way } from '../../../minigames/coopGames/walk';
import { keysHeld } from '../phone/useVirtualKeys';
import { useKeys } from '../quick/useQuick';
import { forget, press, release, waysNow, type HeldWay } from './ways';

export const KEY_WAY: Readonly<Record<string, Way>> = {
  ArrowUp: 0,
  w: 0,
  ArrowRight: 1,
  d: 1,
  ArrowDown: 2,
  s: 2,
  ArrowLeft: 3,
  a: 3,
};
const VECTOR: readonly { x: number; y: number }[] = [
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
];
/** Where a stick is pushed to hold these ways (the demo moves its stick). */
export const stickFor = (ways: readonly Way[]): { x: number; y: number } =>
  VECTOR[ways[0] ?? -1] ?? { x: 0, y: 0 };

export function useWalk({
  playing,
  walker,
  time,
  stick,
  go,
  onKey,
}: {
  playing: boolean;
  /** This player's hiker. */
  walker: Pick<Mover, 'x' | 'y' | 't'>;
  /** The game's seconds. */
  time: number;
  /** A phone's stick, not keys. */
  stick: boolean;
  go(ways: readonly Way[]): void;
  /** The game's other keys: true for one it takes. */
  onKey(key: string): boolean;
}): void {
  const held = useRef<HeldWay[]>([]);
  const told = useRef('');
  const tell = () => {
    held.current = forget(held.current, walker, time);
    const ways = waysNow(held.current, walker, time, stick);
    if (ways.join() === told.current) return;
    told.current = ways.join();
    go(ways);
  };
  const was = useRef(false);
  useEffect(() => {
    // A phone's stick pushed through the 3, 2, 1 counts from the start.
    if (playing && !was.current)
      for (const k of keysHeld()) {
        const way = KEY_WAY[k];
        if (way !== undefined && !held.current.some((h) => h.way === way && h.up === null))
          held.current = press(held.current, way, walker);
      }
    // Between two boards (Clear the Trail's next hiker) nothing's held.
    if (!playing && was.current) {
      held.current = [];
      told.current = '';
    }
    was.current = playing;
    if (playing) tell();
  });
  useKeys(
    playing,
    (k, e) => {
      const way = KEY_WAY[k];
      if (way === undefined) return e.repeat ? k === ' ' : onKey(k);
      // A key that's still held counts from its next repeat: one held through
      // the 3, 2, 1, or since before the window lost focus.
      if (e.repeat && held.current.some((h) => h.way === way && h.up === null)) return true;
      held.current = press(held.current, way, walker);
      tell();
      return true;
    },
    (k) => {
      const way = KEY_WAY[k];
      if (way === undefined) return;
      held.current = release(held.current, way, time);
      tell();
    },
    true,
  );
  // A key held while the window loses focus never comes up: forget them all.
  useEffect(() => {
    const blur = () => {
      held.current = [];
    };
    window.addEventListener('blur', blur);
    return () => window.removeEventListener('blur', blur);
  }, []);
}
