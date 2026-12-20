/**
 * Pass and play in a minigame (72-pass-and-play.md, section 7): what the play
 * stage tells the game, and how the game tells it when the device passes.
 *
 * - **turns:** the game says which hiker plays now (`useCoopActive`; the
 *   shared bottom bar does it for most games). Before the other player's
 *   first hiker the stage stops the game and shows the handoff.
 * - **time:** the game splits its length by the players (`useCoopOwners`
 *   gives its logic the owners) and, at the end of a part, stands still
 *   (`CoopRun.wait`); `useCoopWait` shows the handoff, then the 3-2-1, then
 *   lets it go on.
 * - **Counts by color:** `useCoopTeamOwners` gives any game the owners, so a
 *   player's hikers count together.
 *
 * Without pass and play (`null`) nothing changes.
 */
import { createContext, useContext, useEffect, useRef } from 'react';
import {
  sideNow,
  type CoopKind,
  type CoopRun,
  type CoopTeams,
  type Side,
} from '../../minigames/coop';

export interface CoopPlayContext {
  teams: CoopTeams;
  kind: CoopKind;
  /** A `turns` game's hiker playing now (or about to). */
  active(id: string | undefined): void;
  /** A `time` game's new part waits for `side`; `go` once CONTINUE and the count-in are done. */
  wait(side: Side, go: () => void): void;
}

export const CoopPlay = createContext<CoopPlayContext | null>(null);

/** The pass and play info in a minigame, or null. */
export const useCoopPlay = (): CoopPlayContext | null => useContext(CoopPlay);

/** A `time` game's owners, for its logic's parts (none otherwise). */
export function useCoopOwners(): CoopTeams['owners'] | undefined {
  const c = useCoopPlay();
  return c?.kind === 'time' ? c.teams.owners : undefined;
}

/** The owners for counting by color, in any pass and play game (none otherwise). */
export function useCoopTeamOwners(): CoopTeams['owners'] | undefined {
  return useCoopPlay()?.teams.owners;
}

/** A `turns` game: the hiker playing now (the device passes before the other player's first). */
export function useCoopActive(id: string | undefined): void {
  const c = useCoopPlay();
  useEffect(() => {
    if (c?.kind === 'turns') c.active(id);
  }, [c, id]);
}

/** A `time` game: its run waits at a new part, and `go` lets it go on after the handoff. */
export function useCoopWait(run: CoopRun | undefined, go: () => void): void {
  const c = useCoopPlay();
  const live = useRef(go);
  useEffect(() => {
    live.current = go;
  });
  const side = run?.wait ? sideNow(run) : null;
  const at = run?.at ?? 0;
  useEffect(() => {
    if (side !== null && c) c.wait(side, () => live.current());
  }, [c, side, at]);
}
