/**
 * The Merchant's pop-up just popped up (51-past-hikes-pop-up-shops-and-trail-signs.md,
 * section 2.3): its tile for a few seconds, so the map pings a ring there
 * (the log's `popupNew` plays `map.pin`). Not when the screen first shows:
 * a loaded game's pop-up was already there. It pops up in the morning, under
 * the night's and the weather's windows, so the ring waits until they close.
 */
import { useEffect, useRef, useState } from 'react';
import type { PopupState, TileId } from '../../engine';

/** How long the ring stays (the Infoboard's pin stays as long). */
const PING_MS = 4000;

export function usePopupPing(
  sectionIndex: number,
  popup: PopupState | undefined,
  covered = false,
): TileId | null {
  const tileId = popup?.tileId ?? null;
  const key = tileId ? `${sectionIndex}|${popup?.count ?? 0}|${tileId}` : null;
  const seen = useRef(key);
  const [ping, setPing] = useState<TileId | null>(null);
  useEffect(() => {
    if (covered || key === seen.current) return;
    seen.current = key;
    setPing(tileId);
  }, [key, tileId, covered]);
  useEffect(() => {
    if (!ping) return;
    const t = window.setTimeout(() => setPing(null), PING_MS);
    return () => window.clearTimeout(t);
  }, [ping]);
  return ping;
}
