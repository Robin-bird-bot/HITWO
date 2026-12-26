/**
 * What a trade shows over the hike when its window isn't open
 * (97-co-op-changes.md, section 5.3): `TRADE FROM FINN` and `SENT · WAITING
 * FOR MOM`, which open it, and what just happened, for a moment.
 */
import type { CSSProperties } from 'react';
import { playerColor } from '../../content/playerColors';
import type { Trades } from './useTrades';
import { TRADE } from './tradeWords';
import styles from './TradeBits.module.css';

export function TradeBits({
  trades,
  phone,
  own = false,
}: {
  trades: Trades;
  phone: boolean;
  /** Pass and play: it's by itself over the map (online it's with the requests). */
  own?: boolean;
}) {
  const { chips, note } = trades;
  if (!chips.length && !note) return null;
  return (
    <div
      className={own ? `${styles.bits} ${styles.own}` : styles.bits}
      data-phone={phone || undefined}
    >
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          className={styles.chip}
          data-mine={c.mine || undefined}
          style={{ '--c': playerColor(c.colorId).shade } as CSSProperties}
          onClick={() => trades.openChip(c.id)}
        >
          <i aria-hidden="true" />
          {c.mine ? TRADE.chip(c.player) : TRADE.waiting(c.player)}
        </button>
      ))}
      {note && (
        <p key={note.key} className={styles.note} role="status">
          {note.text}
        </p>
      )}
    </div>
  );
}
