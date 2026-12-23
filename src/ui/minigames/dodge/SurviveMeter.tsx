/**
 * Dodge's time meter, at the top of its screen: SURVIVE and a bar that
 * empties. The Woods Monster's shows its seconds too, since the Abundance
 * decides them (84-woods-monster-entrance-gift-and-song.md, section 3.2).
 */
import type { ReactNode } from 'react';
import ui from '../gpsUi.module.css';
import styles from './Dodge.module.css';

export function SurviveMeter({
  share,
  secs,
  children,
}: {
  /** How full the bar is, 0 to 1. */
  share: number;
  /** The seconds beside it (null: their place, still empty). */
  secs?: number | null;
  /** Pass and play's bar, cut into the players' parts, in its place. */
  children?: ReactNode;
}) {
  return (
    <div
      className={`${ui.box} ${styles.survive}`}
      data-secs={secs !== undefined || undefined}
      data-survive=""
    >
      <span>SURVIVE</span>
      {children ?? (
        <span className={styles.bar}>
          <span style={{ width: `${share * 100}%` }} />
        </span>
      )}
      {secs !== undefined && !children && (
        <span className={styles.secs}>{secs === null ? '' : `${secs}S`}</span>
      )}
    </div>
  );
}
