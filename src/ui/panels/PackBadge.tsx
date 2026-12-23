/**
 * While a resource or item is dragged, a party tag's badge: a bag and `7/10`,
 * red when full (55-medium-fixes-caps-and-the-shop.md, section 4). It fades
 * out after the drag still showing it. Shared by the party frames and the
 * phone layout's strip (70-phone-hike.md, section 4); each places it with
 * its own class.
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { Icon } from '../icons/Icon';
import type { PackCountShown } from './frameParts';
import styles from './PackBadge.module.css';

export function PackBadge({
  count: { count, on, tag },
  className,
}: {
  count: PackCountShown;
  className: string | undefined;
}) {
  if (!count) return null;
  const what = count.kind === 'resource' ? 'Resources' : 'Bag';
  return (
    <span
      className={className}
      data-on={on || undefined}
      data-full={count.full || undefined}
      aria-hidden={!on}
      aria-label={`${what}: ${count.held} of ${count.limit}${count.full ? ', full' : ''}${tag ? `. ${tag}` : ''}`}
      style={{ '--fade': `${BALANCE.ui.dragCounts.fade}s` } as CSSProperties}
    >
      <Icon name="bag" size={14} strokeWidth={2.5} />
      {count.held}/{count.limit}
      {tag && <span className={styles.tag}>{tag}</span>}
    </span>
  );
}
