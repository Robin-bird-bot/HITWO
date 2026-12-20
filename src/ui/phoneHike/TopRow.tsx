/**
 * The top row on the hike's phone layout (70-phone-hike.md, section 3): the
 * party chip, the trail log's book and ☰. The day pill and caps chip are
 * Simple mode's (`DayPill`, `CapsPill` with `phone`).
 */
import type { GameState } from '../../engine';
import { Icon } from '../icons/Icon';
import { actedCount } from '../coop/coopWords';
import { pointsWords, shownProgress } from '../trails/partyProgress';
import styles from './PhoneHike.module.css';

/**
 * The party chip: the party's level, its XP bar and `2 OF 4 ACTED`. A tap
 * does what the party level does today (the Skill Trails' hiker picker).
 * Points to spend, or a roll waiting, light the level up (its words are in
 * the label, as today).
 */
export function PartyChip({ state, onOpen }: { state: GameState; onOpen(): void }) {
  const { level, points, fill, rolls } = shownProgress(state);
  // Pass and play: the current player's hikers (72, section 3.3).
  const { acted, of } = actedCount(state);
  return (
    <button
      type="button"
      className={`${styles.paper} ${styles.partyChip}`}
      data-tut="party-level"
      data-ready={points > 0 || rolls > 0 || undefined}
      onClick={onOpen}
      aria-label={`Party level ${level}.${rolls ? ' A roll for skill points is waiting.' : points ? ` ${pointsWords(points)}.` : ''} ${acted} of ${of} acted. Open the skill trails.`}
    >
      <span className={styles.level} aria-hidden="true">
        <small>LV</small>
        <b>{level}</b>
      </span>
      <span className={styles.partyCol} aria-hidden="true">
        <span className={styles.xpRow}>
          PARTY
          <span className={styles.xp}>
            <i style={{ width: `${fill * 100}%` }} />
          </span>
        </span>
        <span className={styles.acted}>
          {acted} OF {of} ACTED
        </span>
      </span>
    </button>
  );
}

/** The trail log's book: the new entries' count on a red badge. */
export function LogButton({
  unread,
  open,
  onOpen,
}: {
  unread: number;
  open: boolean;
  onOpen(): void;
}) {
  return (
    <button
      type="button"
      className={`${styles.paper} ${styles.square} ${styles.logButton}`}
      data-tut="panel-log"
      aria-label={`Trail log, ${unread} new`}
      aria-expanded={open}
      onClick={onOpen}
    >
      <Icon name="book" size={26} />
      {unread > 0 && (
        <span className={styles.badge} aria-hidden="true">
          {unread}
        </span>
      )}
    </button>
  );
}

/** ☰: the menu drawer. */
export function MenuSquare({ open, onOpen }: { open: boolean; onOpen(): void }) {
  return (
    <button
      type="button"
      className={`${styles.paper} ${styles.square} ${styles.menuSquare}`}
      data-tut="menu-button"
      aria-label="Menu"
      aria-expanded={open}
      data-sound={open ? 'ui.click' : 'ui.settings'}
      onClick={onOpen}
    >
      <Icon name="menu" size={26} />
    </button>
  );
}
