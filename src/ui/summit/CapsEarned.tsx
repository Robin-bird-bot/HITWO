/**
 * The golden and prismatic caps a hike paid, on its end board
 * (55-medium-fixes-caps-and-the-shop.md, section 9.2).
 *
 * - **The strip** under the board: `+50 GOLDEN CAPS` with the golden cap,
 *   `+3 PRISMATIC CAPS` for Black Diamond, and a small line of how it was
 *   worked out.
 * - **The wallet chip** in the top right corner: the pass's caps before the
 *   hike paid. Caps fly up to it from the strip, each [0.8] s with a clink as
 *   it lands, and its count ticks up to the pass's caps now.
 *
 * The summit screen moves them each frame by its own clock (`capsFlight.ts`),
 * so a skip or reduced motion lands every cap at once.
 */
import type { CSSProperties, RefObject } from 'react';
import { BALANCE } from '../../config/balance';
import type { CapsAmount, Earned } from '../../store/goldenCaps';
import { Cap } from '../parchment/Cap';
import { goldLine, howLine, noCaps, prismLine, walletLabel } from './capsWords';
import styles from './CapsEarned.module.css';

const F = BALANCE.goldenCaps.flight;

/** What the end board shows: what the hike paid, and (live) the pass's caps before it. */
export interface CapsOnBoard {
  earned: Earned;
  /** The pass's caps before the hike paid: the wallet chip and the flight. None in a replay. */
  before?: CapsAmount | undefined;
}

/** The strip under the board. */
export function CapsStrip({
  earned,
  stripRef,
  still = false,
}: {
  earned: Earned;
  stripRef?: RefObject<HTMLDivElement>;
  /** Shown at once (the safe board, a replay's last frame): no fade. */
  still?: boolean;
}) {
  const how = howLine(earned.how);
  return (
    <div
      ref={stripRef}
      className={styles.strip}
      data-caps-strip=""
      data-still={still ? '' : undefined}
      role="status"
    >
      {!noCaps(earned.how) && (
        <span className={styles.amount}>
          <span className={styles.icon} data-from="gold">
            <Cap kind="gold" size={34} />
          </span>
          {goldLine(earned.gold)}
        </span>
      )}
      {earned.prism > 0 && (
        <span className={styles.amount} data-prism="">
          <span className={styles.icon} data-from="prism">
            <Cap kind="prism" size={34} />
          </span>
          {prismLine(earned.prism)}
        </span>
      )}
      <span className={styles.how}>
        {how.map((line, i) => (
          <span key={i}>{line}</span>
        ))}
      </span>
    </div>
  );
}

/** How many caps fly for an amount: one each, up to the most. */
const flyers = (n: number, most: number) => (n > 0 ? Math.min(n, most) : 0);

/** The wallet chip in the corner, and the caps that fly to it. */
export function CapsWallet({
  before,
  earned,
  walletRef,
  flyRef,
}: {
  before: CapsAmount;
  earned: Earned;
  walletRef: RefObject<HTMLDivElement>;
  flyRef: RefObject<HTMLDivElement>;
}) {
  const gold = flyers(earned.gold, F.caps);
  const prism = flyers(earned.prism, F.prismCaps);
  return (
    <>
      <div
        ref={walletRef}
        className={styles.wallet}
        aria-label={walletLabel(before.gold + earned.gold, before.prism + earned.prism)}
      >
        <span className={styles.icon} data-to="gold">
          <Cap kind="gold" size={30} />
        </span>
        <b data-count="gold">{before.gold.toLocaleString('en-US')}</b>
        <span className={styles.icon} data-to="prism">
          <Cap kind="prism" size={30} />
        </span>
        <b data-count="prism">{before.prism.toLocaleString('en-US')}</b>
      </div>
      <div ref={flyRef} className={styles.flying} aria-hidden="true">
        {Array.from({ length: gold + prism }, (_, i) => (
          <span
            key={i}
            data-kind={i < gold ? 'gold' : 'prism'}
            style={{ opacity: 0 } as CSSProperties}
          >
            <Cap kind={i < gold ? 'gold' : 'prism'} size={30} />
          </span>
        ))}
      </div>
    </>
  );
}
