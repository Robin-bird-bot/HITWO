/**
 * The Perfection Tracker's button and window (56-custom-black-diamond-and-shop.md,
 * section 2.7; words in 56-game-text.md): `PERFECT?` beside the party level
 * opens what each score row needs for a perfect grade, where the party is,
 * and each hiker's share. It updates live with the state.
 */
import type { CSSProperties, ReactNode } from 'react';
import { CUSTOM_COLOR } from '../../config/difficulty';
import { perfectionTracker } from '../../engine/perfection';
import type { GameState } from '../../engine/types';
import { ParchWindow } from '../parchment/ParchWindow';
import styles from './PerfectionTracker.module.css';

/** The party level's pill with the tracker's button beside it, when the helper is on. */
export function LevelRow({
  on,
  style,
  onOpen,
  children,
}: {
  on: boolean;
  /** Where the party level sits (stage pixels). */
  style: CSSProperties;
  onOpen(): void;
  /** The party level, placed in the row. */
  children: ReactNode;
}) {
  if (!on) return <>{children}</>;
  return (
    <div className={styles.row} style={style}>
      {children}
      <button type="button" className={styles.button} onClick={onOpen}>
        PERFECT?
      </button>
    </div>
  );
}

export function PerfectionTrackerWindow({ state, onClose }: { state: GameState; onClose(): void }) {
  const t = perfectionTracker(state);
  return (
    <ParchWindow
      overMap
      kicker="CUSTOM · HELPER"
      kickerColor={CUSTOM_COLOR}
      title="Perfection Tracker"
      box={{ left: 380, top: 120, width: 840 }}
      onClose={onClose}
    >
      <ul className={styles.rows}>
        {t.rows.map((r) => (
          <li key={r.id} className={styles.line}>
            <span className={styles.name}>{r.name}</span>
            <span className={styles.words}>
              {r.now} · P AT {r.p} · P+ AT {r.plus}
            </span>
            <span className={styles.state} data-on={r.onTrack}>
              {r.onTrack ? 'ON TRACK' : 'BEHIND'}
            </span>
            <span className={styles.track} aria-hidden="true">
              <span
                className={styles.fill}
                data-on={r.onTrack}
                style={{ width: `${Math.round(r.fill * 100)}%` }}
              />
            </span>
          </li>
        ))}
      </ul>
      <p className={styles.days}>A P needs the summit by day {t.daysBy}.</p>
      <ul className={styles.hikers}>
        {t.hikers.map((h) => (
          <li key={h.id}>
            {h.name.toUpperCase()} · {h.passed}/{h.faced} PASSED · {h.crafted} CRAFTED ·{' '}
            {h.injuries} INJURIES
          </li>
        ))}
      </ul>
    </ParchWindow>
  );
}
