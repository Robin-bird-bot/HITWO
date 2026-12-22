/**
 * How Do You Hike? (46-menu-and-trail-passes.md, section 5.1): the modes, no
 * difficulties. Standard and Custom (56-custom-black-diamond-and-shop.md,
 * section 1) open Pick a Trail Slot for a new hike, Tutorial opens the
 * booklet (78-the-booklet.md, section 8), with START HERE beside it until
 * the pass has finished a hike, and the Daily Challenge opens its
 * window (74-stamps-daily-and-pass-and-play.md, section 4.10), its line
 * naming today's theme and its right label PLAY TODAY, CONTINUE or DONE
 * TODAY ✓.
 */
import type { CSSProperties } from 'react';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { Tri } from '../icons/Tri';
import { DAILY_MODE_SIDE, MODES, dailyModeLine, type DailyModeState } from './menuFlow';
import { MenuIcon } from './menuIcons';
import styles from './menuWindows.module.css';

export function ModesWindow({
  passName,
  startHere = false,
  daily,
  onStandard,
  onTutorial,
  onCustom,
  onDaily,
  onClose,
}: {
  passName: string;
  /** The pass has never finished a hike: START HERE beside the Tutorial row (Claude's call, 78 §8). */
  startHere?: boolean;
  /** Today's daily: its theme's name, and whether it's to play, to continue or done. */
  daily: { theme: string; state: DailyModeState };
  onStandard(): void;
  onTutorial(): void;
  onCustom(): void;
  onDaily(): void;
  onClose(): void;
}) {
  return (
    <ParchWindow
      kicker={`SINGLEPLAYER · ${passName.toUpperCase()}`}
      kickerColor="#2E7D6B"
      title="How Do You Hike?"
      box={{ left: 330, top: 80, width: 940, height: 840 }}
      onClose={onClose}
    >
      <div className={styles.modes}>
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={styles.mode}
            style={{ '--c': m.color } as CSSProperties}
            aria-label={m.name}
            data-mode={m.id}
            onClick={() => {
              if (m.id === 'tutorial') onTutorial();
              else if (m.id === 'custom') onCustom();
              else if (m.id === 'daily') onDaily();
              else onStandard();
            }}
          >
            <span className={styles.ic}>
              <MenuIcon name={m.id} size={52} />
            </span>
            <span className={styles.txt}>
              <b>{m.name}</b>
              <small>{m.id === 'daily' ? dailyModeLine(daily.theme) : m.line}</small>
            </span>
            <span className={`${styles.pix} ${styles.side}`}>
              {m.id === 'tutorial'
                ? startHere && 'START HERE '
                : m.id === 'daily'
                  ? `${DAILY_MODE_SIDE[daily.state]} `
                  : 'PICK A SLOT '}
              <Tri dir="right" />
            </span>
          </button>
        ))}
      </div>
      <div className={styles.foot}>
        <button type="button" className={parch.btn} onClick={onClose}>
          <Tri dir="left" /> Back
        </button>
      </div>
    </ParchWindow>
  );
}
