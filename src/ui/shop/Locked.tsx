/**
 * A locked thing in the shop (58-hikers-unlocks-and-crafters.md, section 13;
 * 58-game-text.md, "Unlocks"): in place of its price, a lock and `LOCKED`,
 * what earns it, and its progress where it has a count. Once earned it shows
 * its price, with a `NEW` tag until it's looked at. Under them all, small:
 * "Custom hikes and the Gallery don't count."
 */
import { LockMark } from './LockMarks';
import styles from './Locked.module.css';
import type { LockInfo } from './unlockState';
import { DONT_COUNT, LOCKED, NEW_TAG } from './unlockWords';

export function LockedBox({ lock }: { lock: LockInfo }) {
  return (
    <div className={styles.locked} data-locked-box="">
      <span className={styles.lockLine}>
        <LockMark size={13} />
        {LOCKED}
      </span>
      <span className={styles.how}>{lock.how}</span>
      {lock.progress && <span className={styles.progress}>{lock.progress}</span>}
    </div>
  );
}

/** Earned, and not looked at yet. */
export function NewTag() {
  return (
    <span className={styles.new} data-new="">
      {NEW_TAG}
    </span>
  );
}

/** Under the locked things, small. */
export function DontCount() {
  return <p className={styles.dontCount}>{DONT_COUNT}</p>;
}
