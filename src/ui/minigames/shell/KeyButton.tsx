/**
 * A button that shows its key (50-gallery-mode-fixes-and-new-looks.md,
 * section 10): the word, then the key in a small cap, as in the Hiker Dice
 * and Raccoon Cards mock-ups ("ROLL [SPACE]", "▲ HIGHER [↑]"). Placed in
 * scene units; a press doesn't reach the play area under it.
 */
import type { ReactNode } from 'react';
import styles from './KeyButton.module.css';

export function KeyButton({
  label,
  keyName,
  x,
  y,
  width,
  disabled = false,
  onPress,
}: {
  label: ReactNode;
  /** The key's name on its cap: SPACE, ENTER, ↑, T. */
  keyName: string;
  x: number;
  y: number;
  width: number;
  disabled?: boolean;
  onPress(): void;
}) {
  return (
    <button
      type="button"
      className={styles.button}
      disabled={disabled}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={onPress}
      style={{ left: x, top: y, width }}
    >
      <span>{label}</span>
      <span className={styles.key}>{keyName}</span>
    </button>
  );
}
