/**
 * How do you take turns? (72-pass-and-play.md, section 1.3; mock-up
 * docs/mockups/dec19b/coop-turns.png): NORMAL, SERPENTINE and CHOSEN, each
 * with its line and a small picture of the order. It opens on the last pick
 * (NORMAL the first time).
 */
import { useState, type CSSProperties } from 'react';
import { playerColor, type PlayerColorId } from '../../content/playerColors';
import type { CoopOrder, PlayerIndex } from '../../engine/coop';
import { orderLine, orderPicture } from '../coop/coopWords';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { Tri } from '../icons/Tri';
import styles from './CoopTurnsWindow.module.css';

const ORDERS: readonly CoopOrder[] = ['normal', 'serpentine', 'chosen'];
const PHASES = ['MORNING', 'AFTERNOON', 'NIGHT', 'MORNING'] as const;

export interface TurnsPlayer {
  name: string;
  colorId: PlayerColorId;
}

export function CoopTurnsWindow({
  players,
  start,
  onNext,
  onBack,
  onClose,
}: {
  players: readonly [TurnsPlayer, TurnsPlayer];
  /** The last pick on player 1's pass. */
  start: CoopOrder;
  onNext(order: CoopOrder): void;
  onBack(): void;
  onClose(): void;
}) {
  const [order, setOrder] = useState<CoopOrder>(start);
  const [p1, p2] = players;
  const chip = (p: PlayerIndex, key?: string) => {
    const c = playerColor(players[p].colorId);
    return (
      <span
        key={key}
        className={styles.chip}
        style={{ '--c': c.shade, '--ink': c.light ? '#2b2520' : '#fff6e4' } as CSSProperties}
      >
        {players[p].name.charAt(0).toUpperCase()}
      </span>
    );
  };
  const pill = (p: PlayerIndex) => {
    const c = playerColor(players[p].colorId);
    return (
      <span
        className={styles.pill}
        style={{ '--c': c.shade, '--ink': c.light ? '#2b2520' : '#fff6e4' } as CSSProperties}
      >
        {players[p].name}
      </span>
    );
  };
  return (
    <ParchWindow
      kicker={`PASS AND PLAY · ${p1.name.toUpperCase()} AND ${p2.name.toUpperCase()}`}
      kickerColor="#7A5AA6"
      title="How Do You Take Turns?"
      box={{ left: 200, top: 110, width: 1200, height: 780 }}
      onClose={onClose}
    >
      <p className={styles.line}>
        {pill(0)} and {pill(1)} on this device
      </p>
      <div className={styles.cards} role="radiogroup" aria-label="How do you take turns?">
        {ORDERS.map((id) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={order === id}
            className={styles.card}
            data-order={id}
            data-on={order === id || undefined}
            onClick={() => setOrder(id)}
            onDoubleClick={() => onNext(id)}
          >
            <b className={styles.name}>{id.toUpperCase()}</b>
            <span className={styles.what}>{orderLine(id, p1.name, p2.name)}</span>
            {id === 'chosen' ? (
              <span className={styles.list}>
                {([0, 1, 1, 0] as PlayerIndex[]).map((p, i) => (
                  <span key={i} className={styles.row}>
                    <span className={styles.no}>{i + 1}</span>
                    {chip(p)}
                    <span className={styles.who}>{players[p].name.toUpperCase()}</span>
                  </span>
                ))}
              </span>
            ) : (
              <span className={styles.list}>
                {orderPicture(id).map((first, i) => (
                  <span key={i} className={styles.row}>
                    <span className={styles.phase}>{PHASES[i]}</span>
                    {chip(first, 'a')}
                    <span className={styles.arrow}>→</span>
                    {chip((1 - first) as PlayerIndex, 'b')}
                  </span>
                ))}
              </span>
            )}
          </button>
        ))}
      </div>
      <div className={styles.foot}>
        <button type="button" className={parch.btn} onClick={onBack}>
          <Tri dir="left" /> Back
        </button>
        <button type="button" className={`${parch.btn} ${parch.go}`} onClick={() => onNext(order)}>
          Next <Tri dir="right" />
        </button>
      </div>
    </ParchWindow>
  );
}
