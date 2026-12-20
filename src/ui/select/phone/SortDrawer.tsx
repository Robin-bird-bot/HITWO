/**
 * The SORT drawer on Hiker Select's phone layout (71-phone-select-and-audit.md,
 * section 10.5; mock-up docs/mockups/dec19/select-sort.png): the category
 * strip's, the sidebar's and the bar's selects' jobs in one place.
 *
 * - From the right, [420] wide plus the bleed, the whole height; it slides
 *   by transform in [200] ms (the hike's drawer).
 * - `SORT` and ✕, then a body that scrolls:
 *   - `ORDER`: four 48 px buttons, two across, the current one gold;
 *   - `GROUP BY`: six, three across;
 *   - `ONE CARD PER PATH` and `SHOW LOCKED` as 52 px rows with 30 px boxes;
 *   - grouped only, `ROWS`: a 52 px row per group with its glyph, name and
 *     count, and HIDE / SHOW. A tap on the name scrolls the list to that row
 *     and closes the drawer. The hidden rows are kept per GROUP BY, on the
 *     pass, as today.
 */
import type { CSSProperties } from 'react';
import { Drawer } from '../../phoneHike/Drawer';
import { Icon } from '../../icons/Icon';
import { CategoryIcon } from '../parts';
import {
  cardCount,
  GROUPS,
  ORDERS,
  paintOf,
  type Category,
  type GroupId,
  type OrderId,
} from '../sorting';
import { sortBox } from './layout';
import { SortGlyph } from './PhoneTop';
import { GROUP_BY, HIDE, ORDER, ROWS, SHOW, SORT } from './words';
import styles from './PhoneSelect.module.css';

/** What the drawer shows and changes. */
export interface SortProps {
  order: OrderId;
  group: GroupId;
  /** GROUP BY's choices (PLAYER only in pass and play: 74, section 1.3). */
  groups?: readonly (typeof GROUPS)[number][];
  perPath: boolean;
  showLocked: boolean;
  /** Grouped: the rows, hidden ones too. */
  categories: readonly Category[];
  hidden: ReadonlySet<string>;
  onOrder(id: OrderId): void;
  onGroup(id: GroupId): void;
  onPerPath(): void;
  onShowLocked(): void;
  /** HIDE or SHOW on a row. */
  onToggleRow(key: string): void;
  /** A row's name: the list goes to it (the drawer closes). */
  onGoRow(key: string): void;
}

export function SortDrawer({
  open,
  width,
  height,
  onClose,
  ...sort
}: SortProps & {
  open: boolean;
  /** The stage's size. */
  width: number;
  height: number;
  onClose(): void;
}) {
  return (
    <Drawer
      open={open}
      side="right"
      box={sortBox(width, height)}
      bleed
      label={SORT}
      header={
        <span className={styles.sortHead}>
          <SortGlyph />
          {SORT}
        </span>
      }
      onClose={onClose}
    >
      <SortBody {...sort} onGoRow={(key) => (sort.onGoRow(key), onClose())} />
    </Drawer>
  );
}

/** The drawer's body. It keeps nothing of its own. */
export function SortBody({
  order,
  group,
  groups,
  perPath,
  showLocked,
  categories,
  hidden,
  onOrder,
  onGroup,
  onPerPath,
  onShowLocked,
  onToggleRow,
  onGoRow,
}: SortProps) {
  return (
    <>
      <h3 className={styles.section}>{ORDER}</h3>
      <div className={styles.choices} style={{ '--across': 2 } as CSSProperties} role="group">
        {ORDERS.map(([id, word]) => (
          <button
            key={id}
            type="button"
            className={styles.choice}
            aria-pressed={id === order}
            data-order={id}
            data-sound="select.sort"
            onClick={() => id !== order && onOrder(id)}
          >
            {word}
          </button>
        ))}
      </div>
      <h3 className={styles.section}>{GROUP_BY}</h3>
      <div className={styles.choices} style={{ '--across': 3 } as CSSProperties} role="group">
        {(groups ?? GROUPS).map(([id, word]) => (
          <button
            key={id}
            type="button"
            className={styles.choice}
            aria-pressed={id === group}
            data-group-by={id}
            data-sound="select.sort"
            onClick={() => id !== group && onGroup(id)}
          >
            {word}
          </button>
        ))}
      </div>
      <Check on={perPath} onClick={onPerPath}>
        ONE CARD PER PATH
      </Check>
      <Check on={showLocked} onClick={onShowLocked}>
        SHOW LOCKED
      </Check>
      {group !== 'none' && categories.length > 0 && (
        <>
          <h3 className={styles.section}>{ROWS}</h3>
          <ul className={styles.rows}>
            {categories.map((c) => {
              const off = hidden.has(c.key);
              return (
                <li
                  key={c.key}
                  className={styles.row}
                  data-row={c.key}
                  data-hidden={off || undefined}
                  style={{ '--cc': c.color, '--cp': paintOf(c) } as CSSProperties}
                >
                  <button type="button" className={styles.rowGo} onClick={() => onGoRow(c.key)}>
                    <span className={styles.dot}>
                      <CategoryIcon glyph={c.glyph} size={20} />
                    </span>
                    {c.name.toUpperCase()}
                    <small>{cardCount(c.cards)}</small>
                  </button>
                  <button
                    type="button"
                    className={styles.hide}
                    aria-label={`${off ? SHOW : HIDE} ${c.name}`}
                    data-sound="select.sort"
                    onClick={() => onToggleRow(c.key)}
                  >
                    {off ? SHOW : HIDE}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

function Check({ on, onClick, children }: { on: boolean; onClick(): void; children: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      className={styles.check}
      data-sound="select.sort"
      onClick={onClick}
    >
      <span className={styles.box}>{on && <Icon name="check" size={20} strokeWidth={3} />}</span>
      {children}
    </button>
  );
}
