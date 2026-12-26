/**
 * The other players, at the top right of an online practice's screen, level
 * with its PRACTICE strip (97-co-op-changes.md, section 4.1): their color,
 * their name, and READY, PRACTICING or CHOOSING. Once everyone else is READY
 * it says so. On a phone it's in the right strip, under RESTART and EXIT.
 */
import type { CSSProperties } from 'react';
import {
  EVERYONE_ELSE_IS_READY,
  othersReady,
  PEER_STATE,
  type PracticePeer,
} from './practiceWords';
import styles from './PracticeStrip.module.css';

export function PracticePeers({
  peers,
  beside = false,
}: {
  /** The other players in the game, in seat order. */
  peers: readonly PracticePeer[];
  beside?: boolean;
}) {
  if (!peers.length) return null;
  const all = othersReady(peers);
  return (
    <div
      className={beside ? styles.peersBeside : styles.peers}
      role="status"
      data-practice-peers=""
      data-all={all || undefined}
    >
      {peers.map((p) => (
        <span key={p.name} className={styles.peer} data-state={p.state}>
          <i
            className={styles.dot}
            style={{ '--c': p.color } as CSSProperties}
            aria-hidden="true"
          />
          {p.name.toUpperCase()} <b>{PEER_STATE[p.state]}</b>
        </span>
      ))}
      {all && <span className={styles.all}>{EVERYONE_ELSE_IS_READY}</span>}
    </div>
  );
}
