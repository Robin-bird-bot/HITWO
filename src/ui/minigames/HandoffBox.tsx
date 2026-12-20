/**
 * The handoff in a minigame (72-pass-and-play.md, sections 4 and 7; mock-ups
 * docs/mockups/dec19b/coop-pc-dodge.png and coop-dodge.png): the game stands
 * still under a dim, and one of its dark HUD boxes says PASS THE DEVICE,
 * {PLAYER}’S TURN in their color, and CONTINUE. Nothing else. Enter or Space
 * continue too, after a moment. In scene units (320 × 240), over the game and
 * under the end screen.
 */
import { useEffect, useRef, type CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { PixelScreen } from './PixelScreen';
import { mgSfx } from './sound';
import ui from './gpsUi.module.css';
import styles from './HandoffBox.module.css';

const C = BALANCE.coop;

export function HandoffBox({
  name,
  color,
  onContinue,
}: {
  /** The player taking the device. */
  name: string;
  /** Their color's still shade. */
  color: string;
  onContinue(): void;
}) {
  const live = useRef(onContinue);
  useEffect(() => {
    live.current = onContinue;
  });
  // Enter or Space, after a moment, so a key held in the game doesn't skip it.
  useEffect(() => {
    const from = performance.now() + C.handoffKeyDelaySec * 1000;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat || performance.now() < from) return;
      mgSfx('ui.confirm');
      live.current();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <PixelScreen transparent className={styles.overlay}>
      <div
        className={styles.dim}
        data-coop-handoff=""
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) e.preventDefault();
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div
          className={`${ui.box} ${styles.box}`}
          role="dialog"
          aria-modal="true"
          aria-label={`Pass the device. ${name}’s turn.`}
          style={{ '--c': color } as CSSProperties}
        >
          <span className={styles.pass}>PASS THE DEVICE</span>
          <span className={styles.whose}>{name.toUpperCase()}’S TURN</span>
          <button
            type="button"
            className={styles.go}
            data-sound="none"
            autoFocus
            onClick={() => {
              mgSfx('ui.confirm');
              live.current();
            }}
          >
            CONTINUE
          </button>
        </div>
      </div>
    </PixelScreen>
  );
}
