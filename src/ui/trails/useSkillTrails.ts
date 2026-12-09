/**
 * When Skill Trails opens (Phase 10.7) as a window: from a hiker frame, or
 * the debug panel. Points are offered by the night camp recap and, when the
 * party checks in at a ranger station, by the hiker picker before going in
 * (35-ui-overhaul.md, section 7; 36-phase-12b.md, section 13). Nothing opens
 * over the station itself.
 */
import { useEffect, useState } from 'react';
import { treesOf, type GameState } from '../../engine';

export interface TrailsOpen {
  hikerId: string;
  full: boolean;
  /** A line over the window (Black Diamond's start). */
  note?: string;
}

/** Opens Skill Trails from outside the game screen (the debug panel's edge test). */
export const OPEN_TRAILS_EVENT = 'hike-in-the-woods/open-skill-trails';

export function useSkillTrails(state: GameState) {
  const [open, setOpen] = useState<TrailsOpen | null>(null);
  const firstId = state.hikers.find((h) => h.status !== 'abandoned' && !!treesOf(h))?.id;
  useEffect(() => {
    const onOpen = (e: Event) => {
      const full = !!(e as CustomEvent<{ full?: boolean }>).detail?.full;
      if (firstId) setOpen({ hikerId: firstId, full });
    };
    window.addEventListener(OPEN_TRAILS_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_TRAILS_EVENT, onOpen);
  }, [firstId]);
  return [open, setOpen] as const;
}
