/**
 * How Do You Hike? (46-menu-and-trail-passes.md, section 5.1): the five
 * modes, no difficulties. Standard opens Pick a Trail Slot for a new hike,
 * Tutorial opens the Tutorials window (49, section 9.1), and the rest shake
 * and say COMING SOON.
 */
import { useRef, useState, type CSSProperties } from 'react';
import { ParchWindow } from '../parchment/ParchWindow';
import parch from '../parchment/parchment.module.css';
import { MODES } from './menuFlow';
import { MenuIcon } from './menuIcons';
import styles from './menuWindows.module.css';

export function ModesWindow({
  passName,
  onStandard,
  onTutorial,
  onClose,
}: {
  passName: string;
  onStandard(): void;
  onTutorial(): void;
  onClose(): void;
}) {
  const [shake, setShake] = useState<{ id: string; n: number } | null>(null);
  const [soon, setSoon] = useState<string | null>(null);
  const timer = useRef(0);
  return (
    <ParchWindow
      kicker={`SINGLEPLAYER · ${passName.toUpperCase()}`}
      kickerColor="#2E7D6B"
      title="How Do You Hike?"
      box={{ left: 330, top: 80, width: 940, height: 840 }}
      onClose={onClose}
    >
      <div className={styles.modes}>
        {MODES.map((m) => {
          const isSoon = 'soon' in m && m.soon;
          return (
            <button
              key={m.id}
              type="button"
              className={styles.mode}
              style={{ '--c': m.color } as CSSProperties}
              data-soon={isSoon || undefined}
              data-shake={shake?.id === m.id ? shake.n % 2 : undefined}
              aria-label={isSoon ? `${m.name}: coming soon` : m.name}
              data-sound={isSoon ? 'ui.error' : undefined}
              onClick={() => {
                if (!isSoon) {
                  if (m.id === 'tutorial') onTutorial();
                  else onStandard();
                  return;
                }
                setShake((s) => ({ id: m.id, n: (s?.n ?? 0) + 1 }));
                setSoon(`${m.name.toUpperCase()}: COMING SOON`);
                window.clearTimeout(timer.current);
                timer.current = window.setTimeout(() => setSoon(null), 1300);
              }}
            >
              <span className={styles.ic}>
                <MenuIcon name={m.id} size={52} />
              </span>
              <span className={styles.txt}>
                <b>{m.name}</b>
                <small>{m.line}</small>
              </span>
              <span className={`${styles.pix} ${styles.side}`}>
                {isSoon ? (
                  <span className={styles.soon}>SOON</span>
                ) : m.id === 'tutorial' ? (
                  'PICK A LESSON ▶'
                ) : (
                  'PICK A SLOT ▶'
                )}
              </span>
            </button>
          );
        })}
      </div>
      {soon && (
        <p className={`${styles.pix} ${styles.soonNote}`} role="status">
          {soon}
        </p>
      )}
      <div className={styles.foot}>
        <button type="button" className={parch.btn} onClick={onClose}>
          ◀ Back
        </button>
        <span className={`${styles.pix} ${styles.note}`}>
          DIFFICULTY AND SETTINGS FOR STANDARD COME IN THEIR OWN WINDOW, LATER
        </span>
      </div>
    </ParchWindow>
  );
}
