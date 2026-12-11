/**
 * The injury flash's queue (59-injuries-slots-and-black-diamond.md, section
 * 1): it reads the log's new events after each action (like the frames'
 * strips do), makes one group a moment, and shows the next once the trail is
 * free (`hold` false: no window, minigame or big screen over it). Nothing
 * replays on load. With the Injury flash setting off it queues nothing.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { BALANCE } from '../../config/balance';
import type { GameState } from '../../engine';
import { useInjuryFlash as useInjuryFlashSetting } from '../app/lookSettings';
import { injuryGroup, partyFills, type InjuryGroup } from './injuryStrips';

const F = BALANCE.injuries.flash;

export interface InjuryFlashQueue {
  /** The group showing now, if any. */
  group: InjuryGroup | null;
  /** Party slots filled by groups still waiting: they show empty until their chips land. */
  queuedFills: number;
  /** The group is done (its time is up, or a tap ended it). */
  end(): void;
}

export function useInjuryFlashQueue(state: GameState, hold: boolean): InjuryFlashQueue {
  const on = useInjuryFlashSetting();
  const seen = useRef(state.log.at(-1)?.id ?? -1);
  const [queue, setQueue] = useState<InjuryGroup[]>([]);
  const [shown, setShown] = useState<InjuryGroup | null>(null);

  // New events: one group a moment.
  useEffect(() => {
    const fresh = state.log.filter((e) => e.id > seen.current);
    if (!fresh.length) return;
    seen.current = fresh.at(-1)!.id;
    const group = on ? injuryGroup(state, fresh) : null;
    if (group) setQueue((q) => [...q, group]);
  }, [state, on]);

  // Turned off: nothing waits.
  if (!on && (queue.length || shown)) {
    setQueue([]);
    setShown(null);
  }
  // A window opening over the one showing puts it back first in line.
  if (hold && shown) {
    setQueue((q) => [shown, ...q]);
    setShown(null);
  }

  // The next shows once the trail has been free a moment (a window opening
  // with the same action never sees it start).
  useEffect(() => {
    if (shown || hold || !queue.length) return;
    const t = window.setTimeout(() => {
      const [next, ...rest] = queue;
      setQueue(rest);
      setShown(next ?? null);
    }, F.settleSec * 1000);
    return () => window.clearTimeout(t);
  }, [shown, hold, queue]);

  const end = useCallback(() => setShown(null), []);
  return { group: shown, queuedFills: partyFills(queue), end };
}
