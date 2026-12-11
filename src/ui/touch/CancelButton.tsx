/**
 * ✕ CANCEL (60-phone-controls.md, section 10): in Phone mode, wherever a mode
 * is on (walking, a map tool, Move All, a trait's tile, a group), it does
 * what Esc does on a computer. The mode's note says `Tap ✕ to cancel`.
 */
import styles from './CancelButton.module.css';

export function CancelButton({ onCancel }: { onCancel(): void }) {
  return (
    <button type="button" className={styles.cancel} data-cancel="" onClick={onCancel}>
      ✕ CANCEL
    </button>
  );
}
