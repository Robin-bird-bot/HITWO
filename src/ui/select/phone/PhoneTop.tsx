/**
 * Hiker Select's top row and list bar on the phone stage (71-phone-select-
 * and-audit.md, section 10.1; mock-up docs/mockups/dec19/select-solo-list.png).
 *
 * - **The top row:** BACK, CHOOSE YOUR HIKERS (hidden on a narrow stage),
 *   then RANDOM, TEAM BUILDER, KEYS and START HIKE at the right, all 48 tall.
 * - **The list bar:** HIKERS, the count line, and SORT · {the choice}.
 *
 * Both only draw: Hiker Select keeps the state and gives the handlers.
 */
import type { CSSProperties, ReactNode } from 'react';
import { BALANCE } from '../../../config/balance';
import { Icon } from '../../icons/Icon';
import { Key } from '../../parchment/Key';
import { KeyIcon } from '../parts';
import { showTitle, TOP } from './layout';
import styles from './PhoneSelect.module.css';

export function PhoneTop({
  width,
  onBack,
  random,
  onTeam,
  keys,
  start,
}: {
  /** The stage's width: the title shows only when there's room. */
  width: number;
  onBack(): void;
  random: { disabled: boolean; onClick(): void };
  onTeam(): void;
  keys: {
    on: boolean;
    label: string;
    /** The pass's keys; null when they're free (∞). */
    wallet: { gold: number; prism: number } | null;
    onClick(): void;
  };
  start: { disabled: boolean; title: string | undefined; onClick(): void };
}) {
  return (
    <header
      className={styles.top}
      style={{ '--gap': `${BALANCE.phone.select.buttonGap}px` } as CSSProperties}
    >
      <button type="button" className={styles.button} style={{ width: TOP.back }} onClick={onBack}>
        ‹ BACK
      </button>
      {showTitle(width) ? (
        <h1 className={styles.title}>CHOOSE YOUR HIKERS</h1>
      ) : (
        <span className={styles.spacer} />
      )}
      <button
        type="button"
        className={styles.button}
        style={{ width: TOP.random }}
        data-tut="random-button"
        disabled={random.disabled}
        onClick={random.onClick}
      >
        <Icon name="dice" size={20} strokeWidth={2.2} />
        RANDOM
      </button>
      <button
        type="button"
        className={styles.button}
        style={{ width: TOP.team }}
        data-team-builder
        data-tut="team-button"
        onClick={onTeam}
      >
        TEAM BUILDER
      </button>
      <button
        type="button"
        className={`${styles.button} ${styles.keys}`}
        style={{ width: TOP.keys }}
        aria-pressed={keys.on}
        aria-label={keys.label}
        data-keys
        data-tut="keys-button"
        onClick={keys.onClick}
      >
        <KeyIcon size={20} />
        {keys.wallet ? (
          <span className={styles.keyCounts} aria-hidden="true">
            <span data-key-count="gold">
              <Key kind="gold" size={16} />
              {keys.wallet.gold}
            </span>
            <span data-key-count="prism">
              <Key kind="prism" size={16} />
              {keys.wallet.prism}
            </span>
          </span>
        ) : (
          /* ∞: Edit Undo has no ∞, so it's drawn. */
          <svg className={styles.infinity} viewBox="0 0 26 12" aria-hidden="true">
            <path
              d="M7 2.2a3.8 3.8 0 1 0 0 7.6c3.2 0 8.8-7.6 12-7.6a3.8 3.8 0 1 1 0 7.6c-3.2 0-8.8-7.6-12-7.6z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
            />
          </svg>
        )}
      </button>
      <button
        type="button"
        className={`${styles.button} ${styles.start}`}
        style={{ width: TOP.start }}
        disabled={start.disabled}
        data-sound="select.go"
        title={start.title}
        onClick={start.onClick}
      >
        START HIKE ▸
      </button>
    </header>
  );
}

/** SORT's glyph: two arrows, one each way. */
export function SortGlyph({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * The list bar: HIKERS, today's count line (`37 to pick from, 7 locked`) and
 * the SORT button on its right. The tutorial's steps for the category strip
 * and the ORDER and GROUP BY selects point at SORT here (10.6).
 */
export function ListBar({
  width,
  count,
  sort,
  onSort,
  children,
}: {
  /** The bar's width (the list's). */
  width: number;
  /** Pass and play (72, section 2): the players' chips, in place of the count. */
  children?: ReactNode;
  count: string;
  /** `SORT · CLASS`, or `SORT · UNLOCK ORDER`. */
  sort: string;
  onSort(): void;
}) {
  return (
    <div className={styles.bar} style={{ width }}>
      <h2 className={styles.barTitle}>HIKERS</h2>
      {children ?? <span className={styles.count}>{count}</span>}
      <button
        type="button"
        className={styles.sort}
        data-tut="list-bar category-strip"
        data-sort-button=""
        aria-haspopup="dialog"
        onClick={onSort}
      >
        <SortGlyph />
        {sort}
      </button>
    </div>
  );
}
