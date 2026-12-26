/** TRADE, on another player's hiker's details (97-co-op-changes.md, section 5.1). Nothing on your own. */
import type { HikerId } from '../../engine';
import { Icon } from '../icons/Icon';
import type { TradeThing } from './draft';
import { TRADE } from './tradeWords';
import { useTradeWays } from './tradeWays';
import styles from './TradeButton.module.css';

export function TradeButton({
  hikerId,
  thing,
  className,
  onOpen,
}: {
  hikerId: HikerId;
  /** Already in "I'd like" (a station pack's menu). */
  thing?: TradeThing;
  /** The place's own button look, in place of this one's. */
  className?: string | undefined;
  onOpen?(): void;
}) {
  const ways = useTradeWays();
  const reach = ways?.reach(hikerId) ?? 'no';
  if (!ways || reach === 'no') return null;
  const far = reach === 'far';
  return (
    <button
      type="button"
      className={className ?? styles.button}
      disabled={far}
      onClick={() => {
        onOpen?.();
        ways.open(hikerId, thing ? { thing } : {});
      }}
    >
      <Icon name="swap" size={16} strokeWidth={2.4} />
      {far ? TRADE.tooFar : TRADE.button}
    </button>
  );
}
