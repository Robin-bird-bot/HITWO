/**
 * The trail log's "N new" (Phase 3; 70-phone-hike.md, section 7): while the
 * log is open, everything in it counts as read; while it's shut, lines added
 * since count as new. Shared by the computer's log box and the phone's log
 * drawer.
 */
import { useState } from 'react';
import type { LogLine } from './describeLog';

export function useLogSeen(lines: readonly LogLine[], open: boolean): number {
  const newest = lines.at(-1)?.id ?? 0;
  const [seen, setSeen] = useState(newest);
  // State derived from props, React's way: updated during render.
  if (open && seen !== newest) setSeen(newest);
  return unreadCount(lines, open ? newest : seen);
}

/** How many lines came after the last one read. */
export const unreadCount = (lines: readonly LogLine[], seen: number): number =>
  lines.filter((l) => l.id > seen).length;
