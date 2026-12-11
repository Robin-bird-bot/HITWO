/**
 * Turn your phone sideways (60-phone-controls.md, section 3; mock-up
 * docs/mockups/dec10/phone-turn.png): in Phone mode, while the screen is
 * taller than wide, a dark screen covers everything with a phone outline that
 * turns sideways (a [2.4 s] loop; with reduced motion it holds still,
 * already turned). Safari can't lock the screen's turn, so this is the way.
 * A running minigame stops meanwhile (`PlayStage`).
 */
import type { CSSProperties } from 'react';
import { BALANCE } from '../../config/balance';
import { useCoverBackground } from '../select/background/cover';
import { useHeldUpright } from './heldUpright';
import styles from './TurnSideways.module.css';

export function TurnSideways() {
  const upright = useHeldUpright();
  // It hides everything: the swirl or the rays behind hold still (63-phone-patch.md, section 2).
  useCoverBackground(upright);
  if (!upright) return null;
  return (
    <div
      className={styles.screen}
      role="alertdialog"
      aria-label="Turn your phone sideways"
      style={{ '--loop': `${BALANCE.phone.turnLoopSec}s` } as CSSProperties}
    >
      <div className={styles.phone} aria-hidden="true" />
      <h2>
        Turn your phone
        <br />
        sideways
      </h2>
      <p>HIKE IN THE WOODS PLAYS HELD SIDEWAYS</p>
    </div>
  );
}
