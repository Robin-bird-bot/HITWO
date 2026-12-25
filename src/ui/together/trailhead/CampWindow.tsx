/** A window over the clearing, in the LCD greens: its title, CLOSE, and what's in it. */
import type { ReactNode } from 'react';
import { useOpenSound } from '../../../audio/uiSounds';
import { useFocusOnOpen } from '../../app/useFocusOnOpen';
import { CAMP_WORDS as W } from './trailheadWords';
import styles from './CampWindow.module.css';

export function CampWindow({
  title,
  wide = false,
  onClose,
  children,
}: {
  title: string;
  wide?: boolean;
  onClose(): void;
  children: ReactNode;
}) {
  const ref = useFocusOnOpen<HTMLDivElement>();
  useOpenSound();
  return (
    <div className={styles.over}>
      <div
        ref={ref}
        className={styles.window}
        data-wide={wide || undefined}
        role="dialog"
        aria-label={title}
        tabIndex={-1}
      >
        <header>
          <h2>{title}</h2>
          <button type="button" className={styles.btn} data-sound="ui.cancel" onClick={onClose}>
            {W.close}
          </button>
        </header>
        {children}
      </div>
    </div>
  );
}

/** A Quality as five diamonds. */
export const Diamonds = ({ q }: { q: number }) => (
  <span className={styles.diamonds} aria-hidden="true">
    {[1, 2, 3, 4, 5].map((n) => (
      <i key={n} data-on={n <= q || undefined} />
    ))}
  </span>
);
