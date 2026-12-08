/**
 * A tab's cream pane in the Trading Post (55-medium-fixes-caps-and-the-shop.md,
 * section 10.3; shop-art.png, shop-hats.png): its heading, an optional line,
 * and what the tab shows.
 */
import type { ReactNode } from 'react';
import styles from './ShopPane.module.css';

export function ShopPane({
  heading,
  line,
  pane,
  children,
}: {
  heading: string;
  line?: string;
  /** `data-pane` for tests and screenshots. */
  pane: string;
  children?: ReactNode;
}) {
  return (
    <div className={styles.pane} data-pane={pane}>
      <h2 className={styles.heading}>{heading}</h2>
      {line && <p className={styles.line}>{line}</p>}
      {children}
    </div>
  );
}
