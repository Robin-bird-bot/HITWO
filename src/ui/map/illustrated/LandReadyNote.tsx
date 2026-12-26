/**
 * The drawn map came late (97-co-op-changes.md, section 1.2): the section is
 * on Classic, and its painted map is ready. SHOW IT switches now; otherwise
 * it switches by itself as the next phase starts.
 */
import type { CSSProperties } from 'react';
import { usePhoneStage } from '../../stage/StageContext';
import styles from './LandReadyNote.module.css';

export function LandReadyNote({
  onShow,
  at,
}: {
  onShow(): void;
  /** On the phone layout: under the top row, between the party strip and the turn card. */
  at?: CSSProperties | undefined;
}) {
  const phone = usePhoneStage();
  return (
    <div
      className={styles.note}
      role="status"
      data-land-ready=""
      data-phone={phone || undefined}
      style={at}
    >
      <div className={styles.words}>
        <b>THE DRAWN MAP IS READY</b>
        {/* No room for it between a phone's party strip and its turn card. */}
        {!phone && <small>It switches by itself when the next phase starts.</small>}
      </div>
      <button type="button" onClick={onShow}>
        SHOW IT
      </button>
    </div>
  );
}
