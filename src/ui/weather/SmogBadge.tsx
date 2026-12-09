/**
 * The forecast's `SMOG` badge (56-custom-black-diamond-and-shop.md, section
 * 14.1): on the afternoon and night of each day the smog comes, and on the
 * days ahead.
 */
import styles from './SmogBadge.module.css';

export function SmogBadge({ under = false }: { under?: boolean }) {
  return (
    <span className={`${styles.badge} ${under ? styles.under : ''}`} aria-label="Smog">
      SMOG
    </span>
  );
}
