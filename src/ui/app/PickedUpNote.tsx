/**
 * "The game closed unexpectedly last time, so it picked up here."
 * (68-hike-lag-and-crashes.md, section 5): under a reopened hike's CONTINUE
 * button after a crash, or, where a moment has no button to sit under (the
 * night's reel, the summit, a pack opening), a note for [6] seconds. The host
 * places it (`className`).
 */
import { useEffect, useState } from 'react';
import { BALANCE } from '../../config/balance';
import { PICKED_UP } from './crashWords';
import styles from './PickedUpNote.module.css';

export function PickedUpNote({
  timed = false,
  className,
}: {
  timed?: boolean;
  className?: string;
}) {
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!timed) return;
    const id = window.setTimeout(() => setGone(true), BALANCE.ui.crashGuard.noteSec * 1000);
    return () => window.clearTimeout(id);
  }, [timed]);
  return (
    <p
      className={className ? `${styles.note} ${className}` : styles.note}
      data-timed={timed || undefined}
      data-gone={gone || undefined}
      role="status"
    >
      {PICKED_UP}
    </p>
  );
}
