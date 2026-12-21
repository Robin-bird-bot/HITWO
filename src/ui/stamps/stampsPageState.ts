/**
 * The Stamps page's own state (74-stamps-daily-and-pass-and-play.md, section
 * 3.8): the filter, the picked stamp, and a stamp waiting for a slot on the
 * pass. Shared by the computer's Gallery window (its tab bar holds the pass's
 * slots) and the phone's page.
 */
import { useState } from 'react';
import { STAMPS, type StampId } from '../../content/stamps';
import type { TrailPass } from '../../store/passes';
import { passStore } from '../app/gameStore';
import type { StampFilter } from './stampWords';

/** The page's own state: the filter, the picked stamp, and a stamp waiting for a slot. */
export function useStampsPage() {
  const [filter, setFilter] = useState<StampFilter>('all');
  const [picked, setPicked] = useState<StampId>(STAMPS[0]!.id);
  const [asking, setAsking] = useState<StampId | null>(null);
  return { filter, setFilter, picked, setPicked, asking, setAsking };
}
export type StampsPageState = ReturnType<typeof useStampsPage>;

/** A slot tapped: with a stamp waiting, it comes off for it; else it's picked. */
export function slotTapped(pass: TrailPass, page: StampsPageState, id: StampId): void {
  if (page.asking) {
    passStore.putStampOnPass(pass.id, page.asking, id);
    page.setAsking(null);
    return;
  }
  page.setPicked(id);
}
