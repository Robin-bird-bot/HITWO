/**
 * A game that starts on several devices at one moment (88-minigames-online.md,
 * section 1): the host says when, and each device waits for it on its own
 * clock.
 */
import { useEffect, useState } from 'react';
import { BALANCE } from '../../config/balance';
import { COUNT_IN_SEC, countsIn } from '../../minigames/countIn';
import type { MinigameInfo } from '../../minigames/types';

/** From the start to the game running (ms): the Woods Monster's clock, then the count-in. */
export const beforeGameMs = (info: Pick<MinigameInfo, 'countIn'>, intro: unknown): number =>
  ((intro ? BALANCE.woodsMonster.clockIntro.endSec : 0) + (countsIn(info) ? COUNT_IN_SEC : 0)) *
  1000;

/** Whether the moment (`at`, ms on this device's clock) has come. Always, with none. */
export function useBegun(at: number | undefined): boolean {
  const [begun, setBegun] = useState(() => at === undefined || Date.now() >= at);
  useEffect(() => {
    if (begun || at === undefined) return;
    // real time: everyone starts together.
    const t = window.setTimeout(() => setBegun(true), Math.max(0, at - Date.now()));
    return () => window.clearTimeout(t);
  }, [begun, at]);
  return begun;
}
