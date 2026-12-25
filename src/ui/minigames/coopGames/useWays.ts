/**
 * Directions held in a co-op game that isn't on a grid: WASD, the arrows, or
 * a phone's stick or buttons (which hold the arrows). The game is told only
 * as they change, and only the ways this player has.
 */
import { useEffect, useRef } from 'react';
import type { Way } from '../../../minigames/coopGames/walk';
import { keysHeld } from '../phone/useVirtualKeys';
import { useKeys } from '../quick/useQuick';
import { KEY_WAY } from './useWalk';

const ALL: readonly Way[] = [0, 1, 2, 3];

export function useWays({
  playing,
  mine = ALL,
  tell,
  onKey = () => false,
}: {
  playing: boolean;
  /** The ways this player steers. */
  mine?: readonly Way[];
  /** Every way held now, the newest first. */
  tell(ways: readonly Way[]): void;
  /** The game's other keys: true for one it takes. */
  onKey?(key: string): boolean;
}): void {
  const held = useRef<readonly Way[]>([]);
  const hold = (ways: readonly Way[]) => {
    if (ways.join() === held.current.join()) return;
    held.current = ways;
    tell(ways);
  };
  useKeys(
    playing,
    (k, e) => {
      const way = KEY_WAY[k];
      if (way === undefined) return e.repeat ? k === ' ' : onKey(k);
      // One held since before it could count (the 3, 2, 1) counts from its next repeat.
      if (mine.includes(way) && !held.current.includes(way)) hold([way, ...held.current]);
      return true;
    },
    (k) => {
      const way = KEY_WAY[k];
      if (way !== undefined) hold(held.current.filter((w) => w !== way));
    },
    true,
  );
  // A phone's stick pushed through the 3, 2, 1 counts from the start.
  const start = useRef(() => {});
  useEffect(() => {
    start.current = () => {
      const ways = keysHeld().map((k) => KEY_WAY[k]);
      hold(mine.filter((w) => ways.includes(w)));
    };
  });
  useEffect(() => {
    if (playing && keysHeld().length) start.current();
  }, [playing]);
  // A key held while the window loses focus never comes up: let go of them all.
  const letGo = useRef(() => {});
  useEffect(() => {
    letGo.current = () => hold([]);
  });
  useEffect(() => {
    const blur = () => letGo.current();
    window.addEventListener('blur', blur);
    return () => window.removeEventListener('blur', blur);
  }, []);
}
